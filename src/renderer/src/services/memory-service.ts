import { aiManager, type ProviderType } from './manager'
import type { Message } from '@shared/ai-provider'
import type { CharacterMemory } from '@shared/types'

export type MemoryType = 'working' | 'pending' | 'archived'
export type MemoryClarity = 'vivid' | 'faded' | 'suppressed'

export interface MemoryServiceState {
  characterId: string
  workingMemories: CharacterMemory[]
  pendingMemories: CharacterMemory[]
  archivedMemories: CharacterMemory[]
}

export class MemoryService {
  private provider: ProviderType = 'ollama'
  private characterId: string = ''

  async initialize(characterId: string): Promise<void> {
    this.characterId = characterId
  }

  async getMemoriesByType(type: MemoryType): Promise<CharacterMemory[]> {
    const result = await window.api.db.query(
      'SELECT id, content, type, source_beat_id, source_round, tags, clarity, created_at FROM character_memories WHERE character_id = ? AND type = ? ORDER BY created_at DESC',
      [this.characterId, type]
    )
    
    return result as CharacterMemory[]
  }

  async getAllMemories(): Promise<{
    working: CharacterMemory[]
    pending: CharacterMemory[]
    archived: CharacterMemory[]
  }> {
    const [working, pending, archived] = await Promise.all([
      this.getMemoriesByType('working'),
      this.getMemoriesByType('pending'),
      this.getMemoriesByType('archived')
    ])
    
    return { working, pending, archived }
  }

  async addMemory(
    content: string,
    type: MemoryType = 'working',
    sourceBeatId?: string,
    sourceRound?: number,
    tags?: string[],
    clarity: MemoryClarity = 'vivid'
  ): Promise<CharacterMemory> {
    const id = await window.api.utils.uuid()
    const tagsStr = tags ? JSON.stringify(tags) : null
    
    await window.api.db.run(
      'INSERT INTO character_memories (id, character_id, project_id, content, type, source_beat_id, source_round, tags, clarity, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime("now"))',
      [id, this.characterId, 'default', content, type, sourceBeatId, sourceRound, tagsStr, clarity]
    )
    
    return {
      id,
      characterId: this.characterId,
      projectId: 'default',
      content,
      type,
      sourceBeatId,
      sourceRound,
      tags,
      clarity,
      createdAt: new Date().toISOString()
    }
  }

  async updateMemory(
    id: string,
    updates: Partial<{
      content: string
      type: MemoryType
      tags: string[]
      clarity: MemoryClarity
    }>
  ): Promise<void> {
    const setParts: string[] = []
    const params: unknown[] = []
    
    if (updates.content) {
      setParts.push('content = ?')
      params.push(updates.content)
    }
    if (updates.type) {
      setParts.push('type = ?')
      params.push(updates.type)
    }
    if (updates.tags) {
      setParts.push('tags = ?')
      params.push(JSON.stringify(updates.tags))
    }
    if (updates.clarity) {
      setParts.push('clarity = ?')
      params.push(updates.clarity)
    }
    
    if (setParts.length === 0) return
    
    params.push(id)
    
    await window.api.db.run(
      `UPDATE character_memories SET ${setParts.join(', ')} WHERE id = ?`,
      params
    )
  }

  async deleteMemory(id: string): Promise<void> {
    await window.api.db.run('DELETE FROM character_memories WHERE id = ?', [id])
  }

  async promoteMemory(id: string): Promise<void> {
    const memory = await this.getMemory(id)
    if (!memory) return
    
    if (memory.type === 'pending') {
      await this.updateMemory(id, { type: 'working' })
    } else if (memory.type === 'working') {
      await this.updateMemory(id, { type: 'archived', clarity: 'faded' })
    }
  }

  async demoteMemory(id: string): Promise<void> {
    const memory = await this.getMemory(id)
    if (!memory) return
    
    if (memory.type === 'working') {
      await this.updateMemory(id, { type: 'pending' })
    } else if (memory.type === 'archived') {
      await this.updateMemory(id, { type: 'working', clarity: 'vivid' })
    }
  }

  private async getMemory(id: string): Promise<CharacterMemory | null> {
    const result = await window.api.db.get(
      'SELECT id, character_id, project_id, content, type, source_beat_id, source_round, tags, clarity, created_at FROM character_memories WHERE id = ?',
      [id]
    )
    
    if (!result) return null
    
    const record = result as Record<string, unknown>
    return {
      id: record.id as string,
      characterId: record.character_id as string,
      projectId: record.project_id as string,
      content: record.content as string,
      type: record.type as MemoryType,
      sourceBeatId: record.source_beat_id as string | undefined,
      sourceRound: record.source_round as number | undefined,
      tags: record.tags ? JSON.parse(record.tags as string) : undefined,
      clarity: record.clarity as MemoryClarity,
      createdAt: record.created_at as string
    }
  }

  async extractMemoriesFromInteraction(
    interaction: string,
    characterId: string
  ): Promise<{ extracted: string[]; updated: CharacterMemory[] }> {
    const messages: Message[] = [
      {
        role: 'system',
        content: `你是一个记忆提取专家。分析角色的对话，提取可能成为记忆的信息。

输出格式（JSON）：
{
  "memories": [
    {"content": "记忆内容", "tags": ["标签1", "标签2"]}
  ]
}`
      },
      {
        role: 'user',
        content: `分析以下对话，提取角色可能记住的内容：

角色：${characterId}

对话内容：${interaction}`
      }
    ]

    const response = await aiManager.chat(messages, {
      model: 'llama3.2:3b',
      temperature: 0.3
    })

    const result = JSON.parse(response.content)
    const extracted: string[] = []
    const updated: CharacterMemory[] = []

    for (const mem of result.memories || []) {
      extracted.push(mem.content)
      const memory = await this.addMemory(mem.content, 'working', undefined, undefined, mem.tags)
      updated.push(memory)
    }

    return { extracted, updated }
  }

  async injectMemoriesIntoPrompt(
    characterId: string,
    context: string
  ): Promise<string> {
    const workingMemories = await this.getMemoriesByType('working')
    
    if (workingMemories.length === 0) {
      return context
    }

    const memoryContent = workingMemories.slice(0, 5).map(m => m.content).join('\n')

    const messages: Message[] = [
      {
        role: 'system',
        content: `你是一个记忆整合专家。将角色的记忆融入对话上下文。

输出格式：直接输出整合后的上下文。`
      },
      {
        role: 'user',
        content: `角色记忆：
${memoryContent}

当前上下文：${context}

请将记忆自然地融入上下文，输出整合后的结果。`
      }
    ]

    const response = await aiManager.chat(messages, {
      model: 'llama3.2:3b',
      temperature: 0.3
    })

    return response.content.trim()
  }

  setProvider(provider: ProviderType): void {
    this.provider = provider
  }

  getProvider(): ProviderType {
    return this.provider
  }

  setCharacterId(characterId: string): void {
    this.characterId = characterId
  }

  getCharacterId(): string {
    return this.characterId
  }
}

export const memoryService = new MemoryService()
