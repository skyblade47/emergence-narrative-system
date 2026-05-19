import type { Message, ChatOptions, ChatResponse, AIProvider, AIModel } from '@/shared/ai-provider'
import { OllamaProvider, type OllamaConfig } from './providers/ollama'

export type ProviderType = 'ollama' | 'deepseek' | 'kimi' | 'coze'

export interface ProviderConfig {
  ollama?: OllamaConfig
  deepseek?: {
    baseUrl: string
    apiKey: string
    defaultModel: string
  }
  kimi?: {
    baseUrl: string
    apiKey: string
    defaultModel: string
  }
}

class AIManager {
  private providers: Map<ProviderType, AIProvider> = new Map()
  private defaultProvider: ProviderType = 'ollama'
  private activeProvider: ProviderType = 'ollama'
  private providerConfigs: ProviderConfig = {}

  async initialize(config: ProviderConfig): Promise<void> {
    this.providerConfigs = config

    if (config.ollama) {
      const ollamaProvider = new OllamaProvider(config.ollama)
      this.providers.set('ollama', ollamaProvider)
    }

    const available = await this.checkAvailability()
    
    if (available.has('ollama')) {
      this.activeProvider = 'ollama'
    } else {
      const firstAvailable = Array.from(available.entries()).find(([, v]) => v)
      if (firstAvailable) {
        this.activeProvider = firstAvailable[0]
      }
    }
  }

  async checkAvailability(): Promise<Map<ProviderType, boolean>> {
    const results = new Map<ProviderType, boolean>()
    
    for (const [type, provider] of this.providers) {
      try {
        results.set(type, await provider.isAvailable())
      } catch {
        results.set(type, false)
      }
    }
    
    return results
  }

  async chat(
    messages: Message[],
    options?: ChatOptions,
    provider?: ProviderType
  ): Promise<ChatResponse> {
    const p = provider || this.activeProvider
    const providerInstance = this.providers.get(p)
    
    if (!providerInstance) {
      throw new Error(`Provider ${p} not configured`)
    }
    
    return providerInstance.chat(messages, options)
  }

  async *chatStream(
    messages: Message[],
    options?: ChatOptions,
    provider?: ProviderType
  ): AsyncIterable<string> {
    const p = provider || this.activeProvider
    const providerInstance = this.providers.get(p)
    
    if (!providerInstance) {
      throw new Error(`Provider ${p} not configured`)
    }
    
    yield* providerInstance.chatStream(messages, options)
  }

  async listModels(provider?: ProviderType): Promise<AIModel[]> {
    const p = provider || this.activeProvider
    const providerInstance = this.providers.get(p)
    
    if (!providerInstance) {
      return []
    }
    
    return providerInstance.listModels()
  }

  setActiveProvider(provider: ProviderType): void {
    if (!this.providers.has(provider)) {
      throw new Error(`Provider ${provider} not configured`)
    }
    this.activeProvider = provider
  }

  getActiveProvider(): ProviderType {
    return this.activeProvider
  }

  getAllProviders(): ProviderType[] {
    return Array.from(this.providers.keys())
  }

  getProviderConfig(provider: ProviderType): ProviderConfig[typeof provider] | undefined {
    return this.providerConfigs[provider]
  }
}

export const aiManager = new AIManager()
export { AIManager }
