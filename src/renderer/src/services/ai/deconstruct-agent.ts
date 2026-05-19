import { aiManager, type ProviderType } from './manager'
import type { Message } from '@shared/ai-provider'

export interface DeconstructResult {
  success: boolean
  project?: {
    name: string
    tone: string
    perspective: string
    worldSettings: string
  }
  characters?: ExtractedCharacter[]
  beats?: ExtractedBeat[]
  fragments?: string[]
  error?: string
}

export interface ExtractedCharacter {
  name: string
  level: 'L1' | 'L2' | 'L3'
  profile: string
  personality: string
}

export interface ExtractedBeat {
  name: string
  type: 'act' | 'scene'
  description: string
  entryConditions?: string[]
  exitConditions?: string[]
}

export class DeconstructAgent {
  private provider: ProviderType = 'ollama'

  async deconstruct(input: string): Promise<DeconstructResult> {
    try {
      const messages: Message[] = [
        {
          role: 'system',
          content: `你是一个专业的叙事拆解助手。你的任务是将用户提供的小说片段、故事想法或灵感拆解成结构化的叙事元素。

输出格式要求（JSON格式）：
{
  "project": {
    "name": "项目名称",
    "tone": "风格基调",
    "perspective": "叙事视角",
    "worldSettings": "世界观设定"
  },
  "characters": [
    {
      "name": "角色名称",
      "level": "L1|L2|L3",
      "profile": "角色简介",
      "personality": "性格特征"
    }
  ],
  "beats": [
    {
      "name": "幕/场景名称",
      "type": "act|scene",
      "description": "内容描述",
      "entryConditions": ["条件1", "条件2"],
      "exitConditions": ["条件1", "条件2"]
    }
  ],
  "fragments": ["关键片段1", "关键片段2"]
}

请确保输出是有效的JSON格式，不要包含其他任何文字。`
        },
        {
          role: 'user',
          content: `请拆解以下内容：

${input}`
        }
      ]

      const response = await aiManager.chat(messages, {
        model: 'qwen2.5:7b',
        temperature: 0.7
      })

      const result = JSON.parse(response.content) as DeconstructResult
      result.success = true
      return result
    } catch (error) {
      console.error('拆解失败:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : '拆解失败'
      }
    }
  }

  async analyzeConflict(input: string): Promise<{
    success: boolean
    conflicts?: ConflictAnalysis[]
    error?: string
  }> {
    try {
      const messages: Message[] = [
        {
          role: 'system',
          content: `你是一个冲突分析专家。分析用户提供的故事内容，识别其中的冲突类型和层次。

输出格式（JSON）：
{
  "conflicts": [
    {
      "type": "冲突类型",
      "level": "主要|次要",
      "parties": ["角色1", "角色2"],
      "description": "冲突描述",
      "resolution": "可能的解决方向"
    }
  ]
}

冲突类型包括：内心冲突、人际冲突、社会冲突、自然冲突等。`
        },
        {
          role: 'user',
          content: `分析以下内容中的冲突：

${input}`
        }
      ]

      const response = await aiManager.chat(messages, {
        model: 'qwen2.5:7b',
        temperature: 0.5
      })

      const result = JSON.parse(response.content)
      return {
        success: true,
        conflicts: result.conflicts
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '分析失败'
      }
    }
  }

  async generateOutline(result: DeconstructResult): Promise<{
    success: boolean
    outline?: string
    error?: string
  }> {
    if (!result.project || !result.characters || !result.beats) {
      return { success: false, error: '缺少必要的拆解结果' }
    }

    try {
      const messages: Message[] = [
        {
          role: 'system',
          content: `你是一位资深编剧。根据拆解结果，为这个叙事项目生成详细的大纲。

输出要求：
1. 项目概述
2. 主要角色介绍
3. 三幕式结构大纲
4. 关键转折点

请用自然、清晰的语言输出。`
        },
        {
          role: 'user',
          content: `根据以下拆解结果生成大纲：

项目：${JSON.stringify(result.project)}

角色：${JSON.stringify(result.characters)}

场景：${JSON.stringify(result.beats)}`
        }
      ]

      const response = await aiManager.chat(messages, {
        model: 'qwen2.5:7b',
        temperature: 0.6
      })

      return {
        success: true,
        outline: response.content
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '生成大纲失败'
      }
    }
  }

  setProvider(provider: ProviderType): void {
    this.provider = provider
  }

  getProvider(): ProviderType {
    return this.provider
  }
}

export interface ConflictAnalysis {
  type: string
  level: string
  parties: string[]
  description: string
  resolution: string
}

export const deconstructAgent = new DeconstructAgent()
