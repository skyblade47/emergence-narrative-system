import { useState } from 'react'
import { deconstructAgent, type DeconstructResult } from '@/services/ai/deconstruct-agent'

function DeconstructPanel(): JSX.Element {
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<DeconstructResult | null>(null)
  const [activeTab, setActiveTab] = useState<'result' | 'outline'>('result')
  const [outline, setOutline] = useState('')

  const handleDeconstruct = async () => {
    if (!input.trim()) return

    setIsLoading(true)
    setResult(null)
    setOutline('')

    try {
      const deconstructResult = await deconstructAgent.deconstruct(input)
      setResult(deconstructResult)

      if (deconstructResult.success) {
        const outlineResult = await deconstructAgent.generateOutline(deconstructResult)
        if (outlineResult.success) {
          setOutline(outlineResult.outline || '')
        }
      }
    } catch (error) {
      console.error('拆解失败:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSaveProject = () => {
    if (!result?.success || !result.project) return

    const saveData = {
      id: window.api.utils.uuid(),
      ...result.project,
      world_settings: JSON.stringify(result.project.worldSettings),
      style_config: JSON.stringify({})
    }

    window.api.db.run(
      'INSERT INTO projects (id, name, tone, perspective, world_settings, style_config) VALUES (?, ?, ?, ?, ?, ?)',
      [saveData.id, saveData.name, saveData.tone, saveData.perspective, saveData.world_settings, saveData.style_config]
    )

    alert('项目已保存')
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-stone-900 rounded-xl p-6">
        <h3 className="text-xl font-semibold text-stone-200 mb-4">📝 灵感拆解</h3>
        <p className="text-stone-500 text-sm mb-4">
          将您的故事灵感、小说片段或创意想法输入，系统会自动拆解成结构化的叙事元素
        </p>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.ctrlKey && handleDeconstruct()}
          placeholder="粘贴您的故事片段、创意灵感或小说开头...

示例：
雨夜，黑潮站在检查站的玻璃窗前。他的证件在指尖转了一圈。苏岑抬起头，她的眼睛在荧光灯下显得格外明亮。

"
          className="w-full h-48 px-4 py-3 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 placeholder-stone-500 focus:outline-none focus:border-stone-500 resize-none"
        />

        <div className="flex gap-3 mt-4">
          <button
            onClick={handleDeconstruct}
            disabled={isLoading || !input.trim()}
            className={`flex-1 py-3 rounded-lg font-medium transition-colors ${
              isLoading || !input.trim()
                ? 'bg-stone-700 text-stone-500 cursor-not-allowed'
                : 'bg-stone-700 text-stone-100 hover:bg-stone-600'
            }`}
          >
            {isLoading ? '⏳ 拆解中...' : '🔍 开始拆解'}
          </button>
        </div>

        {isLoading && (
          <div className="mt-4 p-4 bg-stone-800 rounded-lg">
            <div className="flex items-center justify-center gap-2 text-stone-400">
              <div className="w-5 h-5 border-2 border-stone-600 border-t-stone-400 rounded-full animate-spin"></div>
              <span>正在分析您的创意...</span>
            </div>
          </div>
        )}

        {result && !isLoading && (
          <div className="mt-6">
            {result.success ? (
              <div>
                <div className="flex gap-3 mb-4">
                  <button
                    onClick={() => setActiveTab('result')}
                    className={`px-4 py-2 rounded-lg transition-colors ${
                      activeTab === 'result'
                        ? 'bg-stone-700 text-stone-100'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    📊 拆解结果
                  </button>
                  <button
                    onClick={() => setActiveTab('outline')}
                    className={`px-4 py-2 rounded-lg transition-colors ${
                      activeTab === 'outline'
                        ? 'bg-stone-700 text-stone-100'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    📝 生成大纲
                  </button>
                </div>

                {activeTab === 'result' && (
                  <div className="space-y-4">
                    {result.project && (
                      <div className="bg-stone-800 rounded-xl p-4">
                        <h4 className="font-semibold text-stone-200 mb-2">🎯 项目信息</h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-stone-500">名称：</span>
                            <span className="text-stone-300">{result.project.name}</span>
                          </div>
                          <div>
                            <span className="text-stone-500">风格：</span>
                            <span className="text-stone-300">{result.project.tone}</span>
                          </div>
                          <div>
                            <span className="text-stone-500">视角：</span>
                            <span className="text-stone-300">{result.project.perspective}</span>
                          </div>
                        </div>
                        {result.project.worldSettings && (
                          <div className="mt-3">
                            <span className="text-stone-500">世界观：</span>
                            <p className="text-stone-400 text-sm mt-1">{result.project.worldSettings}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {result.characters && result.characters.length > 0 && (
                      <div className="bg-stone-800 rounded-xl p-4">
                        <h4 className="font-semibold text-stone-200 mb-2">🎭 角色列表</h4>
                        <div className="space-y-3">
                          {result.characters.map((char, index) => (
                            <div key={index} className="p-3 bg-stone-700/50 rounded-lg">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-medium text-stone-200">{char.name}</span>
                                <span className="text-xs px-2 py-0.5 bg-stone-600 rounded text-stone-400">
                                  {char.level}
                                </span>
                              </div>
                              <p className="text-sm text-stone-400">{char.profile}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.beats && result.beats.length > 0 && (
                      <div className="bg-stone-800 rounded-xl p-4">
                        <h4 className="font-semibold text-stone-200 mb-2">📖 场景列表</h4>
                        <div className="space-y-3">
                          {result.beats.map((beat, index) => (
                            <div key={index} className="p-3 bg-stone-700/50 rounded-lg">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-medium text-stone-200">{beat.name}</span>
                                <span className="text-xs px-2 py-0.5 bg-stone-600 rounded text-stone-400">
                                  {beat.type === 'act' ? '幕' : '场景'}
                                </span>
                              </div>
                              <p className="text-sm text-stone-400">{beat.description}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.fragments && result.fragments.length > 0 && (
                      <div className="bg-stone-800 rounded-xl p-4">
                        <h4 className="font-semibold text-stone-200 mb-2">✨ 关键片段</h4>
                        <div className="space-y-2">
                          {result.fragments.map((fragment, index) => (
                            <p key={index} className="text-sm text-stone-400">
                              {index + 1}. {fragment}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      onClick={handleSaveProject}
                      className="w-full py-3 bg-stone-700 text-stone-100 rounded-lg hover:bg-stone-600 transition-colors mt-4"
                    >
                      💾 保存为新项目
                    </button>
                  </div>
                )}

                {activeTab === 'outline' && outline && (
                  <div className="bg-stone-800 rounded-xl p-4">
                    <h4 className="font-semibold text-stone-200 mb-2">📝 故事大纲</h4>
                    <div className="prose prose-invert max-w-none">
                      <pre className="whitespace-pre-wrap text-stone-300 text-sm leading-relaxed">{outline}</pre>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-red-900/30 border border-red-700 rounded-xl p-4">
                <p className="text-red-400">❌ {result.error}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default DeconstructPanel
