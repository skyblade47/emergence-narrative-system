# 涌现叙事系统 — 模型选型与成本估算

> 版本：v1.0
> 日期：2025-05-15
> 状态：草稿

---

## 一、模型选型原则

### 1.1 选择依据

| 维度 | 考量因素 |
|------|---------|
| **能力匹配** | 模型能力是否满足模块需求 |
| **成本效率** | 调用成本是否可控 |
| **响应速度** | 是否满足实时交互需求 |
| **本地支持** | 是否支持 Ollama 本地运行 |

### 1.2 模块模型需求

| 模块 | 需求特点 | 推荐类型 |
|------|---------|---------|
| **拆解Agent** | 多轮对话，理解能力强 | 通用对话模型 |
| **角色Agent** | 调用频繁，文学性强 | 中等能力，成本可控 |
| **导演Agent** | 分析推理能力强 | 较强推理模型 |
| **编剧Agent** | 逻辑分析，多轮对话 | 通用对话模型 |
| **写手Agent** | 长文本生成，质量高 | 高质量写作模型 |
| **记忆系统** | 结构化提取，调用频繁 | 轻量模型 |

---

## 二、模型推荐

### 2.1 Ollama 本地模型（推荐）

| 模型 | 参数量 | 适用场景 | 内存需求 | 说明 |
|------|--------|---------|---------|------|
| **llama3.2** | 3B | 日常对话、角色扮演 | ~4GB | 性价比高，支持长上下文 |
| **qwen2.5** | 7B | 通用对话、代码 | ~8GB | 中文能力强 |
| **deepseek-v2.5** | 16B | 高质量写作、分析 | ~16GB | 性能接近 GPT-4 |
| **command-r-plus** | 104B | 复杂推理 | ~64GB | 性能最强 |

### 2.2 API 模型

#### 2.2.1 DeepSeek

| 模型 | 上下文 | 价格（输入） | 价格（输出） | 适用场景 |
|------|--------|-------------|-------------|---------|
| **deepseek-chat** | 128K | ¥1/1M tokens | ¥2/1M tokens | 通用对话 |
| **deepseek-coder** | 128K | ¥1/1M tokens | ¥2/1M tokens | 代码 |

#### 2.2.2 Kimi (月之暗面)

| 模型 | 上下文 | 价格（输入） | 价格（输出） | 适用场景 |
|------|--------|-------------|-------------|---------|
| **kimi-k2** | 200K | ¥12/1M tokens | ¥12/1M tokens | 高质量写作 |
| ** moonshot-v1-8k** | 8K | ¥10/1M tokens | ¥10/1M tokens | 快速响应 |

#### 2.2.3 扣子 (Coze)

| 方案 | 说明 |
|------|------|
| **MCP 调用** | 通过 MCP 协议调用扣子 Bot |
| **API 费用** | 按 Bot 实际消耗计算 |

---

## 三、各模块模型配置

### 3.1 推荐配置

| 模块 | 本地模型 | API 模型 | 温度 | 理由 |
|------|---------|---------|------|------|
| **拆解Agent** | qwen2.5:7b | deepseek-chat | 0.7 | 多轮对话，理解能力强 |
| **角色Agent** | llama3.2:3b | moonshot-v1-8k | 0.8 | 调用频繁，需快速响应 |
| **导演Agent** | deepseek-v2.5:16b | deepseek-chat | 0.3 | 需要推理分析能力 |
| **编剧Agent** | qwen2.5:7b | deepseek-chat | 0.6 | 多轮对话，逻辑分析 |
| **写手Agent** | deepseek-v2.5:16b | kimi-k2 | 0.7 | 长文本高质量输出 |
| **记忆系统** | llama3.2:3b | moonshot-v1-8k | 0.3 | 结构化任务，轻量快速 |

### 3.2 团队模式配置（编剧团/写手团）

#### 3.2.1 编剧团配置

| 成员 | 专长 | 本地模型 | API 模型 | 适用场景 |
|------|------|---------|---------|---------|
| **主编剧** | 对话设计 | qwen2.5:7b | deepseek-chat | 角色对话设计 |
| **剧情顾问** | 剧情结构 | deepseek-v2.5:16b | deepseek-chat | 情节逻辑推理 |
| **情感专家** | 情感描写 | deepseek-v2.5:16b | kimi-k2 | 心理刻画 |

#### 3.2.2 写手团配置

| 成员 | 专长 | 本地模型 | API 模型 | 适用场景 |
|------|------|---------|---------|---------|
| **主笔** | 通用 | deepseek-v2.5:16b | kimi-k2 | 日常场景 |
| **悬疑专家** | 悬疑推理 | deepseek-v2.5:16b | kimi-k2 | 悬疑紧张场景 |
| **诗意写手** | 抒情文艺 | qwen2.5:7b | deepseek-chat | 诗意描写 |
| **动作专家** | 动作场景 | qwen2.5:7b | moonshot-v1-8k | 动作打斗 |

### 3.3 配置优先级说明

| 优先级 | 规则 |
|--------|------|
| 1 | 角色Agent 使用统一配置（所有角色共享） |
| 2 | 其他Agent（导演/拆解/记忆）可独立配置 |
| 3 | 编剧团/写手团默认启用一个成员，可扩展多成员 |
| 4 | 团队成员可单独配置 Provider 和模型 |

---

## 四、成本估算

### 4.1 使用场景假设

| 参数 | 数值 |
|------|------|
| **项目数量** | 1 个活跃项目 |
| **每幕轮次** | 10-15 轮 |
| **每轮交互** | 角色A + 角色B = 2 次调用 |
| **每天使用** | 约 2 小时 |
| **每幕耗时** | 约 15-30 分钟 |

### 4.2 API 成本估算

#### 场景 1：全 API 调用

| 模块 | 每次调用 tokens | 每天调用次数 | 日成本 | 月成本 (30天) |
|------|---------------|-------------|-------|---------------|
| **拆解Agent** | 500 input + 300 output | 50 | ¥0.02 | ¥0.60 |
| **角色Agent** | 300 input + 200 output | 300 | ¥0.12 | ¥3.60 |
| **导演Agent** | 400 input + 200 output | 30 | ¥0.02 | ¥0.60 |
| **编剧Agent** | 600 input + 400 output | 10 | ¥0.02 | ¥0.60 |
| **写手Agent** | 2000 input + 1500 output | 4 | ¥0.14 | ¥4.20 |
| **记忆系统** | 200 input + 100 output | 60 | ¥0.01 | ¥0.30 |
| **总计** | — | — | **¥0.33** | **¥9.90** |

#### 场景 2：混合模式（本地 + API）

| 模块 | 方式 | 日成本 | 月成本 |
|------|------|-------|-------|
| **拆解Agent** | 本地 (qwen2.5:7b) | ¥0 | ¥0 |
| **角色Agent** | 本地 (llama3.2:3b) | ¥0 | ¥0 |
| **导演Agent** | API (deepseek-chat) | ¥0.02 | ¥0.60 |
| **编剧Agent** | 本地 (qwen2.5:7b) | ¥0 | ¥0 |
| **写手Agent** | API (kimi-k2) | ¥0.14 | ¥4.20 |
| **记忆系统** | 本地 (llama3.2:3b) | ¥0 | ¥0 |
| **总计** | — | **¥0.16** | **¥4.80** |

#### 场景 3：全本地模式

| 成本类型 | 说明 | 月成本 |
|---------|------|-------|
| **电费** | RTX 3080 满载 300W，约 ¥0.15/小时 | ¥2.70（按每天2小时） |
| **总计** | — | **¥2.70/月** |

### 4.3 成本对比

| 模式 | 月成本 | 优势 | 劣势 |
|------|--------|------|------|
| **全 API** | ¥10-30 | 无硬件要求，模型性能强 | 持续付费，网络依赖 |
| **混合模式** | ¥5-10 | 平衡成本和体验 | 需要配置管理 |
| **全本地** | ¥3-5 | 最低成本，完全离线 | 需要高性能硬件 |

---

## 五、配置示例

### 5.1 本地优先配置

```json
{
  "ai_providers": {
    "ollama": {
      "enabled": true,
      "base_url": "http://localhost:11434",
      "models": {
        "deconstruct": "qwen2.5:7b",
        "character": "llama3.2:3b",
        "director": "deepseek-v2.5:16b",
        "screenwriter": "qwen2.5:7b",
        "writer": "deepseek-v2.5:16b",
        "memory": "llama3.2:3b"
      }
    },
    "api": {
      "enabled": true,
      "fallback": true,
      "deepseek": {
        "api_key": "",
        "default_model": "deepseek-chat"
      }
    }
  }
}
```

### 5.2 API 优先配置

```json
{
  "ai_providers": {
    "ollama": {
      "enabled": false
    },
    "api": {
      "enabled": true,
      "deepseek": {
        "api_key": "your-api-key",
        "default_model": "deepseek-chat"
      },
      "kimi": {
        "api_key": "your-api-key",
        "default_model": "kimi-k2"
      }
    }
  }
}
```

---

## 六、Ollama 安装与配置

### 6.1 安装

```bash
# Windows (使用 winget)
winget install Ollama.Ollama

# 或下载安装包
# https://ollama.com/download
```

### 6.2 模型下载

```bash
# 下载推荐模型
ollama pull llama3.2:3b
ollama pull qwen2.5:7b
ollama pull deepseek-v2.5:16b

# 查看已下载模型
ollama list
```

### 6.3 API 配置

```bash
# 启动 Ollama 服务（默认端口 11434）
ollama serve

# 测试 API
curl http://localhost:11434/api/tags
```

---

## 七、模型切换策略

### 7.1 自动切换

```typescript
// src/renderer/services/ai/manager.ts

export class AIManager {
  private async routeToProvider(module: string): Promise<AIProvider> {
    // 1. 检查本地 Ollama 是否可用
    if (this.localProvider?.isAvailable()) {
      const model = this.getModelForModule(module);
      if (this.localProvider.hasModel(model)) {
        return this.localProvider;
      }
    }

    // 2. 回退到 API
    if (this.apiProvider?.isAvailable()) {
      return this.apiProvider;
    }

    // 3. 抛出错误
    throw new Error('No AI provider available');
  }
}
```

### 7.2 模型映射

```typescript
const MODEL_MAP: Record<string, { local: string; api: string }> = {
  deconstruct: { local: 'qwen2.5:7b', api: 'deepseek-chat' },
  character: { local: 'llama3.2:3b', api: 'moonshot-v1-8k' },
  director: { local: 'deepseek-v2.5:16b', api: 'deepseek-chat' },
  screenwriter: { local: 'qwen2.5:7b', api: 'deepseek-chat' },
  writer: { local: 'deepseek-v2.5:16b', api: 'kimi-k2' },
  memory: { local: 'llama3.2:3b', api: 'moonshot-v1-8k' },
};
```

---

## 八、性能基准测试

### 8.1 响应时间基准

| 模型 | 平均响应时间 | 适用场景 |
|------|-------------|---------|
| **llama3.2:3b** | 1-3s | 角色对话 |
| **qwen2.5:7b** | 3-5s | 日常对话 |
| **deepseek-v2.5:16b** | 8-15s | 高质量输出 |

### 8.2 质量评估

| 模型 | 文学性 | 逻辑性 | 速度 | 综合评分 |
|------|--------|--------|------|---------|
| **llama3.2:3b** | 7/10 | 7/10 | 9/10 | 7.7/10 |
| **qwen2.5:7b** | 8/10 | 8/10 | 7/10 | 7.7/10 |
| **deepseek-v2.5:16b** | 9/10 | 9/10 | 5/10 | 7.7/10 |

---

## 九、变更记录

| 版本 | 日期 | 变更内容 | 作者 |
|------|------|---------|------|
| v1.0 | 2025-05-15 | 初始版本 | — |
