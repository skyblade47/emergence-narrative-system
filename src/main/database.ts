import initSqlJs from 'sql.js'
import { app } from 'electron'
import { join } from 'path'
import log from 'electron-log'
import fs from 'fs'

let db: ReturnType<typeof initSqlJs>['Database'] | null = null
let SQL: ReturnType<typeof initSqlJs> | null = null

export function getDatabase(): ReturnType<typeof initSqlJs>['Database'] {
  if (!db) {
    throw new Error('数据库未初始化')
  }
  return db
}

export async function initDatabase(): Promise<void> {
  try {
    const appPath = app.getAppPath()
    let nodeModulesPath = join(appPath, 'node_modules', 'sql.js', 'dist')
    
    if (!fs.existsSync(join(nodeModulesPath, 'sql-wasm.wasm'))) {
      nodeModulesPath = join(process.cwd(), 'node_modules', 'sql.js', 'dist')
    }
    
    log.info(`SQL.js 路径: ${nodeModulesPath}`)
    
    SQL = await initSqlJs({
      locateFile: (file) => `file://${join(nodeModulesPath, file)}`
    })
  } catch (error) {
    log.error('初始化 SQL.js 失败:', error)
    throw error
  }

  const projectPath = app.getAppPath()
  const dataDir = join(projectPath, 'data')
  
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
    log.info(`创建数据目录: ${dataDir}`)
  }
  
  const dbPath = join(dataDir, 'emergence-narrative.db')
  
  log.info(`数据库路径: ${dbPath}`)

  let fileBuffer: Uint8Array | undefined
  
  if (fs.existsSync(dbPath)) {
    fileBuffer = fs.readFileSync(dbPath)
  }

  db = new SQL.Database(fileBuffer)
  
  createTables()
  seedDefaultSettings()
  
  saveDatabase(dbPath)
}

function createTables(): void {
  if (!db) return

  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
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

    CREATE TABLE IF NOT EXISTS volumes (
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

    CREATE TABLE IF NOT EXISTS story_beats (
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

    CREATE TABLE IF NOT EXISTS characters (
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

    CREATE TABLE IF NOT EXISTS character_memories (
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

    CREATE TABLE IF NOT EXISTS character_relationships (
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

    CREATE TABLE IF NOT EXISTS interactions (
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

    CREATE TABLE IF NOT EXISTS narratives (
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

    CREATE TABLE IF NOT EXISTS foreshadowing (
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

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_log (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      details TEXT,
      status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
      error_message TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `)

  log.info('数据库表已创建')
}

function seedDefaultSettings(): void {
  if (!db) return

  const existingSettings = db.exec('SELECT COUNT(*) as count FROM settings')
  const count = existingSettings.length > 0 ? existingSettings[0].values[0][0] : 0
  
  if (count === 0) {
    db.run(`
      INSERT INTO settings (key, value) VALUES
        ('ai_providers', '{"ollama":{"enabled":true,"base_url":"http://localhost:11434","default_model":"llama3.2:3b"},"api":{}}'),
        ('module_models', '{"deconstruct":{"provider":"ollama","model":"qwen2.5:7b","temperature":0.7},"character":{"provider":"ollama","model":"llama3.2:3b","temperature":0.8},"director":{"provider":"ollama","model":"qwen2.5:7b","temperature":0.3},"screenwriter":{"provider":"ollama","model":"qwen2.5:7b","temperature":0.6,"team_enabled":false,"team":[]},"writer":{"provider":"ollama","model":"qwen2.5:7b","temperature":0.7,"team_enabled":false,"team":[]},"memory":{"provider":"ollama","model":"llama3.2:3b","temperature":0.3}}'),
        ('studio_config', '{"max_rounds":15,"interval_seconds":3}'),
        ('sync_config', '{"enabled":true,"interval_minutes":5,"onedrive_path":""}');
    `)
    log.info('默认设置已写入')
  }
}

function saveDatabase(dbPath: string): void {
  if (!db) return
  
  try {
    const data = db.export()
    fs.writeFileSync(dbPath, Buffer.from(data))
    log.info('数据库已保存')
  } catch (error) {
    log.error('保存数据库失败:', error)
  }
}

export function closeDatabase(): void {
  if (db) {
    const userDataPath = app.getPath('userData')
    const dbPath = join(userDataPath, 'emergence-narrative.db')
    saveDatabase(dbPath)
    db.close()
    db = null
    log.info('数据库已关闭')
  }
}
