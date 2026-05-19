# 涌现叙事系统 — AI 适配层设计

> 版本：v1.0
> 日期：2025-05-15
> 状态：草稿

---

## 一、设计概述

### 1.1 设计目标

1. **统一接口**：为所有 AI 调用提供一致的接口，屏蔽底层差异
2. **灵活切换**：支持在不修改业务代码的情况下切换 AI 提供商
3. **本地优先**：优先使用本地 Ollama，支持 API 作为备选
4. **可扩展**：易于添加新的 AI 提供商

### 1.2 支持的 AI 来源

| 来源 | 类型 | 优先级 | 说明 |
|------|------|--------|------|
| **Ollama** | 本地 | 首选 | 无网络延迟，无 API 费用 |
| **扣子 (Coze)** | 云端 MCP | 备选 | 可调用扣子 Bot |
| **通用 API** | 云端 | 备选 | OpenAI / DeepSeek / Kimi 等兼容格式 |

---

## 二、架构设计

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                         业务层 (Agent 服务)                          │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐    │
│  │ 导演Agent │ │ 编剧Agent │ │ 写手Agent │ │ 拆解Agent │ │ 记忆服务 │    │
│  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘    │
├───────┴─────────────────────────────────────────────────────────────┤
│                         AI 适配层 (AI Layer)                         │
│  ┌─────────────────────────────────────────────────────────────┐  │
│  │                      AI Manager                              │  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐          │  │
│  │  │ Provider │ │ Provider │ │ Provider │ │  ...   │          │  │
│  │  │ Registry │ │ 负载均衡 │ │  熔断器  │ │  缓存   │          │  │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘          │  │
│  └─────────────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────────────┤
│                         Provider 实现层                             │
│  ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐        │
│  │ Ollama   │ │  Coze MCP │ │ OpenAI   │ │  DeepSeek │        │
│  │ Provider  │ │  Provider  │ │ Provider  │ │  Provider  │        │
│  └───────────┘ └───────────┘ └───────────┘ └───────────┘        │
└─────────────────────────────────────────────────────────────────────┘
```

### 2.2 核心接口

```typescript
// src/shared/types/ai.ts

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stop?: string[];
  stream?: boolean;
}

export interface ChatResponse {
  content: string;
  finishReason: 'stop' | 'length' | 'error';
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface AIProvider {
  readonly name: string;
  readonly type: 'local' | 'api' | 'mcp';
  
  isAvailable(): Promise<boolean>;
  listModels(): Promise<AIModel[]>;
  chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse>;
  chatStream(messages: Message[], options?: ChatOptions): AsyncIterable<string>;
}

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  contextWindow: number;
  capabilities: ('chat' | 'embedding')[];
}
```

---

## 三、Provider 实现

### 3.1 Ollama Provider

#### 3.1.1 配置

```typescript
// src/renderer/services/ai/providers/ollama.ts

export interface OllamaConfig {
  baseUrl: string;        // 默认: http://localhost:11434
  model: string;          // 默认: llama3.2
  timeout: number;        // 超时 ms，默认 60000
}
```

#### 3.1.2 实现

```typescript
export class OllamaProvider implements AIProvider {
  readonly name = 'ollama';
  readonly type: 'local' = 'local';

  private config: OllamaConfig;

  constructor(config: OllamaConfig) {
    this.config = config;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.baseUrl}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<AIModel[]> {
    const response = await fetch(`${this.config.baseUrl}/api/tags`);
    const data = await response.json();
    
    return data.models.map((m: any) => ({
      id: m.name,
      name: m.name,
      provider: this.name,
      contextWindow: 0, // Ollama 不返回这个
      capabilities: ['chat'],
    }));
  }

  async chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse> {
    const response = await fetch(`${this.config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options?.model || this.config.model,
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
        })),
        stream: false,
        options: {
          temperature: options?.temperature ?? 0.7,
          num_predict: options?.maxTokens ?? 4096,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }

    const data = await response.json();
    return {
      content: data.message.content,
      finishReason: 'stop',
      usage: {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
      },
    };
  }

  async *chatStream(
    messages: Message[], 
    options?: ChatOptions
  ): AsyncIterable<string> {
    const response = await fetch(`${this.config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options?.model || this.config.model,
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
        })),
        stream: true,
        options: {
          temperature: options?.temperature ?? 0.7,
          num_predict: options?.maxTokens ?? 4096,
        },
      }),
    });

    if (!response.body) {
      throw new Error('Response body is null');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');
        
        for (const line of lines) {
          if (line.trim()) {
            try {
              const data = JSON.parse(line);
              if (data.message?.content) {
                yield data.message.content;
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
```

---

### 3.2 Coze MCP Provider

#### 3.2.1 背景说明

扣子平台提供 MCP (Model Context Protocol) 接口，可以作为 AI 提供商接入。

#### 3.2.2 实现

```typescript
// src/renderer/services/ai/providers/coze.ts

export interface CozeConfig {
  endpoint: string;      // MCP 端点
  botId: string;        // Bot ID
  apiKey?: string;      // API Key（如果需要）
}

export class CozeProvider implements AIProvider {
  readonly name = 'coze';
  readonly type: 'mcp' = 'mcp';

  private config: CozeConfig;

  constructor(config: CozeConfig) {
    this.config = config;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(this.config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'tools/list',
          id: 1,
        }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<AIModel[]> {
    // MCP 不直接暴露模型列表，返回 Bot 信息
    return [{
      id: this.config.botId,
      name: `Coze Bot: ${this.config.botId}`,
      provider: this.name,
      contextWindow: 128000,
      capabilities: ['chat'],
    }];
  }

  async chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse> {
    const response = await fetch(this.config.endpoint, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'chat/completions',
        params: {
          messages: messages.map(m => ({
            role: m.role,
            content: m.content,
          })),
          model: options?.model || this.config.botId,
          temperature: options?.temperature ?? 0.7,
          max_tokens: options?.maxTokens ?? 4096,
        },
        id: Date.now(),
      }),
    });

    const data = await response.json();
    return {
      content: data.result?.content || data.content || '',
      finishReason: 'stop',
    };
  }

  async *chatStream(
    messages: Message[], 
    options?: ChatOptions
  ): AsyncIterable<string> {
    // MCP 流式实现类似
    // ...
  }
}
```

---

### 3.3 通用 API Provider

支持 OpenAI 兼容格式的 API：

```typescript
// src/renderer/services/ai/providers/openai-compatible.ts

export interface OpenAICompatibleConfig {
  baseUrl: string;       // API 基础 URL
  apiKey: string;       // API Key
  defaultModel: string;  // 默认模型
}

export class OpenAICompatibleProvider implements AIProvider {
  readonly name = 'openai-compatible';
  readonly type: 'api' = 'api';

  private config: OpenAICompatibleConfig;

  constructor(config: OpenAICompatibleConfig) {
    this.config = config;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.baseUrl}/models`, {
        headers: { 'Authorization': `Bearer ${this.config.apiKey}` },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<AIModel[]> {
    const response = await fetch(`${this.config.baseUrl}/models`, {
      headers: { 'Authorization': `Bearer ${this.config.apiKey}` },
    });
    const data = await response.json();
    
    return data.data.map((m: any) => ({
      id: m.id,
      name: m.id,
      provider: this.name,
      contextWindow: m.context_window || 0,
      capabilities: ['chat'],
    }));
  }

  async chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse> {
    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: options?.model || this.config.defaultModel,
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
        })),
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 4096,
        top_p: options?.topP,
        stop: options?.stop,
        stream: false,
      }),
    });

    const data = await response.json();
    return {
      content: data.choices[0]?.message?.content || '',
      finishReason: data.choices[0]?.finish_reason || 'stop',
      usage: data.usage,
    };
  }

  async *chatStream(
    messages: Message[], 
    options?: ChatOptions
  ): AsyncIterable<string> {
    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: options?.model || this.config.defaultModel,
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
        })),
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 4096,
        stream: true,
      }),
    });

    // SSE 流式解析
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') {
              return;
            }
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                yield content;
              }
            } catch {
              // 忽略
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
```

---

## 四、AI Manager

### 4.1 核心功能

```typescript
// src/renderer/services/ai/manager.ts

import { OllamaProvider } from './providers/ollama';
import { OpenAICompatibleProvider } from './providers/openai-compatible';
import type { AIProvider, Message, ChatOptions, ChatResponse, AIModel } from '@/shared/types/ai';

export type ProviderType = 'ollama' | 'coze' | 'openai' | 'deepseek' | 'kimi';

export interface AIManagerConfig {
  defaultProvider: ProviderType;
  providers: {
    ollama?: OllamaConfig;
    coze?: CozeConfig;
    openai?: OpenAICompatibleConfig;
    deepseek?: OpenAICompatibleConfig;
    kimi?: OpenAICompatibleConfig;
  };
}

export class AIManager {
  private providers: Map<ProviderType, AIProvider> = new Map();
  private defaultProvider: ProviderType;
  private activeProvider: ProviderType;

  constructor(config: AIManagerConfig) {
    this.defaultProvider = config.defaultProvider;
    this.activeProvider = config.defaultProvider;

    // 初始化各 Provider
    if (config.providers.ollama) {
      this.providers.set('ollama', new OllamaProvider(config.providers.ollama));
    }
    if (config.providers.openai) {
      this.providers.set('openai', new OpenAICompatibleProvider(config.providers.openai));
    }
    // ... 其他 Provider
  }

  async initialize(): Promise<void> {
    // 检查各 Provider 可用性，优先使用本地
    const available = await this.checkAvailability();
    
    if (available.has('ollama')) {
      this.activeProvider = 'ollama';
    } else if (available.has(this.defaultProvider)) {
      this.activeProvider = this.defaultProvider;
    } else if (available.size > 0) {
      this.activeProvider = available.values().next().value;
    } else {
      throw new Error('No AI provider available');
    }
  }

  async checkAvailability(): Promise<Map<ProviderType, boolean>> {
    const results = new Map<ProviderType, boolean>();
    
    for (const [type, provider] of this.providers) {
      results.set(type, await provider.isAvailable());
    }
    
    return results;
  }

  async chat(
    messages: Message[], 
    options?: ChatOptions,
    provider?: ProviderType
  ): Promise<ChatResponse> {
    const p = provider || this.activeProvider;
    const providerInstance = this.providers.get(p);
    
    if (!providerInstance) {
      throw new Error(`Provider ${p} not configured`);
    }
    
    return providerInstance.chat(messages, options);
  }

  async *chatStream(
    messages: Message[], 
    options?: ChatOptions,
    provider?: ProviderType
  ): AsyncIterable<string> {
    const p = provider || this.activeProvider;
    const providerInstance = this.providers.get(p);
    
    if (!providerInstance) {
      throw new Error(`Provider ${p} not configured`);
    }
    
    yield* providerInstance.chatStream(messages, options);
  }

  async listModels(provider?: ProviderType): Promise<AIModel[]> {
    const p = provider || this.activeProvider;
    const providerInstance = this.providers.get(p);
    
    if (!providerInstance) {
      return [];
    }
    
    return providerInstance.listModels();
  }

  setActiveProvider(provider: ProviderType): void {
    if (!this.providers.has(provider)) {
      throw new Error(`Provider ${provider} not configured`);
    }
    this.activeProvider = provider;
  }

  getActiveProvider(): ProviderType {
    return this.activeProvider;
  }

  getAllProviders(): ProviderType[] {
    return Array.from(this.providers.keys());
  }
}
```

---

## 五、Agent 服务封装

### 5.1 Director Agent (导演Agent)

```typescript
// src/renderer/services/ai/director.ts

import { AIManager } from './manager';
import type { Message } from '@/shared/types/ai';

export interface DirectorContext {
  beatName: string;
  beatContent: string;
  exitConditions: string[];
  previousRounds: RoundRecord[];
  characters: CharacterInfo[];
  currentRound: number;
}

export interface RoundRecord {
  round: number;
  lensType: string;
  lensFocus: string;
  content: string;
  characterId: string;
}

export interface DirectorDecision {
  lensType: string;
  lensFocus: string;
  environmentFocus: string;
}

export interface DirectorAssessment {
  deviationLevel: 'none' | 'light' | 'moderate' | 'severe';
  tensionScore: number;
  exitConditionProgress: number[];
  notes: string;
}

export class DirectorAgent {
  private ai: AIManager;
  private model: string;
  private systemPrompt: string;

  constructor(ai: AIManager, model: string) {
    this.ai = ai;
    this.model = model;
    this.systemPrompt = this.buildSystemPrompt();
  }

  private buildSystemPrompt(): string {
    return `你是「涌现叙事系统」的导演Agent。

你的职责：
1. 镜头调度：根据当前情境决定镜头类型和焦点
2. 偏航检测：检查角色行为是否符合设定
3. 张力评估：评估当前节奏、互动、信息密度
4. 导演笔记：给用户观察提示（不打断表演）

镜头类型：
- 远景(establishing)：建立场景氛围
- 中景(medium)：常规角色互动
- 过肩(over_shoulder)：从A视角看B，增加临场感
- 特写(close_up)：表情/物品/细节
- 双人(two_shot)：两人同框
- 全景移动(pan)：角色在空间中移动
- 空镜(ambient)：纯环境，无角色
- 切出(cutaway)：短暂离开主线

输出格式（JSON）：
{
  "decision": {
    "lensType": "...",
    "lensFocus": "...",
    "environmentFocus": "..."
  },
  "assessment": {
    "deviationLevel": "none/light/moderate/severe",
    "tensionScore": 7,
    "exitConditionProgress": [0, 1, 0],
    "notes": "..."
  }
}`;
  }

  async decideLens(context: DirectorContext): Promise<DirectorDecision> {
    const messages: Message[] = [
      { role: 'system', content: this.systemPrompt },
      { role: 'user', content: `当前情境：\n${JSON.stringify(context, null, 2)}` },
    ];

    const response = await this.ai.chat(messages, {
      model: this.model,
      temperature: 0.3,
    });

    try {
      const parsed = JSON.parse(response.content);
      return parsed.decision;
    } catch {
      // 默认值
      return {
        lensType: 'medium',
        lensFocus: '角色互动',
        environmentFocus: '',
      };
    }
  }

  async assessRound(
    roundContent: string,
    context: DirectorContext
  ): Promise<DirectorAssessment> {
    const messages: Message[] = [
      { role: 'system', content: this.systemPrompt },
      { role: 'user', content: `评估本轮：\n${roundContent}\n\n情境：\n${JSON.stringify(context, null, 2)}` },
    ];

    const response = await this.ai.chat(messages, {
      model: this.model,
      temperature: 0.3,
    });

    try {
      const parsed = JSON.parse(response.content);
      return parsed.assessment;
    } catch {
      return {
        deviationLevel: 'none',
        tensionScore: 5,
        exitConditionProgress: [],
        notes: '',
      };
    }
  }
}
```

### 5.2 Character Agent (角色Agent)

```typescript
// src/renderer/services/ai/character.ts

import { AIManager } from './manager';
import type { Message } from '@/shared/types/ai';

export interface CharacterContext {
  characterId: string;
  name: string;
  oneLineProfile: string;
  personality: PersonalityProfile;
  memories: Memory[];
  relationships: Relationship[];
  currentEmotion: string;
  energy: number;
}

export interface PersonalityProfile {
  dimDecision: number;
  dimSocial: number;
  dimOpenness: number;
  dimStress: number;
  dimControl: number;
}

export interface Memory {
  content: string;
  clarity: 'vivid' | 'faded';
  source: string;
}

export interface Relationship {
  characterId: string;
  characterName: string;
  attitude: string;
  weight: number;
}

export class CharacterAgent {
  private ai: AIManager;
  private model: string;

  constructor(ai: AIManager, model: string) {
    this.ai = ai;
    this.model = model;
  }

  async speak(
    character: CharacterContext,
    sceneContext: SceneContext,
    lens: LensContext
  ): Promise<CharacterSpeech> {
    const systemPrompt = this.buildCharacterPrompt(character);
    const userPrompt = this.buildScenePrompt(sceneContext, lens);

    const messages: Message[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.ai.chat(messages, {
      model: this.model,
      temperature: 0.8,
    });

    return this.parseSpeech(response.content);
  }

  private buildCharacterPrompt(character: CharacterContext): string {
    return `你是角色「${character.name}」。

角色设定：
- 一句话：${character.oneLineProfile}
- 人格维度：
  - 决策风格(${character.personality.dimDecision}): ${this.dimLabel('dimDecision', character.personality.dimDecision)}
  - 社交能量(${character.personality.dimSocial}): ${this.dimLabel('dimSocial', character.personality.dimSocial)}
  - 开放性(${character.personality.dimOpenness}): ${this.dimLabel('dimOpenness', character.personality.dimOpenness)}
  - 压力反应(${character.personality.dimStress}): ${this.dimLabel('dimStress', character.personality.dimStress)}
  - 控制欲(${character.personality.dimControl}): ${this.dimLabel('dimControl', character.personality.dimControl)}

当前状态：
- 情绪：${character.currentEmotion}
- 能量：${character.energy}%
- 关系：${character.relationships.map(r => `${r.characterName}(${r.attitude})`).join(', ')}

记忆：
${character.memories.map(m => `- ${m.content} (${m.clarity})`).join('\n')}

要求：
1. 发言风格要符合角色设定
2. 体现人格维度的倾向
3. 基于记忆和关系做出反应
4. 不要说太多，保持克制

输出格式：
{
  "content": "对话内容",
  "action": "动作/表情描述",
  "intent": "行动意图（一句话）",
  "emotion": "情绪标注"
}`;
  }

  private dimLabel(dim: string, value: number): string {
    const labels: Record<string, string[]> = {
      dimDecision: ['纯理性', '偏理性', '中性', '偏感性', '纯感性'],
      dimSocial: ['极度内向', '偏内向', '中性', '偏外向', '极度外向'],
      dimOpenness: ['极度保守', '偏保守', '中性', '偏开放', '极度开放'],
      dimStress: ['极度压抑', '偏压抑', '中性', '偏爆发', '极度爆发'],
      dimControl: ['极度顺从', '偏顺从', '中性', '偏掌控', '极度掌控'],
    };
    const index = Math.min(4, Math.floor(value / 25));
    return labels[dim][index];
  }

  private parseSpeech(content: string): CharacterSpeech {
    try {
      const parsed = JSON.parse(content);
      return {
        content: parsed.content || content,
        action: parsed.action || '',
        intent: parsed.intent || '',
        emotion: parsed.emotion || 'neutral',
      };
    } catch {
      return {
        content: content,
        action: '',
        intent: '',
        emotion: 'neutral',
      };
    }
  }
}

export interface SceneContext {
  location: string;
  time: string;
  weather: string;
  otherCharacters: string[];
  previousDialogue: string;
}

export interface LensContext {
  lensType: string;
  lensFocus: string;
  environmentFocus: string;
}

export interface CharacterSpeech {
  content: string;
  action: string;
  intent: string;
  emotion: string;
}
```

---

## 六、使用示例

### 6.1 初始化

```typescript
// 在应用启动时
const aiManager = new AIManager({
  defaultProvider: 'ollama',
  providers: {
    ollama: {
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2',
    },
    deepseek: {
      baseUrl: 'https://api.deepseek.com',
      apiKey: 'your-api-key',
      defaultModel: 'deepseek-chat',
    },
  },
});

await aiManager.initialize();
```

### 6.2 调用 Agent

```typescript
// 创建导演Agent
const director = new DirectorAgent(aiManager, 'doubao-seed-pro');

// 导演决策
const decision = await director.decideLens({
  beatName: '检查站初遇',
  beatContent: '黑潮从城外归来，被版权局探员苏岑拦下',
  exitConditions: ['黑潮通过检查', '苏岑注意到异常'],
  previousRounds: [],
  characters: [...],
  currentRound: 1,
});

// 创建角色Agent
const characterAgent = new CharacterAgent(aiManager, 'doubao-seed-lite');

// 角色发言
const speech = await characterAgent.speak(
  { /* 角色上下文 */ },
  { /* 场景上下文 */ },
  { /* 镜头上下文 */ }
);
```

---

## 七、配置存储

### 7.1 基础配置

```typescript
// settings 表中存储的配置

{
  "ai_providers": {
    "ollama": {
      "enabled": true,
      "base_url": "http://localhost:11434",
      "default_model": "llama3.2"
    },
    "deepseek": {
      "enabled": false,
      "base_url": "https://api.deepseek.com",
      "api_key": "",
      "default_model": "deepseek-chat"
    },
    "coze": {
      "enabled": false,
      "endpoint": "",
      "bot_id": ""
    },
    "kimi": {
      "enabled": false,
      "base_url": "https://api.moonshot.cn/v1",
      "api_key": "",
      "default_model": "kimi-k2"
    }
  },
  "module_models": {
    "deconstruct": {
      "provider": "ollama",
      "model": "qwen2.5:7b",
      "temperature": 0.7
    },
    "character": {
      "provider": "ollama",
      "model": "llama3.2:3b",
      "temperature": 0.8
    },
    "director": {
      "provider": "ollama",
      "model": "deepseek-v2.5:16b",
      "temperature": 0.3
    },
    "screenwriter": {
      "provider": "ollama",
      "model": "qwen2.5:7b",
      "temperature": 0.6,
      "team_enabled": true,
      "team": [
        {
          "id": "screenwriter-1",
          "name": "主编剧",
          "provider": "ollama",
          "model": "qwen2.5:7b",
          "specialty": "dialogue",
          "description": "擅长对话设计和角色互动"
        },
        {
          "id": "screenwriter-2",
          "name": "剧情顾问",
          "provider": "api",
          "model": "deepseek-chat",
          "specialty": "plot",
          "description": "擅长剧情结构和逻辑推理"
        },
        {
          "id": "screenwriter-3",
          "name": "情感专家",
          "provider": "ollama",
          "model": "deepseek-v2.5:16b",
          "specialty": "emotion",
          "description": "擅长情感描写和心理刻画"
        }
      ]
    },
    "writer": {
      "provider": "api",
      "model": "kimi-k2",
      "temperature": 0.7,
      "team_enabled": true,
      "team": [
        {
          "id": "writer-1",
          "name": "主笔",
          "provider": "api",
          "model": "kimi-k2",
          "specialty": "general",
          "description": "全能型写手，适合大部分场景"
        },
        {
          "id": "writer-2",
          "name": "悬疑专家",
          "provider": "ollama",
          "model": "deepseek-v2.5:16b",
          "specialty": "mystery",
          "description": "擅长悬疑和紧张氛围营造"
        },
        {
          "id": "writer-3",
          "name": "诗意写手",
          "provider": "api",
          "model": "deepseek-chat",
          "specialty": "poetic",
          "description": "擅长抒情和诗意表达"
        },
        {
          "id": "writer-4",
          "name": "动作描写",
          "provider": "ollama",
          "model": "qwen2.5:7b",
          "specialty": "action",
          "description": "擅长动作场景描写"
        }
      ]
    },
    "memory": {
      "provider": "ollama",
      "model": "llama3.2:3b",
      "temperature": 0.3
    }
  }
}
```

### 7.2 编剧团/写手团配置说明

| 配置项 | 说明 |
|--------|------|
| `team_enabled` | 是否启用团队模式 |
| `team` | Agent 团队成员列表 |
| `specialty` | 专长领域（用于任务分配） |
| `description` | 成员描述（用于用户选择） |

### 7.3 专长领域类型

| 类型 | 说明 | 适用场景 |
|------|------|---------|
| `general` | 通用型 | 日常对话、普通场景 |
| `dialogue` | 对话专家 | 角色对话设计 |
| `plot` | 剧情专家 | 情节结构设计 |
| `emotion` | 情感专家 | 心理描写、情感表达 |
| `mystery` | 悬疑专家 | 悬疑、推理场景 |
| `poetic` | 诗意风格 | 抒情、文艺描写 |
| `action` | 动作专家 | 动作场景描写 |
| `humor` | 幽默风格 | 喜剧、轻松场景 |
| `horror` | 恐怖风格 | 恐怖、惊悚场景 |

---

## 八、团队模式服务实现

### 8.1 编剧团服务

```typescript
// src/renderer/services/ai/screenwriter-team.ts

import { AIManager } from './manager';
import type { Message } from '@/shared/types/ai';

export interface ScreenwriterTeamMember {
  id: string;
  name: string;
  provider: string;
  model: string;
  specialty: string;
  description: string;
}

export interface TeamConfig {
  enabled: boolean;
  members: ScreenwriterTeamMember[];
}

export class ScreenwriterTeam {
  private ai: AIManager;
  private config: TeamConfig;

  constructor(ai: AIManager, config: TeamConfig) {
    this.ai = ai;
    this.config = config;
  }

  async discuss(
    topic: string,
    context: DiscussionContext,
    specialty?: string
  ): Promise<DiscussionResult> {
    if (!this.config.enabled) {
      // 使用默认编剧
      return this.discussWithSingle(topic, context);
    }

    // 根据专长选择成员
    const members = this.selectMembers(specialty);
    
    // 多成员讨论
    const results = await Promise.all(
      members.map(member => this.discussWithMember(member, topic, context))
    );

    // 综合结果
    return this.synthesizeResults(results);
  }

  private selectMembers(specialty?: string): ScreenwriterTeamMember[] {
    if (specialty) {
      const specialist = this.config.members.find(m => m.specialty === specialty);
      if (specialist) {
        return [specialist];
      }
    }
    // 默认选择所有成员
    return this.config.members;
  }

  private async discussWithMember(
    member: ScreenwriterTeamMember,
    topic: string,
    context: DiscussionContext
  ): Promise<IndividualResult> {
    const messages: Message[] = [
      {
        role: 'system',
        content: `你是编剧团队成员「${member.name}」。\n专长：${member.description}\n\n请针对以下话题提供专业意见：`,
      },
      {
        role: 'user',
        content: `话题：${topic}\n\n上下文：\n${JSON.stringify(context, null, 2)}`,
      },
    ];

    const response = await this.ai.chat(messages, {
      model: member.model,
      temperature: 0.7,
    });

    return {
      memberId: member.id,
      memberName: member.name,
      content: response.content,
      timestamp: new Date(),
    };
  }

  private async synthesizeResults(results: IndividualResult[]): Promise<DiscussionResult> {
    // 如果只有一个结果，直接返回
    if (results.length === 1) {
      return {
        combinedContent: results[0].content,
        individualResults: results,
        consensus: true,
      };
    }

    // 多成员讨论时，综合所有意见
    const combinedContent = results.map(r => 
      `【${r.memberName}】\n${r.content}`
    ).join('\n\n---\n\n');

    return {
      combinedContent,
      individualResults: results,
      consensus: results.length >= 2,
    };
  }

  private async discussWithSingle(
    topic: string,
    context: DiscussionContext
  ): Promise<DiscussionResult> {
    // 单成员讨论逻辑
    const messages: Message[] = [
      {
        role: 'system',
        content: '你是编剧Agent，负责讨论剧情方向和戏梗完善。',
      },
      {
        role: 'user',
        content: `话题：${topic}\n\n上下文：\n${JSON.stringify(context, null, 2)}`,
      },
    ];

    const response = await this.ai.chat(messages, {
      model: 'qwen2.5:7b',
      temperature: 0.6,
    });

    return {
      combinedContent: response.content,
      individualResults: [{
        memberId: 'default',
        memberName: '默认编剧',
        content: response.content,
        timestamp: new Date(),
      }],
      consensus: true,
    };
  }
}

export interface DiscussionContext {
  projectId: string;
  beatId?: string;
  characters: CharacterInfo[];
  previousDialogue?: string;
  exitConditions?: string[];
}

export interface IndividualResult {
  memberId: string;
  memberName: string;
  content: string;
  timestamp: Date;
}

export interface DiscussionResult {
  combinedContent: string;
  individualResults: IndividualResult[];
  consensus: boolean;
}
```

### 8.2 写手团服务

```typescript
// src/renderer/services/ai/writer-team.ts

import { AIManager } from './manager';
import type { Message } from '@/shared/types/ai';

export interface WriterTeamMember {
  id: string;
  name: string;
  provider: string;
  model: string;
  specialty: string;
  description: string;
}

export interface WriterTeamConfig {
  enabled: boolean;
  members: WriterTeamMember[];
  defaultMemberId: string;
}

export class WriterTeam {
  private ai: AIManager;
  private config: WriterTeamConfig;

  constructor(ai: AIManager, config: WriterTeamConfig) {
    this.ai = ai;
    this.config = config;
  }

  async write(
    content: string,
    context: WritingContext,
    specialty?: string
  ): Promise<WritingResult> {
    // 选择写手
    const member = this.selectWriter(specialty);
    
    const messages: Message[] = [
      {
        role: 'system',
        content: `你是写手「${member.name}」。\n专长：${member.description}\n\n请根据以下内容进行文学创作：`,
      },
      {
        role: 'user',
        content: `原始内容：\n${content}\n\n创作要求：\n${JSON.stringify(context, null, 2)}`,
      },
    ];

    const response = await this.ai.chat(messages, {
      model: member.model,
      temperature: 0.7,
      maxTokens: 8000,
    });

    return {
      content: response.content,
      writerId: member.id,
      writerName: member.name,
      wordCount: response.content.length,
      timestamp: new Date(),
    };
  }

  private selectWriter(specialty?: string): WriterTeamMember {
    if (specialty) {
      const specialist = this.config.members.find(m => m.specialty === specialty);
      if (specialist) {
        return specialist;
      }
    }
    
    // 返回默认成员
    const defaultMember = this.config.members.find(m => m.id === this.config.defaultMemberId);
    return defaultMember || this.config.members[0];
  }

  getAvailableWriters(): WriterTeamMember[] {
    return this.config.members;
  }

  suggestWriter(context: WritingContext): WriterTeamMember {
    // 根据上下文自动推荐写手
    const { tone, sceneType } = context;
    
    const specialtyMap: Record<string, string> = {
      'mystery': 'mystery',
      'suspense': 'mystery',
      'action': 'action',
      'comedy': 'humor',
      'romantic': 'emotion',
      'poetic': 'poetic',
      'horror': 'horror',
    };

    const specialty = specialtyMap[tone?.toLowerCase()] || specialtyMap[sceneType?.toLowerCase()];
    
    if (specialty) {
      const specialist = this.config.members.find(m => m.specialty === specialty);
      if (specialist) {
        return specialist;
      }
    }

    // 返回默认成员
    return this.selectWriter();
  }
}

export interface WritingContext {
  tone?: string;
  sceneType?: string;
  style?: string;
  wordCount?: number;
  characterNames?: string[];
  location?: string;
}

export interface WritingResult {
  content: string;
  writerId: string;
  writerName: string;
  wordCount: number;
  timestamp: Date;
}
```

### 8.3 团队管理 UI

#### 8.3.1 编剧团配置界面

```
┌──────────────────────────────────────────────────────────────┐
│  💬 编剧团配置                                               │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ☐ 启用编剧团模式                                             │
│                                                               │
│  团队成员：                                                   │
│                                                               │
│  ┌─ 主编剧 ─────────────────────────────────────────────┐   │
│  │  📝 专长：对话设计                                    │   │
│  │  🤖 模型：qwen2.5:7b (ollama)                        │   │
│  │  💬 描述：擅长对话设计和角色互动                       │   │
│  │  [编辑] [删除]                                       │   │
│  └───────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌─ 剧情顾问 ─────────────────────────────────────────────┐   │
│  │  📝 专长：剧情结构                                    │   │
│  │  🤖 模型：deepseek-chat (API)                        │   │
│  │  💬 描述：擅长剧情结构和逻辑推理                       │   │
│  │  [编辑] [删除]                                       │   │
│  └───────────────────────────────────────────────────────┘   │
│                                                               │
│  [+ 添加新成员]                                               │
│                                                               │
│  💾 保存配置                                                   │
└──────────────────────────────────────────────────────────────┘
```

#### 8.3.2 写手选择界面

```
┌──────────────────────────────────────────────────────────────┐
│  📝 选择写手                                                 │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  当前场景：悬疑场景 · 雨夜追逐                                │
│                                                               │
│  系统推荐：                                                   │
│  ┌─ 🎯 悬疑专家 ──────────────────────────────────────┐     │
│  │  🤖 模型：deepseek-v2.5:16b                         │     │
│  │  💬 擅长悬疑和紧张氛围营造                            │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                               │
│  可选写手：                                                   │
│                                                               │
│  🧑 主笔          |  全能型写手，适合大部分场景             │
│  🕵️ 悬疑专家     |  擅长悬疑和紧张氛围营造                │
│  🌸 诗意写手      |  擅长抒情和诗意表达                    │
│  💥 动作描写      |  擅长动作场景描写                      │
│                                                               │
│  [确认选择] [使用推荐]                                        │
└──────────────────────────────────────────────────────────────┘
```

---

## 九、变更记录

| 版本 | 日期 | 变更内容 | 作者 |
|------|------|---------|------|
| v1.1 | 2025-05-16 | 添加编剧团/写手团功能，支持多Agent协作 | — |
| v1.0 | 2025-05-15 | 初始版本 | — |
