import type { Message, ChatOptions, ChatResponse, AIProvider, AIModel } from './types'

export abstract class BaseProvider implements AIProvider {
  abstract readonly name: string
  abstract readonly type: 'local' | 'api' | 'mcp'

  abstract isAvailable(): Promise<boolean>
  abstract listModels(): Promise<AIModel[]>
  abstract chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse>
  abstract chatStream(messages: Message[], options?: ChatOptions): AsyncIterable<string>

  protected abstract getBaseUrl(): string
}

export { type Message, type ChatOptions, type ChatResponse, type AIProvider, type AIModel }
