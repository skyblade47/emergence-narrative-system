# 涌现叙事系统 — 数据库设计

> 版本：v1.0
> 日期：2025-05-15
> 状态：草稿

---

## 一、设计概述

### 1.1 数据库选型

| 选项 | 选择 | 说明 |
|------|------|------|
| **数据库** | SQLite (better-sqlite3) | 轻量、无服务器、文件级存储，适合桌面应用 |
| **ORM** | Drizzle ORM | 类型安全、轻量、支持 SQLite |
| **迁移** | Drizzle Kit | 自动生成迁移脚本 |

### 1.2 设计原则

1. **本地优先**：所有数据存储在本地 SQLite 文件
2. **项目隔离**：通过 `project_id` 字段实现多项目数据隔离
3. **可导出**：支持导出为 JSON 文件，便于 OneDrive 同步
4. **可回溯**：保留历史版本，支持回滚

### 1.3 文件结构

```
项目数据目录/
└── data/
    ├── projects.db              # SQLite 数据库文件
    ├── projects.db-shm           # 共享内存文件
    ├── projects.db-wal           # 预写日志
    └── exports/                 # 导出目录
        └── backup/              # 自动备份
```

---

## 二、表结构设计

### 2.1 表总览

| 表名 | 说明 | 核心字段 |
|------|------|---------|
| `projects` | 项目表 | id, name, tone, world_settings |
| `volumes` | 卷表 | id, project_id, name, volume_index |
| `story_beats` | 幕/戏梗表 | id, project_id, type, content, status |
| `characters` | 角色表 | id, project_id, name, level, personality |
| `character_memories` | 角色记忆表 | id, character_id, content, type |
| `character_relationships` | 角色关系表 | id, from_char, to_char, attitude |
| `interactions` | 交互记录表 | id, beat_id, round, character_id, content |
| `narratives` | 叙事输出表 | id, beat_id, content, status |
| `foreshadowing` | 伏笔表 | id, project_id, content, status |
| `settings` | 系统设置表 | key, value |
| `sync_log` | 同步日志表 | id, timestamp, action, status |

### 2.2 核心表详细设计

---

#### 2.2.1 projects（项目表）

```sql
CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tone TEXT,
    perspective TEXT DEFAULT 'third_limited',
    world_settings TEXT,
    style_config TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    last_synced_at TEXT
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| name | TEXT | 项目名称 |
| tone | TEXT | 基调，如"暗黑都市+悬疑" |
| perspective | TEXT | 叙事视角，默认为第三人称限知 |
| world_settings | TEXT | 世界观设定，JSON 格式 |
| style_config | TEXT | 文风配置，JSON 格式 |
| created_at | TEXT | 创建时间 |
| updated_at | TEXT | 更新时间 |
| last_synced_at | TEXT | 最后同步时间 |

---

#### 2.2.2 characters（角色表）

```sql
CREATE TABLE characters (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    level TEXT NOT NULL CHECK (level IN ('L1', 'L2', 'L3', 'D')),
    one_line_profile TEXT,
    full_profile TEXT,
    personality_dims TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'dormant', 'dead')),
    energy INTEGER DEFAULT 100,
    emotion TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| project_id | TEXT | 所属项目 ID |
| name | TEXT | 角色名称 |
| level | TEXT | 等级：L1/L2/L3/D（主角/配角/龙套/休眠） |
| one_line_profile | TEXT | 一句话人设 |
| full_profile | TEXT | 完整角色设定，JSON 格式 |
| personality_dims | TEXT | 人格维度，JSON 格式 |
| status | TEXT | 状态：active/dormant/dead |
| energy | INTEGER | 能量值 0-100 |
| emotion | TEXT | 当前情绪 |
| created_at | TEXT | 创建时间 |
| updated_at | TEXT | 更新时间 |

**人格维度（personality_dims）JSON 结构**：

```json
{
  "dim_decision": 35,
  "dim_social": 40,
  "dim_openness": 25,
  "dim_stress": 60,
  "dim_control": 55
}
```

| 维度 | 说明 | 范围 |
|------|------|------|
| dim_decision | 决策风格 | 0=理性，100=感性 |
| dim_social | 社交能量 | 0=独处充电，100=社交充电 |
| dim_openness | 开放性 | 0=保守，100=好奇 |
| dim_stress | 压力反应 | 0=压抑，100=爆发 |
| dim_control | 控制欲 | 0=顺应，100=掌控 |

---

#### 2.2.3 character_memories（角色记忆表）

```sql
CREATE TABLE character_memories (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('working', 'pending', 'archived')),
    source_beat_id TEXT,
    source_round INTEGER,
    tags TEXT,
    clarity TEXT CHECK (clarity IN ('vivid', 'faded', 'suppressed')),
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| character_id | TEXT | 所属角色 ID |
| project_id | TEXT | 所属项目 ID |
| content | TEXT | 记忆内容 |
| type | TEXT | 类型：working（工作）/pending（待回收）/archived（归档） |
| source_beat_id | TEXT | 来源戏梗 ID |
| source_round | INTEGER | 来源轮次 |
| tags | TEXT | 标签，JSON 数组 |
| clarity | TEXT | 清晰度：vivid/faded/suppressed |
| created_at | TEXT | 创建时间 |

---

#### 2.2.4 character_relationships（角色关系表）

```sql
CREATE TABLE character_relationships (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    from_character_id TEXT NOT NULL,
    to_character_id TEXT NOT NULL,
    attitude TEXT,
    weight REAL DEFAULT 0.5,
    status TEXT DEFAULT 'active',
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (from_character_id) REFERENCES characters(id) ON DELETE CASCADE,
    FOREIGN KEY (to_character_id) REFERENCES characters(id) ON DELETE CASCADE
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| project_id | TEXT | 所属项目 ID |
| from_character_id | TEXT | 角色 A |
| to_character_id | TEXT | 角色 B |
| attitude | TEXT | 态度描述 |
| weight | REAL | 关系权重 0-1 |
| status | TEXT | 状态：active/severed/dormant |
| updated_at | TEXT | 更新时间 |

---

#### 2.2.5 story_beats（戏梗/幕表）

```sql
CREATE TABLE story_beats (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    volume_id TEXT,
    name TEXT,
    content TEXT,
    type TEXT DEFAULT 'act' CHECK (type IN ('volume', 'act', 'scene')),
    beat_index INTEGER,
    entry_conditions TEXT,
    exit_conditions TEXT,
    status TEXT DEFAULT 'planning' CHECK (status IN ('planning', 'scripted', 'ready', 'shooting', 'wrapped', 'revision')),
    max_rounds INTEGER DEFAULT 15,
    involved_characters TEXT,
    raw_fragments TEXT,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    started_at TEXT,
    completed_at TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (volume_id) REFERENCES volumes(id) ON DELETE SET NULL
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| project_id | TEXT | 所属项目 ID |
| volume_id | TEXT | 所属卷 ID |
| name | TEXT | 名称（如"第一幕：检查站初遇"） |
| content | TEXT | 内容描述 |
| type | TEXT | 类型：volume/act/scene |
| beat_index | INTEGER | 序号 |
| entry_conditions | TEXT | 入口条件，JSON 数组 |
| exit_conditions | TEXT | 出口条件，JSON 数组 |
| status | TEXT | 状态 |
| max_rounds | INTEGER | 最大轮次上限 |
| involved_characters | TEXT | 出场角色，JSON 数组 |
| raw_fragments | TEXT | 待用素材，JSON 数组 |
| notes | TEXT | 备注 |
| created_at | TEXT | 创建时间 |
| updated_at | TEXT | 更新时间 |
| started_at | TEXT | 开始时间 |
| completed_at | TEXT | 完成时间 |

**状态流转**：

```
planning ──编剧会──▶ scripted ──通过──▶ ready ──开拍──▶ shooting
  ↑                      │                           │
  │                      │◀──重拍──◀──revision◀──────┘
  │                      │
  └──制片人填写戏梗◀─────┘
```

---

#### 2.2.6 interactions（交互记录表）

```sql
CREATE TABLE interactions (
    id TEXT PRIMARY KEY,
    beat_id TEXT NOT NULL,
    round INTEGER NOT NULL,
    character_id TEXT,
    lens_type TEXT,
    lens_focus TEXT,
    content TEXT NOT NULL,
    intent TEXT,
    emotion TEXT,
    memory_update TEXT,
    director_assessment TEXT,
    deviation_level TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (beat_id) REFERENCES story_beats(id) ON DELETE CASCADE,
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| beat_id | TEXT | 所属戏梗 ID |
| round | INTEGER | 轮次编号 |
| character_id | TEXT | 发言角色 ID |
| lens_type | TEXT | 镜头类型 |
| lens_focus | TEXT | 镜头焦点 |
| content | TEXT | 发言内容 |
| intent | TEXT | 行动意图 |
| emotion | TEXT | 情绪标注 |
| memory_update | TEXT | 记忆更新说明 |
| director_assessment | TEXT | 导演评估，JSON 格式 |
| deviation_level | TEXT | 偏航级别：none/light/moderate/severe |
| created_at | TEXT | 创建时间 |

---

#### 2.2.7 narratives（叙事输出表）

```sql
CREATE TABLE narratives (
    id TEXT PRIMARY KEY,
    beat_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    content TEXT NOT NULL,
    title TEXT,
    word_count INTEGER,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'reviewing', 'confirmed', 'archived')),
    writing_notes TEXT,
    version INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (beat_id) REFERENCES story_beats(id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| beat_id | TEXT | 来源戏梗 ID |
| project_id | TEXT | 所属项目 ID |
| content | TEXT | 完整文学文本 |
| title | TEXT | 章节标题 |
| word_count | INTEGER | 字数统计 |
| status | TEXT | 状态：draft/reviewing/confirmed/archived |
| writing_notes | TEXT | 写手标注 |
| version | INTEGER | 版本号 |
| created_at | TEXT | 创建时间 |
| updated_at | TEXT | 更新时间 |

---

#### 2.2.8 foreshadowing（伏笔表）

```sql
CREATE TABLE foreshadowing (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    planted_beat_id TEXT,
    planted_round INTEGER,
    planted_on_character_id TEXT,
    content TEXT NOT NULL,
    target_beat_id TEXT,
    tag TEXT,
    status TEXT DEFAULT 'planted' CHECK (status IN ('planted', 'active', 'resolved', 'discarded')),
    resolved_at TEXT,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (planted_beat_id) REFERENCES story_beats(id) ON DELETE SET NULL,
    FOREIGN KEY (planted_on_character_id) REFERENCES characters(id) ON DELETE SET NULL
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| project_id | TEXT | 所属项目 ID |
| planted_beat_id | TEXT | 埋设戏梗 ID |
| planted_round | INTEGER | 埋设轮次 |
| planted_on_character_id | TEXT | 埋设角色 ID |
| content | TEXT | 伏笔内容 |
| target_beat_id | TEXT | 计划回收戏梗 ID |
| tag | TEXT | 标签 |
| status | TEXT | 状态：planted/active/resolved/discarded |
| resolved_at | TEXT | 回收时间 |
| notes | TEXT | 备注 |
| created_at | TEXT | 创建时间 |

---

#### 2.2.9 settings（系统设置表）

```sql
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT DEFAULT (datetime('now'))
);

-- 初始数据
INSERT INTO settings (key, value) VALUES
    ('ai_providers', '{"ollama":{"enabled":true,"base_url":"http://localhost:11434"},"api":{}}'),
    ('model_config', '{"deconstruct":"deepseek-v3","character":"doubao-seed-lite","director":"doubao-seed-pro","screenwriter":"deepseek-v3","writer":"kimi-k2"}'),
    ('studio_config', '{"max_rounds":15,"interval_seconds":3}'),
    ('sync_config', '{"enabled":true,"interval_minutes":5,"onedrive_path":""}');
```

| 字段 | 类型 | 说明 |
|------|------|------|
| key | TEXT | 配置键，主键 |
| value | TEXT | 配置值，JSON 格式 |
| updated_at | TEXT | 更新时间 |

---

#### 2.2.10 sync_log（同步日志表）

```sql
CREATE TABLE sync_log (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    details TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
    error_message TEXT,
    created_at TEXT DEFAULT (datetime('now'))
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| action | TEXT | 操作类型：backup/export/import/sync |
| details | TEXT | 操作详情 |
| status | TEXT | 状态：pending/success/failed |
| error_message | TEXT | 错误信息 |
| created_at | TEXT | 创建时间 |

---

#### 2.2.11 volumes（卷表）

```sql
CREATE TABLE volumes (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    volume_index INTEGER NOT NULL,
    description TEXT,
    outline TEXT,
    status TEXT DEFAULT 'planning',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | UUID，主键 |
| project_id | TEXT | 所属项目 ID |
| name | TEXT | 卷名 |
| volume_index | INTEGER | 卷序号 |
| description | TEXT | 描述 |
| outline | TEXT | 大纲 |
| status | TEXT | 状态：planning/active/completed |
| created_at | TEXT | 创建时间 |
| updated_at | TEXT | 更新时间 |

---

## 三、索引设计

```sql
-- 提升查询性能
CREATE INDEX idx_characters_project ON characters(project_id);
CREATE INDEX idx_characters_level ON characters(level);
CREATE INDEX idx_memories_character ON character_memories(character_id);
CREATE INDEX idx_memories_type ON character_memories(type);
CREATE INDEX idx_interactions_beat ON interactions(beat_id);
CREATE INDEX idx_interactions_round ON interactions(beat_id, round);
CREATE INDEX idx_narratives_project ON narratives(project_id);
CREATE INDEX idx_narratives_status ON narratives(status);
CREATE INDEX idx_foreshadowing_project ON foreshadowing(project_id);
CREATE INDEX idx_foreshadowing_status ON foreshadowing(status);
CREATE INDEX idx_story_beats_project ON story_beats(project_id);
CREATE INDEX idx_story_beats_volume ON story_beats(volume_id);
CREATE INDEX idx_story_beats_status ON story_beats(status);
```

---

## 四、数据导出格式

### 4.1 项目导出 JSON 结构

```json
{
  "version": "1.0",
  "exported_at": "2025-05-15T10:30:00Z",
  "project": {
    "id": "uuid",
    "name": "项目名称",
    "tone": "暗黑都市+悬疑",
    "world_settings": {},
    "style_config": {}
  },
  "volumes": [...],
  "story_beats": [...],
  "characters": [...],
  "character_memories": [...],
  "character_relationships": [...],
  "interactions": [...],
  "narratives": [...],
  "foreshadowing": [...]
}
```

### 4.2 导出文件命名

```
{项目名}_{导出日期}_{哈希值}.json
例如：暗雨之城_20250515_a7f3b2.json
```

---

## 五、迁移策略

### 5.1 迁移工具

使用 Drizzle Kit 进行数据库迁移：

```bash
# 生成迁移
npx drizzle-kit generate

# 应用迁移
npx drizzle-kit push

# 检查状态
npx drizzle-kit status
```

### 5.2 版本兼容性

| 应用版本 | 数据库版本 | 迁移策略 |
|---------|-----------|---------|
| v1.0 | v1 | 初始版本 |
| v1.1 | v1→v2 | 添加新字段，保持兼容 |
| v2.0 | v2 | 可能需要数据迁移 |

---

## 六、备份策略

### 6.1 自动备份

| 场景 | 策略 |
|------|------|
| 每次同步前 | 自动备份到 `exports/backup/` |
| 每次重大操作前 | 自动备份 |
| 版本升级时 | 备份旧版本数据 |

### 6.2 备份文件

```
exports/
└── backup/
    └── {项目名}/
        └── {时间戳}/
            ├── database.json
            └── metadata.json
```

---

## 七、变更记录

| 版本 | 日期 | 变更内容 | 作者 |
|------|------|---------|------|
| v1.0 | 2025-05-15 | 初始版本，基于原始设计文档整理 | — |
