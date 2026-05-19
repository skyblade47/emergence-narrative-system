import { aiManager, type ProviderType } from './manager'
import type { Message } from '@shared/ai-provider'
import type { Interaction, LensDecision, DirectorAssessment } from '@shared/types'

export interface DirectorState {
  lens: LensDecision
  assessment: DirectorAssessment
  hints: string[]
}

export interface CameraLens {
  type: string
  description: string
  focus: string
}

export class DirectorAgent {
  private provider: ProviderType = 'ollama'
  private lensTypes = [
    { type: 'closeup', label: '特写', description: '聚焦角色面部表情' },
    { type: 'medium', label: '中景', description: '展示角色上半身动作' },
    { type: 'wide', label: '全景', description: '展示场景全貌' },
    { type: 'over_the_shoulder', label: '过肩', description: '从一个角色肩头看另一个' },
    { type: 'two_shot', label: '双人', description: '同时展示两个角色' },
    { type: 'extreme_closeup', label: '极端特写', description: '聚焦细节' },
    { type: 'tracking', label: '跟拍', description: '跟随角色移动' },
    { type: 'establishing', label: '定场', description: '展示场景位置' }
  ]

  async assessInteractions(
    interactions: Interaction[],
    expectedBeat: string,
    exitConditions: string[]
  ): Promise<DirectorAssessment> {
    const interactionText = interactions.map(i => {
      return `【${i.characterId}】${i.content}`
    }).join('\n')

    const messages: Message[] = [
      {
        role: 'system',
        content: `你是一位资深导演。请分析以下对话片段，评估表演质量。

评估维度：
1. 偏航检测：对话是否偏离预期剧情方向
2. 张力评估：当前场景的戏剧张力程度（0-100）
3. 出口条件进展：检查哪些出口条件已达成

输出格式（JSON）：
{
  "deviationLevel": "none|light|moderate|severe",
  "deviationReason": "偏航原因",
  "tensionScore": 0-100,
  "exitConditionProgress": [0-100, 0-100, ...],
  "notes": "导演评语"
}`
      },
      {
        role: 'user',
        content: `预期剧情方向：${expectedBeat}

出口条件：
${exitConditions.map((c, i) => `${i + 1}. ${c}`).join('\n')}

对话记录：
${interactionText}`
      }
    ]

    const response = await aiManager.chat(messages, {
      model: 'qwen2.5:7b',
      temperature: 0.3
    })

    const result = JSON.parse(response.content)
    
    return {
      deviationLevel: result.deviationLevel || 'none',
      tensionScore: result.tensionScore || 50,
      exitConditionProgress: result.exitConditionProgress || [],
      notes: result.notes || ''
    }
  }

  async decideLens(
    interactions: Interaction[],
    characters: string[]
  ): Promise<LensDecision> {
    const messages: Message[] = [
      {
        role: 'system',
        content: `你是一位专业摄像师。根据对话内容决定最佳镜头角度。

可用镜头类型：
- closeup（特写）：聚焦角色面部表情
- medium（中景）：展示角色上半身动作
- wide（全景）：展示场景全貌
- over_the_shoulder（过肩）：从一个角色肩头看另一个
- two_shot（双人）：同时展示两个角色
- extreme_closeup（极端特写）：聚焦细节
- tracking（跟拍）：跟随角色移动
- establishing（定场）：展示场景位置

输出格式（JSON）：
{
  "lensType": "镜头类型",
  "lensFocus": "聚焦角色",
  "environmentFocus": "环境焦点（可选）"
}`
      },
      {
        role: 'user',
        content: `角色列表：${characters.join(', ')}

最新对话：
${interactions.slice(-3).map(i => `【${i.characterId}】${i.content}`).join('\n')}

请决定下一个镜头。`
      }
    ]

    const response = await aiManager.chat(messages, {
      model: 'llama3.2:3b',
      temperature: 0.5
    })

    const result = JSON.parse(response.content)
    
    return {
      lensType: result.lensType || 'medium',
      lensFocus: result.lensFocus || characters[0] || '',
      environmentFocus: result.environmentFocus
    }
  }

  async suggestCorrection(
    assessment: DirectorAssessment,
    interactions: Interaction[],
    expectedBeat: string
  ): Promise<string> {
    if (assessment.deviationLevel === 'none') {
      return '表演符合预期，继续保持。'
    }

    const interactionText = interactions.slice(-5).map(i => {
      return `【${i.characterId}】${i.content}`
    }).join('\n')

    const messages: Message[] = [
      {
        role: 'system',
        content: `你是一位经验丰富的导演。当表演偏离预期时，提供简洁的指导建议。

建议类型：
- 角色行为建议
- 对话方向调整
- 节奏控制

输出格式：直接输出建议内容，不要添加额外格式。`
      },
      {
        role: 'user',
        content: `预期剧情：${expectedBeat}

当前偏航程度：${assessment.deviationLevel}
偏航原因：${assessment.deviationReason || '未指定'}

最近对话：
${interactionText}

请提供纠偏建议。`
      }
    ]

    const response = await aiManager.chat(messages, {
      model: 'qwen2.5:7b',
      temperature: 0.4
    })

    return response.content.trim()
  }

  async generateHint(): Promise<string> {
    const hints = [
      '注意角色的微表情变化',
      '考虑加入环境音效增强氛围',
      '对话节奏可以再紧凑一些',
      '注意角色之间的眼神交流',
      '考虑使用特写镜头突出情绪',
      '检查是否符合世界观设定',
      '角色的动机是否清晰',
      '考虑加入伏笔或线索'
    ]
    
    const randomIndex = Math.floor(Math.random() * hints.length)
    return hints[randomIndex]
  }

  getLensTypes(): CameraLens[] {
    return this.lensTypes.map(l => ({
      type: l.type,
      description: l.description,
      focus: ''
    }))
  }

  setProvider(provider: ProviderType): void {
    this.provider = provider
  }

  getProvider(): ProviderType {
    return this.provider
  }
}

export const directorAgent = new DirectorAgent()
