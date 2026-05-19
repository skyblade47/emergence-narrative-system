# 涌现叙事系统 — 模块详细设计

> 版本：v1.0
> 日期：2025-05-15
> 状态：草稿

---

## 一、Phase 1：核心体验闭环

### 1.1 M1：拆解Agent + 碎片导入

#### 1.1.1 功能概述

把用户脑中零散的设定、角色碎片、画面片段，通过引导式对话，变成最少够演一幕戏的"可启动项目"。

#### 1.1.2 核心原则

| 原则 | 说明 |
|------|------|
| **不问不答** | 用户没提到的，AI不擅自补充 |
| **一次只问1-2个问题** | 不信息轰炸，不疲劳审阅 |
| **随时可以"先演起来"** | 任何时候够一幕就能跳过剩下的步骤去片场 |
| **保留所有原始素材** | 用户说的每一句话都原文记录，不"润色"不"概括" |
| **AI是镜子，不是画笔** | AI的作用是帮用户看清自己已有的东西，不是新增 |
| **设定可以随时推翻** | 对话中用户可以随时说"等等，改一下"，AI更新记录 |

#### 1.1.3 入口设计

```
┌──────────────────────────────────────────────────────────────┐
│                     🎬 涌现叙事系统                           │
│                                                              │
│              把你的画面变成故事，而不是憋在脑子里               │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  📝 说说你脑子里有什么？                                │  │
│  │                                                          │  │
│  │  可以是：世界设定 | 角色碎片 | 某个画面 | 一段对话       │  │
│  │  哪怕只是一句话，也够开始。                              │  │
│  │                                                          │  │
│  │  [在此输入或粘贴...]                                     │  │
│  │                                                          │  │
│  │  [📎 上传文档]                                           │  │
│  │                                                          │  │
│  │  或者从之前中断的地方继续：                                │  │
│  │  [继续上次的讨论...]  [从已有的项目继续...]                │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

#### 1.1.4 对话状态机

```
用户输入/上传
      │
      ▼
┌─────────────────┐
│  greeting       │ ← 欢迎 + 请用户说说
│  (初始状态)      │
└────────┬────────┘
         │ 用户说了内容
         ▼
┌─────────────────┐
│  confirm_tone   │ ← 确认基调/视角（1-2个问题）
└────────┬────────┘
         │ 用户确认
         ▼
┌─────────────────┐
│ character_intro │ ← 确认核心角色+性格（逐角色讨论）
└────────┬────────┘
         │
    ┌────┴────┐
[用户想继续]  [够一幕了]
    │         │
    ▼         ▼
┌──────────┐ ┌──────────────┐
│ scene_   │ │ suggest_     │
│ fragments│ │ studio       │
│ (收集画面)│ │ (建议进片场)  │
└─────┬────┘ └──────┬───────┘
      │             │
      ▼             │
┌──────────┐        │
│ exit_    │        │
│ condition│        │
│ (确认出口)│        │
└─────┬────┘        │
      │             │
      └──────┬──────┘
             │
             ▼
     ┌──────────────┐
     │ project_     │ ← 创建项目→进片场
     │ create       │
     └──────────────┘
```

#### 1.1.5 组件结构

```typescript
// src/renderer/pages/Home/Home.tsx

interface HomeProps {}

export function Home({}: HomeProps) {
  const [session, setSession] = useState<DeconstructSession | null>(null);

  return (
    <div className="h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center p-8">
        <DeconstructWizard session={session} onSessionUpdate={setSession} />
      </main>
    </div>
  );
}

// src/renderer/pages/Home/components/DeconstructWizard.tsx

export interface DeconstructSession {
  state: 'greeting' | 'confirm_tone' | 'character_intro' | 'scene_fragments' | 'exit_condition' | 'suggest_studio';
  rawInput: string;
  tone: string | null;
  perspective: string | null;
  characters: CharacterDraft[];
  fragments: string[];
  exitConditions: string[];
}
```

---

### 1.2 M2：片场（核心舞台）

#### 1.2.1 页面布局

```
┌────────────────────────────────────────────────────────────────────┐
│  🎬 片场 · 第一卷·入城 · 第一幕：检查站初遇                       │
├──────────┬─────────────────────────────────────┬──────────────────┤
│ 角色面板  │         主舞台（表演区）              │ 导演监视器       │
│ (220px)  │         (flex-1)                    │ (280px)         │
│          │                                      │                  │
│ 🎭 黑潮  │ ┌─ 🎥 [过肩·从苏岑肩头看黑潮] ────┐│ 📋 场景状态      │
│ L1       │ │                                     ││  幕1·场景1       │
│ 能量: 72 │ │ 雨从黑潮的发梢滴下来，他没擦。       ││  轮次 5/15       │
│ 情绪: 警惕│ │ 他把证件从窗口递进去。              ││                  │
│ 状态: 正常│ │                                     ││ 🎥 当前镜头      │
│          │ │ 🎭 [黑潮] "证件。"                   ││  [过肩·苏岑视角] │
│ ──────   │ │ 声音不大，被雨声压了一半。            ││                  │
│ 记忆     │ │ ─────────────────────────────    ││ 📷 镜头序列      │
│ ∙ 苏岑   │ │ 🎥 [特写] 证件                      ││  ❹特写(证件) →  │
│   的样子 │ │ 边缘磨损的塑料卡，照片里的脸          ││  ❺过肩 ← 当前   │
│ ∙ 她     │ │ 比现在年轻几岁。籍贯栏空白。          ││                  │
│   是版权 │ │                                     ││ 🚦 偏航          │
│   局职员 │ │ 🎭 [苏岑] "城外来的？"              ││  ✅ 无偏航       │
│          │ │ 她低头看了一眼证件，又抬头看他。      ││                  │
│ ──────   │ │ 她看的不是证件，是他的眼睛。         ││ 📊 张力          │
│ 关系     │ │                                     ││  节奏 ████░░ 7   │
│ 苏岑     │ └─────────────────────────────────────┘│  互动 ███░░░ 6   │
│ 陌生(30) │                                       │  信息 ██░░░░ 4   │
│          │ ┌─ 导演椅（底部控制栏）──────────────┐│                  │
│ [🧠 记忆]│ │                                     ││ 📈 出口条件      │
│          │ │  [⏸暂停] [🔄重来] [📝存下来] [💬讨论]││  ☐ 黑潮通过    │
│          │ │  ┌──────────────────────┐ [发送]    ││  ☑ 苏岑注意到   │
│          │ │  │💡给方向/改镜头...     │          ││                  │
│          │ │  └──────────────────────┘          ││ 💡 导演笔记      │
│          │ └─────────────────────────────────────┘│ "她的直觉在     │
│          │                                       │  告诉她这个人   │
└──────────┴─────────────────────────────────────┴──────────────────┘
```

#### 1.2.2 组件结构

```typescript
// src/renderer/pages/Studio/Studio.tsx

export function Studio() {
  const { projectId, beatId } = useParams();
  const studioStore = useStudioStore();

  // 监听键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && !e.ctrlKey) {
        e.preventDefault();
        studioStore.togglePause();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="h-screen flex flex-col bg-stone-900 text-stone-100">
      <StudioHeader />
      <div className="flex-1 flex overflow-hidden">
        <CharacterPanel />
        <MainStage />
        <DirectorMonitor />
      </div>
      <DirectorChair />
    </div>
  );
}
```

#### 1.2.3 表演循环

```
进入片场
  │
  ▼
第1轮：导演Agent决定镜头（远景·建立环境）
  → 环境描述写入主舞台
  → 角色A发言（根据性格+场景+记忆）
  → 角色B回应（根据性格+关系+A的发言）
  → 导演Agent评估本轮（偏航/张力/出口进度）
  → 前端刷新
  │
  ▼
第2轮：导演Agent决定镜头（中景·推进对话）
  → ...（同上循环）
  │
  ▼
··· 持续表演，您在看，不用做任何事 ···
  │
  ▼
您觉得有意思了 → 可以做的事：
  ├─ [⏸ 暂停] → 表演停在当前轮
  │    ├─ 💬 讨论 → 跳转到编剧会(M3)
  │    ├─ 💡 给方向 → 输入一句话指引
  │    └─ ▶ 继续
  ├─ [🔄 重来一幕] → 整幕重置
  ├─ [📝 存下来] → 调用写手Agent(M5)
  └─ 或什么都不做 → 继续看
  │
  ▼
··· 直到出口条件全部满足 ···
  │
  ▼
出口条件已满足 ✅ → 这一幕的自然终点
  ├─ [📝 存下来] → 变成一章小说
  ├─ [下一幕] → 继续拍续集
  └─ [💬 讨论] → 去编剧会聊聊新想法
```

---

### 1.3 M4：导演Agent（含镜头系统）

#### 1.3.1 职责概述

```
🎯 导演Agent 完整职责

├─ 🎥 镜头调度（每轮开始前）
│   ├─ 根据上轮内容+戏梗方向+角色状态
│   ├─ 实时判断"现在观众最需要感知什么"
│   └─ 输出：镜头类型 + 环境焦点 + 叙事中心

├─ 📍 场面调度
│   ├─ 角色站位与空间关系
│   ├─ 角色动线
│   └─ 物理交互指示

├─ 🚦 偏航检测（每轮结束后）
│   └─ 角色行为是否符合设定

├─ 📊 张力评估（每轮结束后）
│   └─ 节奏/互动/信息三维评分

├─ 📈 出口条件追踪
│   └─ 进度更新

└─ 💡 导演笔记
    └─ 对当前表演的观察和提示
```

#### 1.3.2 镜头类型表

| 镜头类型 | 用途 | 典型时机 | 叙事效果 |
|---------|------|---------|---------|
| **远景** 🌄 | 建立场景氛围 | 开场/转场 | 让读者"看到"空间 |
| **中景** 🎭 | 常规角色互动 | 对话进行中 | 推进剧情 |
| **过肩** 👀 | 从A视角看B | 对峙/关键对话 | 拉近读者与某角色的距离 |
| **特写** 🔍 | 表情/物品/细节 | 情感高潮/关键道具 | 放大情绪或提示 |
| **双人** 👥 | 两人同框 | 亲密/对峙 | 展示关系动态 |
| **全景移动** 🏃 | 角色在空间中移动 | 追逐/探索 | 动态推进 |
| **空镜** 🌧️ | 纯环境，无角色 | 节奏缓冲/情绪渲染 | 让读者"呼吸" |
| **切出** ✂️ | 短暂离开主线 | 伏笔/平行事件 | 制造悬念 |

#### 1.3.3 服务封装

```typescript
// src/renderer/services/studio/director.ts

export interface DirectorService {
  decideLens(context: StudioContext): Promise<LensDecision>;
  assessRound(content: RoundContent, context: StudioContext): Promise<Assessment>;
  checkDeviation(content: CharacterContent): Promise<DeviationResult>;
}

export class DirectorServiceImpl implements DirectorService {
  constructor(
    private aiManager: AIManager,
    private db: Database
  ) {}

  async decideLens(context: StudioContext): Promise<LensDecision> {
    // 详见 AI适配层设计 中的 DirectorAgent
  }

  async assessRound(content: RoundContent, context: StudioContext): Promise<Assessment> {
    // 详见 AI适配层设计 中的 DirectorAgent
  }

  async checkDeviation(content: CharacterContent): Promise<DeviationResult> {
    // 读取角色设定
    const character = await this.db.characters.find(content.characterId);
    
    // 调用 AI 检测偏航
    const result = await this.aiManager.chat([
      { role: 'system', content: DEVIAION_CHECK_PROMPT },
      { role: 'user', content: JSON.stringify({ character, content }) },
    ], { temperature: 0.3 });

    return this.parseDeviationResult(result);
  }
}
```

---

### 1.4 M6a：记忆系统

#### 1.4.1 记忆类型

| 类型 | 说明 | 更新频率 |
|------|------|---------|
| **工作记忆** | 本轮发生了什么、情绪状态、印象变化 | 每轮更新 |
| **性格快照** | 性格维度的微调、关系权重变化 | 每幕结束更新 |
| **待回收** | "这个信息以后可能用得上" | 自动标注 |

#### 1.4.2 存储结构

```typescript
// character_memories 表

interface CharacterMemory {
  id: string;
  characterId: string;
  content: string;
  type: 'working' | 'pending' | 'archived';
  clarity: 'vivid' | 'faded' | 'suppressed';
  sourceBeatId: string;
  sourceRound: number;
  tags: string[];
  createdAt: string;
}
```

#### 1.4.3 记忆在角色发言中的作用

```
角色Agent发言前：
├─ 读取工作记忆 → "我刚才做了什么，对方说了什么"
├─ 读取性格快照 → "我是一个什么样的人"
├─ 读取关系图谱 → "我对他是什么态度"
├─ 读取记忆指令 → "这场戏我需要记住什么"
└─ → 综合生成发言
```

#### 1.4.4 服务封装

```typescript
// src/renderer/services/memory/memory.ts

export interface MemoryService {
  createMemory(memory: CreateMemoryInput): Promise<CharacterMemory>;
  updateMemory(id: string, updates: UpdateMemoryInput): Promise<void>;
  getCharacterMemories(characterId: string): Promise<CharacterMemory[]>;
  archiveOldMemories(characterId: string, beforeBeatId: string): Promise<void>;
  extractMemoriesFromRound(roundId: string): Promise<MemoryExtract[]>;
}

export class MemoryServiceImpl implements MemoryService {
  async extractMemoriesFromRound(roundId: string): Promise<MemoryExtract[]> {
    // 调用 AI 从交互记录中提取记忆
    const interaction = await this.db.interactions.find(roundId);
    
    const result = await this.aiManager.chat([
      { role: 'system', content: MEMORY_EXTRACT_PROMPT },
      { role: 'user', content: JSON.stringify(interaction) },
    ], { temperature: 0.3 });

    return JSON.parse(result.content);
  }
}
```

---

### 1.5 M6b：记忆图谱

#### 1.5.1 界面设计

```
┌──────────────────────────────────────────────────────────────┐
│  🧠 记忆图谱 · 当前聚焦：黑潮                                │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │                   图谱区域（力导向图）                    │  │
│  │                                                         │  │
│  │          ┌──────────┐                                   │  │
│  │          │  🎭 黑潮  │  ← 当前聚焦角色（高亮）            │  │
│  │          │  L1主角   │                                   │  │
│  │          └────┬─────┘                                   │  │
│  │               │                                          │  │
│  │        ┌──────┼──────┐                                    │  │
│  │        │      │      │                                    │  │
│  │        ▼      │      ▼                                    │  │
│  │  ┌─────────┐  │  ┌─────────┐                             │  │
│  │  │ 📄 记忆A  │  │  │ 📄 记忆C │                             │  │
│  │  │ "苏岑给  │  │  │ "证件    │                             │  │
│  │  │ 了地址"  │  │  │ 籍贯    │                             │  │
│  │  │         │  │  │ 空白"   │                             │  │
│  │  └────┬────┘  │  └────┬────┘                             │  │
│  │       │       │  └─────┴───┐  │                          │  │
│  │       │ ┌─────┴───┐  │      │                           │  │
│  │       │ │ 🎭 苏岑  │  │      │  ← 关联角色节点           │  │
│  │       │ │ L2 · 信任│  │      │                           │  │
│  │       │ │ 度 35    │  │      │                           │  │
│  │       │ └────┬─────┘  │      │                           │  │
│  │       │      │        │      │                           │  │
│  │       │      ▼        │      │                           │  │
│  │       │  ┌─────────┐  │      │                           │  │
│  │       │  │ 📄 记忆B │  │      │                           │  │
│  │       │  │ "她注意  │  │      │                           │  │
│  │       │  │ 到我的   │  │      │                           │  │
│  │       │  │ 徽章"    │  │      │                           │  │
│  │       │  └─────────┘  │      │                           │  │
│  │       │               │      │                           │  │
│  │  ┌────┴─────┐        │      │                           │  │
│  │  │ 🔒 待回收   │        │      │                           │  │
│  │  │ "她的徽章  │        │      │                           │  │
│  │  │ 编号特殊"  │        │      │                           │  │
│  │  └──────────┘        │      │                           │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                               │
│  底部工具栏：                                                  │
│  [🎭 切到黑潮] [🎭 切到苏岑] [🌐 全图] 🔍 [搜索...]        │
│  [+ 手动添加记忆] [🔄 刷新]                                   │
└─────────────────────────────────────────────────────────────┘
```

#### 1.5.2 组件结构

```typescript
// src/renderer/components/Memory/MemoryGraph.tsx

import ReactFlow, { 
  Node, 
  Edge, 
  Controls, 
  Background 
} from 'reactflow';
import 'reactflow/dist/style.css';

export function MemoryGraph() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);

  useEffect(() => {
    // 从数据库加载数据
    loadGraphData();
  }, [characterId]);

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_, node) => setSelectedNode(node)}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>

      {selectedNode && (
        <MemoryDetailPanel 
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
```

---

## 二、Phase 2：产出与迭代

### 2.1 M3：编剧会

#### 2.1.1 讨论模式

| 模式 | 用途 |
|------|------|
| **💡 头脑风暴** | 看完表演想发散但不知道往哪个方向走 |
| **🔍 深度挖掘** | 某个点很感兴趣，想深入 |
| **🔎 逻辑检查** | 感觉哪里不对劲，但说不清 |
| **🎭 角色代入** | 想知道自己扮演的角色此时在想什么 |

#### 2.1.2 界面设计

```
┌──────────────────────────────────────────────────────────────┐
│  💬 编剧会 · 讨论当前表演                                     │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  讨论模式：                                                   │
│  [💡头脑风暴] [🔍深度挖掘] [🔎逻辑检查] [🎭角色代入]        │
│                                                               │
│  ┌─ 当前讨论 ──────────────────────────────────────────┐  │
│  │                                                       │  │
│  │  💡 用户："我觉得苏岑帮黑潮的动机还不够"              │  │
│  │                                                       │  │
│  │  ── 编剧Agent回应 ──                                   │  │
│  │                                                       │  │
│  │  "基于已有信息，我找到了几种可能的动机方向：           │  │
│  │                                                       │  │
│  │  A. 苏岑的上级要求她留意城外人的特殊特征               │  │
│  │  B. 她个人认识黑潮佩戴的编制符号                      │  │
│  │  C. 她正在私自收集某种类型的入境记录                   │  │
│  │                                                       │  │
│  │  要深挖哪个方向？"                                    │  │
│  │                                                       │  │
│  │  [选A] [选B] [选C] [都不是，我是这么想的：]            │  │
│  │                                                       │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                               │
│  出口：                                                       │
│  [💾 确认决议] [▶ 继续讨论] [🎬 回片场]                    │
└──────────────────────────────────────────────────────────────┘
```

#### 2.1.3 决议类型

| 类型 | 含义 | 后续影响 |
|------|------|---------|
| **完善设定** | 新增或修改设定 | 后续角色发言/导演评估基于新设定 |
| **修改剧本** | 调整当前或后续幕的戏梗 | 编剧Agent更新剧本文件 |
| **标记待补充** | 记下来以后处理 | 在存稿/M9中可查 |
| **有意的选择** | 用户知道这里有漏洞，就是故意的 | 主舞台中标记"🤖 有意的选择" |
| **不处理** | 讨论完了，不改任何东西 | 仅记录讨论 |

---

### 2.2 M5：写手Agent

#### 2.2.1 文风配置

```typescript
// 项目设置中的文风配置

interface StyleConfig {
  style: '冷硬派' | '诗意' | '华丽' | '悬疑' | '简洁';
  description: string;
  preferences: {
    paragraphLength: 'short' | 'medium' | 'long';
    dialogueStyle: 'minimal' | 'moderate' | 'detailed';
    descriptionDensity: 'low' | 'medium' | 'high';
    internalMonologue: 'never' | 'rare' | 'occasional' | 'frequent';
    sensoryFocus: ('visual' | 'auditory' | 'tactile' | 'olfactory' | 'gustatory')[];
  };
}
```

#### 2.2.2 生成模式

| 模式 | 说明 |
|------|------|
| **整幕保存** | 看完一幕觉得好 → 点击 [📝 存下来] → 变成一章小说 |
| **片段保存** | 看中一段对话 → 原始记录保留到存稿素材库 |
| **模板保存** | 当前戏梗+表演风格 → 作为后续模板 |

#### 2.2.3 服务封装

```typescript
// src/renderer/services/writer/writer.ts

export interface WriterService {
  generateChapter(beatId: string, style: StyleConfig): Promise<Narrative>;
  generateFragment(content: string, style: StyleConfig): Promise<string>;
  refineText(content: string, operation: 'polish' | 'expand' | 'condense'): Promise<string>;
}

export class WriterServiceImpl implements WriterService {
  async generateChapter(beatId: string, style: StyleConfig): Promise<Narrative> {
    // 1. 获取幕的所有交互记录
    const interactions = await this.db.interactions.findByBeat(beatId);
    
    // 2. 构建 prompt
    const prompt = this.buildChapterPrompt(interactions, style);
    
    // 3. 调用写手Agent
    const response = await this.aiManager.chat([
      { role: 'system', content: WRITER_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ], { temperature: 0.7, maxTokens: 8000 });

    // 4. 解析结果
    return this.parseChapterResponse(response.content);
  }

  async refineText(content: string, operation: string): Promise<string> {
    // 实现润色/扩写/缩写功能
  }
}
```

---

### 2.3 M7：存稿/阅读

#### 2.3.1 章节列表

```
📚 第一卷：入城
└─ 📖 第一章：检查站  ← 已发布
└─ 📖 第二章：地下办公室  ← 已发布
└─ 📖 第三章：检查站  ← 刚生成，待审
└─ 📋 第二卷：漩涡  ← 大纲中
```

#### 2.3.2 编辑器设计

```
┌──────────────────────────────────────────────────────────────┐
│  📝 编辑 · 第三章：检查站                                    │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─ 富文本编辑器 ────────────────────────────────────┐  │
│  │  # 第三章：检查站                              │  │
│  │  [B] [I] [U] | [H1] [H2] | [🔗] [📷]        │  │
│  │  ─────────────────────────────────────────── │  │
│  │  雨没有停的意思...                              │  │
│  └──────────────────────────────────────────────┘  │
│                                                       │
│  字数：3428 | [💾 保存] [↩️ 退回只读]                │
│  ───────────────────────────────────────               │
│  📋 AI 写作助手侧边栏                                  │
│  ┌────────────────────────────────────────────┐      │
│  │  选中文本：                                  │      │
│  │  "她低头看证件的时候..."                     │      │
│  │                                               │      │
│  │  快捷操作：                                    │      │
│  │  [✍️ 润色] [↔️ 扩写] [✂️ 缩写]              │      │
│  │  [💬 增强对话] [🌄 增强描写] [💪 增强张力]    │      │
│  │                                               │      │
│  │  [✅ 采纳] [🔄 再试一次] [❌ 不要]          │      │
│  └────────────────────────────────────────────┘      │
└──────────────────────────────────────────────────────┘
```

---

## 三、Phase 3：管理与配置

### 3.1 M8：角色管理

#### 3.1.1 角色列表

```
┌──────────────────────────────────────────────────────────────┐
│  🎭 角色管理 · 全部角色（6）                                │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  当前角色                                                    │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │ 🎭 黑潮 │ L1主角 │ 能量:72 │ 状态:活跃 │ 登场:第1幕  │ │
│  │ [📋详情] [💤休眠] [🎯聚焦]                              │ │
│  ├─────────────────────────────────────────────────────────┤ │
│  │ 🎭 苏岑 │ L2配角 │ 能量:65 │ 状态:活跃 │ 登场:第1幕  │ │
│  │ [📋详情] [💤休眠] [🎯聚焦]                              │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                               │
│  休眠角色                                                    │
│  无                                                        │
│                                                               │
│  备选角色                                                   │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │ 👤 老陈 │ 建议场景：第4幕 │ 类型：线索性NPC            │ │
│  │ [👋激活] [🗑️移除]                                       │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

#### 3.1.2 角色详情

```
┌──────────────────────────────────────────────────────────────┐
│  🎭 黑潮 · L1主角                                           │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─ 基本信息 ──────────────────────────────────────┐       │
│  │  名字：黑潮 │ 等级：L1主角 │ 状态：活跃          │       │
│  │  [✏️ 编辑一句话人设]                               │       │
│  └──────────────────────────────────────────────────────┘       │
│                                                               │
│  ┌─ 角色设定（完整）──────────────────────────────┐        │
│  │  性格：压抑暴躁但努力控制 · 见穷人有愧          │        │
│  │  能力：退役佣兵，擅长近身格斗                    │        │
│  │  ── 以上设定可以随时修改 ──                      │        │
│  │  [✏️ 编辑]                                       │        │
│  └──────────────────────────────────────────────────────┘       │
│                                                               │
│  ┌─ 记忆库 ────────────────────────────────────────┐        │
│  │  当前记忆：12条                                    │        │
│  │  [🧠 记忆图谱] [✏️ 编辑] [+ 添加]                   │        │
│  └──────────────────────────────────────────────────────┘       │
│                                                               │
│  ┌─ 关系网 ────────────────────────────────────────┐        │
│  │  🎭 苏岑 — 信任:35/100 · 陌生                   │        │
│  └──────────────────────────────────────────────────────┘       │
└──────────────────────────────────────────────────────────────┘
```

---

### 3.2 M9：后台管理

#### 3.2.1 模型配置

```
┌──────────────────────────────────────────────┐
│  ⚙️ 模型配置                                 │
│                                                │
│  各模块使用的AI模型                            │
│                                                │
│  拆解Agent:  [deepseek-v3-2-251201]            │
│  角色Agent:  [doubao-seed-2-0-lite-260215]    │
│  导演Agent:  [doubao-seed-2-0-pro-260215]     │
│  编剧Agent:  [deepseek-v3-2-251201]            │
│  写手Agent:  [kimi-k2-5-260127]                │
│  记忆系统:   [doubao-seed-2-0-mini-260215]    │
│                                                │
│  [💾 保存] [🔄 恢复默认]                       │
└──────────────────────────────────────────────┘
```

#### 3.2.2 成本概览

```
┌──────────────────────────────────────────────┐
│  💰 成本概览 · 本月                           │
│                                                │
│  模块          调用次数    ￥/次     ￥        │
│  ───────────────────────────────────────       │
│  拆解Agent:     23        ¥0.01    ¥0.23     │
│  角色Agent:     458       ¥0.005   ¥2.29     │
│  导演Agent:     37        ¥0.03    ¥1.11     │
│  编剧Agent:     12        ¥0.01    ¥0.12     │
│  写手Agent:     5         ¥0.12    ¥0.60     │
│  记忆系统:      458       ¥0.003   ¥1.37     │
│  ───────────────────────────────────────       │
│  总计:                             ¥5.72     │
│                                                │
│  预估本月：¥25-30                              │
└──────────────────────────────────────────────┘
```

---

## 四、Phase 4：高级叙事能力

### 4.1 F1：L3→L2 角色升级

#### 4.1.1 触发条件

- 编剧会建议"这个NPC值得升级为重要角色"
- 用户主动在角色面板点击升级
- 同一L3角色累计出场 >= X次后，系统主动提示

#### 4.1.2 升级流程

```
① 检测触发（AI建议 或 用户主动）
      │
      ▼
② 升级确认
   "要黑潮在检查站遇到的守卫升级为L2配角吗？
    升级后他将有独立记忆和性格，不再由导演代生成。"
      │
      ▼
③ 确认后 → 系统操作：
   ├─ characters 表：level L3 → L2
   ├─ 生成初始人设（AI根据已有表现生成建议，用户可修改）
   ├─ 初始化记忆（从导演记录中提取相关部分）
   └─ 初始化关系（与其他角色的现有关系）
      │
      ▼
④ 后续表演中：L3龙套 → L2配角，独立发言
```

---

### 4.2 F2：角色休眠/唤醒

#### 4.2.1 休眠

```
在角色面板点击 [💤 休眠]
├─ 操作：characters 表 status = 'dormant'
├─ 效果：
│  ├─ 后续表演不再自动出场
│  ├─ 记忆保留不删除
│  └─ 关系数据冻结
└─ 记录：休眠场景 + 时间
```

#### 4.2.2 唤醒

```
在角色列表的"休眠角色"区点击 👋激活
├─ 操作：characters 表 status = 'active'
├─ 效果：
│  ├─ 下一场可用
│  └─ 记忆恢复到休眠前的状态
└─ 特殊：唤醒时加入"被叫回来"的记忆
```

---

### 4.3 F3：退场震荡评估

#### 4.3.1 评估内容

```
退场震荡评估：
├─ 🎭 直接关系链
│   ├─ 苏岑：信任度35 → 对黑潮离开的反应？
│   └─ 未来角色：未登场，无影响
│
├─ 📊 叙事影响
│   ├─ 当前主线（黑潮找安全住所）→ 中断，需要新主角跟进？
│   ├─ 待回收伏笔（1条涉及黑潮）→ 需处理
│   └─ 当前张力 → 失去主角，张力可能断裂
│
├─ ⚠️ 潜在问题
│   └─ 主角下线后，谁接替L1核心位置？
│       → 建议：苏岑升级为L1主角接替视角
│
└─ 💡 操作建议
    ├─ A. 黑潮彻底下线 → 苏岑升L1
    ├─ B. 黑潮变远程角色 → 偶尔书信/回忆出现
    └─ C. 暂不下线 → 延长过渡
```

---

## 五、Phase 5：完善与运营

### 5.1 E1：记忆快照管理

#### 5.1.1 快照触发

| 触发时机 | 方式 |
|---------|------|
| 每幕结束 | 自动 |
| 用户手动 | 手动 |
| 重大设定修改时 | 自动 |

#### 5.1.2 管理界面

```
┌──────────────────────────────────────────────┐
│  📸 记忆快照 · 黑潮                          │
│                                                │
│  💾 快照列表                                   │
│  ├─ S3-第2幕结束 · 2小时前                    │
│  ├─ S2-第1幕结束 · 8小时前                    │
│  └─ S1-项目创建 · 1天前                       │
│                                                │
│  [回滚到S3] [对比S2→S3] [导出]                │
└──────────────────────────────────────────────┘
```

---

### 5.2 E2：导出功能

| 格式 | 说明 |
|------|------|
| PDF | 排版精美，带封面 |
| EPUB | 电子书格式，可导入阅读器 |
| TXT | 纯文本，去格式化 |
| Markdown | 带格式，可导入其他写作工具 |

---

## 六、变更记录

| 版本 | 日期 | 变更内容 | 作者 |
|------|------|---------|------|
| v1.0 | 2025-05-15 | 初始版本，整合原始设计文档 | — |
