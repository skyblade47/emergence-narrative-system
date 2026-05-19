import { aiManager, type ProviderType } from './manager'
import type { Message } from '@shared/ai-provider'
import type { Character, Interaction, LensDecision } from '@shared/types'

export interface StudioState {
  projectId: string
  beatId: string
  currentRound: number
  isPlaying: boolean
  interactions: Interaction[]
  characters: Character[]
  lens: LensDecision
  exitConditions: string[]
  exitConditionProgress: number[]
}

export interface CharacterMessage {
  characterId: string
  characterName: string
  content: string
  emotion?: string
  intent?: string
}

export class StudioService {
  private provider: ProviderType = 'ollama'
  private characters: Character[] = []
  private currentRound = 0
  private maxRounds = 15
  private exitConditions: string[] = []
  private exitConditionProgress: number[] = []

  async initialize(projectId: string, beatId?: string): Promise<void> {
    this.characters = await this.loadCharacters(projectId)
    
    if (beatId) {
      const beat = await this.loadBeat(beatId)
      if (beat) {
        this.maxRounds = beat.maxRounds || 15
        this.exitConditions = beat.exitConditions || []
        this.exitConditionProgress = new Array(this.exitConditions.length).fill(0)
      }
    }
  }

  private async loadCharacters(projectId: string): Promise<Character[]> {
    const result = await window.api.db.query(
      'SELECT id, name, level, one_line_profile, personality_dims, status, energy, emotion FROM characters WHERE project_id = ?',
      [projectId]
    )
    return result as Character[]
  }

  private async loadBeat(beatId: string): Promise<{ maxRounds: number; exitConditions: string[] } | null> {
    const result = await window.api.db.get(
      'SELECT max_rounds, exit_conditions FROM story_beats WHERE id = ?',
      [beatId]
    )
    if (!result) return null
    
    return {
      maxRounds: (result as Record<string, unknown>).max_rounds as number,
      exitConditions: JSON.parse(((result as Record<string, unknown>).exit_conditions as string) || '[]')
    }
  }

  async generateCharacterResponse(
    character: Character,
    context: string,
    previousMessages: CharacterMessage[]
  ): Promise<CharacterMessage> {
    const messages: Message[] = [
      {
        role: 'system',
        content: `你是角色「${character.name}」。
        
角色设定：
${character.one_line_profile || '暂无简介'}

性格特征：
${character.personality?.dimSocial ? `社交倾向: ${character.personality.dimSocial}` : ''}
${character.personality?.dimOpenness ? `开放程度: ${character.personality.dimOpenness}` : ''}

当前状态：
能量值: ${character.energy}
情绪: ${character.emotion || '平静'}

请以第一人称视角回应，保持角色一致性。`
      },
      {
        role: 'user',
        content: `场景上下文：${context}

对话历史：
${previousMessages.map(m => `【${m.characterName}】${m.content}`).join('\n')}

请用简短的话语回应。`
      }
    ]

    const response = await aiManager.chat(messages, {
      model: 'llama3.2:3b',
      temperature: 0.8
    })

    return {
      characterId: character.id,
      characterName: character.name,
      content: response.content.trim()
    }
  }

  async executeRound(projectId: string, beatId: string): Promise<Interaction[]> {
    this.currentRound++
    
    const interactions: Interaction[] = []
    
    for (const character of this.characters) {
      if (character.status !== 'active') continue
      
      const previousMessages = interactions.map(i => ({
        characterId: i.characterId!,
        characterName: this.characters.find(c => c.id === i.characterId)?.name || '',
        content: i.content,
        emotion: i.emotion,
        intent: i.intent
      }))

      const response = await this.generateCharacterResponse(
        character,
        '这是一个紧张的对话场景',
        previousMessages
      )

      const interaction: Interaction = {
        id: await window.api.utils.uuid(),
        beatId,
        round: this.currentRound,
        characterId: character.id,
        content: response.content,
        emotion: response.emotion,
        intent: response.intent,
        deviationLevel: 'none',
        createdAt: new Date().toISOString()
      }

      interactions.push(interaction)

      await window.api.db.run(
        'INSERT INTO interactions (id, beat_id, round, character_id, content, emotion, intent, deviation_level, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [interaction.id, interaction.beatId, interaction.round, interaction.characterId, interaction.content, interaction.emotion, interaction.intent, interaction.deviationLevel, interaction.createdAt]
      )
    }

    await this.updateExitConditions(interactions)

    return interactions
  }

  private async updateExitConditions(interactions: Interaction[]): Promise<void> {
    const content = interactions.map(i => i.content).join(' ')
    
    this.exitConditionProgress = this.exitConditions.map(condition => {
      if (content.includes(condition)) {
        return 100
      }
      return this.exitConditionProgress[this.exitConditions.indexOf(condition)]
    })
  }

  getCurrentRound(): number {
    return this.currentRound
  }

  getMaxRounds(): number {
    return this.maxRounds
  }

  getExitConditions(): string[] {
    return this.exitConditions
  }

  getExitConditionProgress(): number[] {
    return this.exitConditionProgress
  }

  isBeatComplete(): boolean {
    return this.exitConditionProgress.every(p => p >= 100) || this.currentRound >= this.maxRounds
  }

  setProvider(provider: ProviderType): void {
    this.provider = provider
  }

  getProvider(): ProviderType {
    return this.provider
  }
}

export const studioService = new StudioService()
