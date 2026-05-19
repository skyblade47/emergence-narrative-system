import type { Message, ChatOptions, ChatResponse, AIProvider, AIModel } from '@/shared/ai-provider'

export interface OllamaConfig {
  baseUrl: string
  model: string
  timeout?: number
}

export class OllamaProvider implements AIProvider {
  readonly name = 'ollama'
  readonly type: 'local' = 'local'

  private config: OllamaConfig

  constructor(config: OllamaConfig) {
    this.config = {
      baseUrl: config.baseUrl || 'http://localhost:11434',
      model: config.model || 'llama3.2:3b',
      timeout: config.timeout || 60000
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000)
      
      const response = await fetch(`${this.config.baseUrl}/api/tags`, {
        signal: controller.signal
      })
      
      clearTimeout(timeoutId)
      return response.ok
    } catch {
      return false
    }
  }

  async listModels(): Promise<AIModel[]> {
    try {
      const response = await fetch(`${this.config.baseUrl}/api/tags`)
      const data = await response.json()
      
      return (data.models || []).map((m: { name: string }) => ({
        id: m.name,
        name: m.name,
        provider: this.name,
        contextWindow: 0,
        capabilities: ['chat'] as const
      }))
    } catch {
      return []
    }
  }

  async chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)

    try {
      const response = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: options?.model || this.config.model,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content
          })),
          stream: false,
          options: {
            temperature: options?.temperature ?? 0.7,
            num_predict: options?.maxTokens ?? 4096
          }
        }),
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.status}`)
      }

      const data = await response.json()
      return {
        content: data.message?.content || '',
        finishReason: 'stop',
        usage: {
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0
        }
      }
    } catch (error) {
      clearTimeout(timeoutId)
      throw error
    }
  }

  async *chatStream(
    messages: Message[],
    options?: ChatOptions
  ): AsyncIterable<string> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)

    try {
      const response = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: options?.model || this.config.model,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content
          })),
          stream: true,
          options: {
            temperature: options?.temperature ?? 0.7,
            num_predict: options?.maxTokens ?? 4096
          }
        }),
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      if (!response.body) {
        throw new Error('Response body is null')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.trim()) {
              try {
                const data = JSON.parse(line)
                if (data.message?.content) {
                  yield data.message.content
                }
              } catch {
                // Ignore parse errors for incomplete JSON
              }
            }
          }
        }
      } finally {
        reader.releaseLock()
      }
    } catch (error) {
      clearTimeout(timeoutId)
      throw error
    }
  }

  hasModel(modelName: string): boolean {
    return modelName === this.config.model
  }
}
