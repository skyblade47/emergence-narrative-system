export interface Message {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatOptions {
  model?: string
  temperature?: number
  maxTokens?: number
  topP?: number
  stop?: string[]
  stream?: boolean
}

export interface ChatResponse {
  content: string
  finishReason: 'stop' | 'length' | 'error'
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

export interface AIProvider {
  readonly name: string
  readonly type: 'local' | 'api' | 'mcp'

  isAvailable(): Promise<boolean>
  listModels(): Promise<AIModel[]>
  chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse>
  chatStream(messages: Message[], options?: ChatOptions): AsyncIterable<string>
}

export interface AIModel {
  id: string
  name: string
  provider: string
  contextWindow: number
  capabilities: ('chat' | 'embedding')[]
}

export interface Project {
  id: string
  name: string
  tone: string
  perspective: string
  worldSettings: WorldSetting
  styleConfig: StyleConfig
  createdAt: string
  updatedAt: string
  lastSyncedAt?: string
}

export interface WorldSetting {
  location?: string
  time?: string
  technology?: string
  social?: string
  rules?: string[]
}

export interface StyleConfig {
  style: 'cold' | 'poetic' | 'ornate' | 'mystery' | 'minimal'
  description?: string
  preferences?: {
    paragraphLength: 'short' | 'medium' | 'long'
    dialogueStyle: 'minimal' | 'moderate' | 'detailed'
    descriptionDensity: 'low' | 'medium' | 'high'
    internalMonologue: 'never' | 'rare' | 'occasional' | 'frequent'
    sensoryFocus: ('visual' | 'auditory' | 'tactile' | 'olfactory' | 'gustatory')[]
  }
}

export interface Character {
  id: string
  projectId: string
  name: string
  level: 'L1' | 'L2' | 'L3' | 'D'
  oneLineProfile?: string
  fullProfile?: FullProfile
  personality: PersonalityDims
  status: 'active' | 'dormant' | 'dead'
  energy: number
  emotion?: string
  createdAt: string
  updatedAt: string
}

export interface FullProfile {
  background?: string
  abilities?: string[]
  goals?: string[]
  secrets?: string[]
}

export interface PersonalityDims {
  dimDecision: number
  dimSocial: number
  dimOpenness: number
  dimStress: number
  dimControl: number
}

export interface CharacterMemory {
  id: string
  characterId: string
  projectId: string
  content: string
  type: 'working' | 'pending' | 'archived'
  sourceBeatId?: string
  sourceRound?: number
  tags?: string[]
  clarity: 'vivid' | 'faded' | 'suppressed'
  createdAt: string
}

export interface CharacterRelationship {
  id: string
  projectId: string
  fromCharacterId: string
  toCharacterId: string
  attitude?: string
  weight: number
  status: 'active' | 'severed' | 'dormant'
  updatedAt: string
}

export interface StoryBeat {
  id: string
  projectId: string
  volumeId?: string
  name?: string
  content?: string
  type: 'volume' | 'act' | 'scene'
  beatIndex?: number
  entryConditions?: string[]
  exitConditions?: string[]
  status: 'planning' | 'scripted' | 'ready' | 'shooting' | 'wrapped' | 'revision'
  maxRounds: number
  involvedCharacters?: string[]
  rawFragments?: string[]
  notes?: string
  createdAt: string
  updatedAt: string
  startedAt?: string
  completedAt?: string
}

export interface Interaction {
  id: string
  beatId: string
  round: number
  characterId?: string
  lensType?: string
  lensFocus?: string
  content: string
  intent?: string
  emotion?: string
  memoryUpdate?: string
  directorAssessment?: DirectorAssessment
  deviationLevel?: 'none' | 'light' | 'moderate' | 'severe'
  createdAt: string
}

export interface DirectorAssessment {
  deviationLevel: 'none' | 'light' | 'moderate' | 'severe'
  tensionScore: number
  exitConditionProgress: number[]
  notes?: string
}

export interface LensDecision {
  lensType: string
  lensFocus: string
  environmentFocus?: string
}

export interface Narrative {
  id: string
  beatId: string
  projectId: string
  content: string
  title?: string
  wordCount?: number
  status: 'draft' | 'reviewing' | 'confirmed' | 'archived'
  writingNotes?: string
  version: number
  createdAt: string
  updatedAt: string
}
