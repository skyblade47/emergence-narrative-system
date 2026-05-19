# 涌现叙事系统 — OneDrive 同步方案

> 版本：v1.0
> 日期：2025-05-15
> 状态：草稿

---

## 一、设计概述

### 1.1 设计目标

1. **数据完全本地**：所有数据存储在本地 SQLite 文件
2. **跨设备同步**：通过 OneDrive 文件夹实现多设备同步
3. **增量同步**：只同步变更部分，避免大文件冲突
4. **冲突处理**：合理的冲突检测和解决策略
5. **离线优先**：网络不可用时仍能正常工作

### 1.2 同步策略

| 策略 | 选择 | 说明 |
|------|------|------|
| **同步方式** | 文件同步 | 使用 OneDrive 文件夹作为同步介质 |
| **数据格式** | SQLite → JSON | SQLite 导出为 JSON 文件同步 |
| **同步粒度** | 项目级 | 每个项目独立同步目录 |
| **冲突处理** | 本地优先 + 手动合并 | 保留双方版本，让用户决定 |

---

## 二、同步架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                         本地数据层                                   │
│                                                                   │
│  ┌─────────────────┐     ┌─────────────────┐                       │
│  │   SQLite DB    │ ──▶ │   JSON Export  │                       │
│  │  (主数据源)     │     │  (同步载体)     │                       │
│  └────────┬────────┘     └────────┬────────┘                       │
│           │                         │                               │
│           ▼                         ▼                               │
│  ┌─────────────────────────────────────────────────┐              │
│  │                  Sync Manager                     │              │
│  │  ┌───────────┐ ┌───────────┐ ┌───────────┐    │              │
│  │  │ Watcher   │ │ Exporter  │ │ Importer  │    │              │
│  │  │ (监控变更) │ │ (导出JSON) │ │ (导入JSON) │    │              │
│  │  └───────────┘ └───────────┘ └───────────┘    │              │
│  └──────────────────────────┬──────────────────────┘              │
│                             │                                      │
└─────────────────────────────┼──────────────────────────────────────┘
                              │
                              ▼
┌───────────────────────────────────────────────────────────────────┐
│                       OneDrive 文件夹                               │
│                                                                   │
│  OneDrive/                                                         │
│  └── 涌现叙事系统/                                                  │
│      └── {项目名称}/                                              │
│          ├── data.json            # 项目数据                         │
│          ├── metadata.json        # 同步元数据                       │
│          └── backups/             # 备份目录                         │
│              └── {时间戳}/                                          │
│                  └── data.json    # 备份数据                         │
└───────────────────────────────────────────────────────────────────┘
```

### 2.2 同步流程

```
本地变更 ──检测──▶ 导出 JSON ──▶ 写入 OneDrive ──▶ 同步完成
                │
                ▼
         如果 OneDrive 不可用 ──▶ 写入本地队列 ──▶ 稍后重试

远程变更 ──检测──▶ 下载 JSON ──▶ 检测冲突 ──▶ 无冲突则导入
                │                     │
                │                     ▼
                │              有冲突 ──▶ 保留双方版本
                │                           │
                ▼                           ▼
         导入完成 ───────────────────▶ 通知用户
```

---

## 三、目录结构

### 3.1 OneDrive 目录结构

```
OneDrive/
└── 涌现叙事系统/                    # 应用根目录
    ├── config.json                   # 全局配置
    │
    └── projects/                     # 项目目录
        └── {项目名称}_{项目ID}/
            │
            ├── data.json             # 项目主数据
            ├── data.schema.json       # 数据结构版本
            ├── metadata.json          # 同步元数据
            │
            ├── narratives/            # 叙事输出
            │   └── {章节标题}.md
            │
            └── backups/               # 备份目录
                └── {YYYYMMDD_HHmmss}/
                    ├── data.json      # 备份数据
                    └── metadata.json  # 备份元数据
```

### 3.2 metadata.json 结构

```json
{
  "projectId": "uuid",
  "projectName": "暗雨之城",
  "version": "1.0",
  "dataVersion": 1,
  "lastModified": "2025-05-15T10:30:00Z",
  "lastSynced": "2025-05-15T10:30:00Z",
  "deviceId": "device-uuid",
  "deviceName": "我的电脑",
  "checksum": "sha256-hash",
  "size": 1024000
}
```

---

## 四、数据导出

### 4.1 导出格式

```json
{
  "version": "1.0",
  "schemaVersion": 1,
  "exportedAt": "2025-05-15T10:30:00Z",
  "project": {
    "id": "uuid",
    "name": "暗雨之城",
    "tone": "暗黑都市+悬疑",
    "perspective": "third_limited",
    "worldSettings": {},
    "styleConfig": {},
    "createdAt": "2025-05-10T08:00:00Z",
    "updatedAt": "2025-05-15T10:30:00Z"
  },
  "volumes": [...],
  "storyBeats": [...],
  "characters": [...],
  "characterMemories": [...],
  "characterRelationships": [...],
  "interactions": [...],
  "narratives": [...],
  "foreshadowing": [...]
}
```

### 4.2 导出策略

| 场景 | 策略 | 说明 |
|------|------|------|
| **首次同步** | 全量导出 | 导出完整数据 |
| **常规同步** | 增量导出 | 只导出变更部分 |
| **大版本升级** | 全量导出 | 确保数据完整性 |
| **冲突解决** | 选择性导入 | 用户选择要保留的数据 |

### 4.3 增量导出

```typescript
// src/renderer/services/sync/exporter.ts

export interface ExportResult {
  success: boolean;
  filePath: string;
  checksum: string;
  size: number;
  exportedRecords: number;
}

export class DataExporter {
  constructor(private db: Database) {}

  async exportIncremental(projectId: string, since: Date): Promise<ExportResult> {
    const project = await this.db.projects.find(projectId);
    
    // 获取变更记录
    const changes = await this.getChangesSince(projectId, since);
    
    // 构建导出数据
    const exportData = {
      version: '1.0',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      exportType: 'incremental',
      baseVersion: await this.getLastExportVersion(projectId),
      changes: changes,
    };

    // 写入文件
    const filePath = await this.writeExportFile(projectId, exportData);
    
    return {
      success: true,
      filePath,
      checksum: await this.calculateChecksum(filePath),
      size: await this.getFileSize(filePath),
      exportedRecords: this.countRecords(changes),
    };
  }

  async exportFull(projectId: string): Promise<ExportResult> {
    // 全量导出逻辑
    // ...
  }
}
```

---

## 五、数据导入

### 5.1 导入流程

```typescript
// src/renderer/services/sync/importer.ts

export interface ImportResult {
  success: boolean;
  conflicts: Conflict[];
  importedRecords: number;
  skippedRecords: number;
}

export class DataImporter {
  constructor(
    private db: Database,
    private conflictResolver: ConflictResolver
  ) {}

  async import(filePath: string): Promise<ImportResult> {
    // 1. 读取远程数据
    const remoteData = await this.readExportFile(filePath);
    
    // 2. 获取本地数据
    const localData = await this.getLocalData(remoteData.project.id);
    
    // 3. 检测冲突
    const conflicts = await this.detectConflicts(localData, remoteData);
    
    // 4. 处理冲突
    if (conflicts.length > 0) {
      // 如果有冲突，暂停自动导入
      return {
        success: false,
        conflicts,
        importedRecords: 0,
        skippedRecords: 0,
      };
    }

    // 5. 执行导入
    return await this.executeImport(remoteData);
  }

  async detectConflicts(
    local: ExportData, 
    remote: ExportData
  ): Promise<Conflict[]> {
    const conflicts: Conflict[] = [];
    
    // 比较时间戳
    if (local.project.updatedAt > remote.project.updatedAt) {
      conflicts.push({
        type: 'project_modified',
        localTimestamp: local.project.updatedAt,
        remoteTimestamp: remote.project.updatedAt,
        resolution: 'manual',
      });
    }

    // 检查其他冲突...
    
    return conflicts;
  }
}
```

### 5.2 冲突类型

| 类型 | 说明 | 默认处理 |
|------|------|---------|
| **project_modified** | 项目被双方修改 | 保留最新，提示用户 |
| **character_conflict** | 角色数据冲突 | 保留最新 |
| **narrative_conflict** | 叙事内容冲突 | 保留最新，保留旧版本 |
| **delete_conflict** | 一方删除，一方修改 | 提示用户决定 |

### 5.3 冲突解决 UI

```
┌──────────────────────────────────────────────────────────────┐
│  ⚠️ 同步冲突检测                                             │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  检测到 2 个冲突，需要手动处理：                               │
│                                                               │
│  ┌─ 冲突 1：角色「黑潮」被双方修改 ──────────────────────┐  │
│  │                                                       │  │
│  │  您的版本（本地）        其他设备版本（远程）          │  │
│  │  ──────────────────      ──────────────────          │  │
│  │  能量：72                能量：70                     │  │
│  │  情绪：警觉              情绪：平静                   │  │
│  │  修改于：10:25           修改于：10:28               │  │
│  │                                                       │  │
│  │  解决方案：                                        │  │
│  │  ○ 保留本地版本                                    │  │
│  │  ○ 保留远程版本                                    │  │
│  │  ○ 手动合并                                       │  │
│  │                                                       │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                               │
│  [应用解决方案并继续] [稍后处理]                               │
└──────────────────────────────────────────────────────────────┘
```

---

## 六、变更检测

### 6.1 变更监控

```typescript
// src/renderer/services/sync/watcher.ts

export class ChangeWatcher {
  private db: Database;
  private lastSyncTime: Date;
  private pendingChanges: Change[] = [];

  constructor(db: Database) {
    this.db = db;
    this.lastSyncTime = this.loadLastSyncTime();
  }

  async checkChanges(): Promise<Change[]> {
    const changes: Change[] = [];

    // 检查项目变更
    const projectChanges = await this.db.projects
      .filter(p => p.updatedAt > this.lastSyncTime);
    changes.push(...projectChanges.map(p => ({
      type: 'project' as const,
      id: p.id,
      operation: 'update' as const,
      timestamp: p.updatedAt,
    })));

    // 检查角色变更
    const charChanges = await this.db.characters
      .filter(c => c.updatedAt > this.lastSyncTime);
    changes.push(...charChanges.map(c => ({
      type: 'character' as const,
      id: c.id,
      operation: 'update' as const,
      timestamp: c.updatedAt,
    })));

    // 检查其他表...
    
    this.pendingChanges = changes;
    return changes;
  }

  markSynced(): void {
    this.lastSyncTime = new Date();
    this.saveLastSyncTime(this.lastSyncTime);
    this.pendingChanges = [];
  }
}
```

### 6.2 触发同步

| 触发方式 | 条件 | 优先级 |
|---------|------|--------|
| **手动同步** | 用户点击同步按钮 | 高 |
| **定时同步** | 每 5 分钟（可配置） | 中 |
| **退出同步** | 应用关闭时 | 高 |
| **启动同步** | 应用启动时 | 低 |
| **OneDrive 事件** | 检测到远程文件变更 | 高 |

---

## 七、同步状态管理

### 7.1 状态定义

```typescript
// src/renderer/services/sync/types.ts

export type SyncStatus = 
  | 'idle'           // 空闲
  | 'syncing'        // 同步中
  | 'exporting'      // 导出中
  | 'importing'      // 导入中
  | 'conflict'        // 冲突待处理
  | 'error'          // 错误
  | 'offline';       // 离线

export interface SyncState {
  status: SyncStatus;
  lastSyncTime: Date | null;
  lastSyncResult: 'success' | 'failed' | null;
  pendingChanges: number;
  currentOperation: string;
  error: string | null;
}
```

### 7.2 状态存储

```typescript
// settings 表中存储

{
  "sync_config": {
    "enabled": true,
    "onedrive_path": "D:\\OneDrive\\涌现叙事系统",
    "interval_minutes": 5,
    "auto_sync_on_exit": true,
    "auto_sync_on_start": false,
    "conflict_resolution": "manual",
    "backup_on_sync": true
  }
}
```

---

## 八、备份策略

### 8.1 备份时机

| 时机 | 策略 |
|------|------|
| **每次同步前** | 自动备份到 `backups/` |
| **冲突解决前** | 自动备份冲突版本 |
| **大版本升级前** | 完整备份 |
| **用户手动** | 按需备份 |

### 8.2 备份保留策略

```typescript
// src/renderer/services/sync/backup.ts

export interface BackupConfig {
  maxBackups: number;        // 保留最近 N 个备份
  maxAgeDays: number;        // 保留 N 天内的备份
  maxTotalSize: number;      // 备份目录最大空间（MB）
}

export const defaultBackupConfig: BackupConfig = {
  maxBackups: 10,            // 保留 10 个备份
  maxAgeDays: 30,            // 保留 30 天内的备份
  maxTotalSize: 500,         // 最多 500MB
};

export class BackupManager {
  async createBackup(projectId: string): Promise<string> {
    // 创建带时间戳的备份目录
    const timestamp = formatTimestamp(new Date());
    const backupDir = path.join(
      this.getBackupDir(projectId),
      timestamp
    );

    // 复制当前数据到备份目录
    await this.copyDataToBackup(projectId, backupDir);
    
    // 清理旧备份
    await this.cleanOldBackups(projectId);

    return backupDir;
  }

  async cleanOldBackups(projectId: string): Promise<void> {
    const backups = await this.listBackups(projectId);
    const config = this.getBackupConfig();

    // 按时间排序
    backups.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    // 删除超出数量的
    if (backups.length > config.maxBackups) {
      const toDelete = backups.slice(config.maxBackups);
      await Promise.all(toDelete.map(b => this.deleteBackup(b.path)));
    }

    // 删除超出时间的
    const cutoffTime = Date.now() - config.maxAgeDays * 24 * 60 * 60 * 1000;
    const expired = backups.filter(b => b.timestamp < cutoffTime);
    await Promise.all(expired.map(b => this.deleteBackup(b.path)));
  }
}
```

### 8.3 备份目录结构

```
projects/
└── 暗雨之城_abc123/
    ├── data.json
    ├── metadata.json
    │
    └── backups/
        └── 20250515_103000/     # 时间戳目录
        │   ├── data.json        # 备份数据
        │   └── metadata.json    # 备份元数据
        │
        └── 20250514_083000/
            ├── data.json
            └── metadata.json
```

---

## 九、服务实现

### 9.1 SyncService

```typescript
// src/renderer/services/sync/sync.ts

export interface SyncService {
  getStatus(): SyncState;
  sync(): Promise<SyncResult>;
  exportProject(projectId: string): Promise<void>;
  importProject(filePath: string): Promise<ImportResult>;
  resolveConflict(conflict: Conflict, resolution: ConflictResolution): Promise<void>;
  getBackups(projectId: string): Promise<Backup[]>;
  restoreBackup(projectId: string, backupPath: string): Promise<void>;
}

export class SyncServiceImpl implements SyncService {
  private state: SyncState;
  private watcher: ChangeWatcher;
  private exporter: DataExporter;
  private importer: DataImporter;
  private backupManager: BackupManager;

  constructor(
    private db: Database,
    private oneDrivePath: string
  ) {
    this.state = this.loadState();
    this.watcher = new ChangeWatcher(db);
    this.exporter = new DataExporter(db);
    this.importer = new DataImporter(db);
    this.backupManager = new BackupManager(oneDrivePath);
  }

  async sync(): Promise<SyncResult> {
    this.updateState({ status: 'syncing', currentOperation: '检测变更...' });

    try {
      // 1. 检测变更
      const changes = await this.watcher.checkChanges();
      
      if (changes.length > 0) {
        this.updateState({ currentOperation: '导出变更...' });
        await this.exportChanges(changes);
      }

      // 2. 检测远程变更
      this.updateState({ currentOperation: '检查远程变更...' });
      const remoteChanges = await this.checkRemoteChanges();
      
      if (remoteChanges.length > 0) {
        const conflicts = await this.detectConflicts(remoteChanges);
        
        if (conflicts.length > 0) {
          this.updateState({ status: 'conflict', currentOperation: '' });
          return { success: false, conflicts };
        }

        this.updateState({ currentOperation: '导入远程变更...' });
        await this.importRemoteChanges(remoteChanges);
      }

      // 3. 完成
      this.watcher.markSynced();
      this.updateState({
        status: 'idle',
        lastSyncTime: new Date(),
        lastSyncResult: 'success',
        pendingChanges: 0,
      });

      return { success: true, conflicts: [] };
    } catch (error) {
      this.updateState({
        status: 'error',
        lastSyncResult: 'failed',
        error: error.message,
      });
      return { success: false, error: error.message };
    }
  }

  private async exportChanges(changes: Change[]): Promise<void> {
    for (const change of changes) {
      // 导出变更
      await this.exporter.exportIncremental(
        change.projectId, 
        this.watcher.getLastSyncTime()
      );
    }
  }

  private async checkRemoteChanges(): Promise<RemoteChange[]> {
    // 检查 OneDrive 中的远程变更
    // ...
    return [];
  }

  private async detectConflicts(remote: RemoteChange[]): Promise<Conflict[]> {
    // 检测冲突
    // ...
    return [];
  }
}
```

---

## 十、配置界面

### 10.1 同步设置

```
┌──────────────────────────────────────────────────────────────┐
│  🔄 同步设置                                                │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  OneDrive 路径：                                              │
│  [D:\OneDrive\涌现叙事系统________________________] [浏览]   │
│                                                               │
│  同步选项：                                                   │
│  ☑ 启用自动同步                                              │
│  ☑ 退出时自动同步                                            │
│  ☐ 启动时自动同步                                            │
│  ☐ 同步前自动备份                                            │
│                                                               │
│  同步间隔：                                                   │
│  ○ 每分钟   ○ 每 5 分钟 (●)   ○ 每 15 分钟   ○ 每小时      │
│                                                               │
│  冲突处理：                                                   │
│  ○ 自动保留最新版本   ● 手动处理   ○ 保留本地版本           │
│                                                               │
│  备份保留：                                                   │
│  最多保留 [10] 个备份 | 保留 [30] 天 | 最多使用 [500] MB     │
│                                                               │
│  ──────────────────────────────────────────────────────────── │
│                                                               │
│  💾 保存设置                                                  │
└──────────────────────────────────────────────────────────────┘
```

### 10.2 同步状态面板

```
┌──────────────────────────────────────────────────────────────┐
│  🔄 同步状态                                                 │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  状态：✅ 已同步                                              │
│  上次同步：10:30:00 (2分钟前)                                 │
│                                                               │
│  同步历史：                                                   │
│  ✅ 10:30  成功                                              │
│  ✅ 10:25  成功                                              │
│  ✅ 10:20  成功                                              │
│  ✅ 10:15  成功                                              │
│  ⚠️ 09:45  失败 (网络不可用)                                 │
│                                                               │
│  挂起的变更：0                                               │
│                                                               │
│  [🔄 立即同步] [📋 同步历史] [⚙️ 同步设置]                   │
└──────────────────────────────────────────────────────────────┘
```

---

## 十一、变更记录

| 版本 | 日期 | 变更内容 | 作者 |
|------|------|---------|------|
| v1.0 | 2025-05-15 | 初始版本 | — |
