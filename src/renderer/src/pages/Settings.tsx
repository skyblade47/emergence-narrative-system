import { useState, useEffect } from 'react'

interface AIProviders {
  ollama: {
    enabled: boolean
    base_url: string
    default_model: string
  }
  api: Record<string, unknown>
}

interface ModuleModels {
  deconstruct: { provider: string; model: string; temperature: number }
  character: { provider: string; model: string; temperature: number }
  director: { provider: string; model: string; temperature: number }
  screenwriter: { provider: string; model: string; temperature: number; team_enabled: boolean }
  writer: { provider: string; model: string; temperature: number; team_enabled: boolean }
  memory: { provider: string; model: string; temperature: number }
}

function Settings(): JSX.Element {
  const [activeTab, setActiveTab] = useState<'ai' | 'sync'>('ai')
  const [aiProviders, setAiProviders] = useState<AIProviders | null>(null)
  const [moduleModels, setModuleModels] = useState<ModuleModels | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async (): Promise<void> => {
    try {
      const providers = await window.api.settings.get('ai_providers')
      const models = await window.api.settings.get('module_models')
      setAiProviders(providers as AIProviders)
      setModuleModels(models as ModuleModels)
    } catch (error) {
      console.error('加载设置失败:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const saveSettings = async (): Promise<void> => {
    try {
      await window.api.settings.set('ai_providers', aiProviders)
      await window.api.settings.set('module_models', moduleModels)
      alert('设置已保存')
    } catch (error) {
      console.error('保存设置失败:', error)
      alert('保存失败')
    }
  }

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-stone-400">
        加载中...
      </div>
    )
  }

  return (
    <div className="h-full overflow-auto p-8">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-2xl font-semibold text-stone-100 mb-6">⚙️ 设置</h2>

        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setActiveTab('ai')}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'ai'
                ? 'bg-stone-700 text-stone-100'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            🤖 AI 模型配置
          </button>
          <button
            onClick={() => setActiveTab('sync')}
            className={`px-4 py-2 rounded-lg transition-colors ${
              activeTab === 'sync'
                ? 'bg-stone-700 text-stone-100'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            🔄 同步设置
          </button>
        </div>

        {activeTab === 'ai' && aiProviders && moduleModels && (
          <div className="space-y-6">
            <section className="p-6 bg-stone-900 border border-stone-800 rounded-xl">
              <h3 className="text-lg font-semibold text-stone-200 mb-4">本地模型 (Ollama)</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <label className="w-24 text-stone-400">启用</label>
                  <input
                    type="checkbox"
                    checked={aiProviders.ollama?.enabled ?? false}
                    onChange={(e) =>
                      setAiProviders({
                        ...aiProviders,
                        ollama: { ...aiProviders.ollama, enabled: e.target.checked }
                      })
                    }
                    className="rounded"
                  />
                </div>
                <div className="flex items-center gap-4">
                  <label className="w-24 text-stone-400">地址</label>
                  <input
                    type="text"
                    value={aiProviders.ollama?.base_url ?? 'http://localhost:11434'}
                    onChange={(e) =>
                      setAiProviders({
                        ...aiProviders,
                        ollama: { ...aiProviders.ollama, base_url: e.target.value }
                      })
                    }
                    className="flex-1 px-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 focus:outline-none focus:border-stone-500"
                  />
                </div>
              </div>
            </section>

            <section className="p-6 bg-stone-900 border border-stone-800 rounded-xl">
              <h3 className="text-lg font-semibold text-stone-200 mb-4">模块模型配置</h3>
              <div className="space-y-4">
                <ModelConfigRow
                  label="拆解Agent"
                  module="deconstruct"
                  config={moduleModels.deconstruct}
                  onChange={(config) =>
                    setModuleModels({ ...moduleModels, deconstruct: config })
                  }
                />
                <ModelConfigRow
                  label="角色Agent"
                  module="character"
                  config={moduleModels.character}
                  onChange={(config) =>
                    setModuleModels({ ...moduleModels, character: config })
                  }
                />
                <ModelConfigRow
                  label="导演Agent"
                  module="director"
                  config={moduleModels.director}
                  onChange={(config) =>
                    setModuleModels({ ...moduleModels, director: config })
                  }
                />
                <ModelConfigRow
                  label="记忆系统"
                  module="memory"
                  config={moduleModels.memory}
                  onChange={(config) =>
                    setModuleModels({ ...moduleModels, memory: config })
                  }
                />
              </div>
            </section>

            <button
              onClick={saveSettings}
              className="px-6 py-3 bg-stone-700 text-stone-100 rounded-lg hover:bg-stone-600 transition-colors"
            >
              💾 保存设置
            </button>
          </div>
        )}

        {activeTab === 'sync' && (
          <div className="p-6 bg-stone-900 border border-stone-800 rounded-xl">
            <h3 className="text-lg font-semibold text-stone-200 mb-4">OneDrive 同步</h3>
            <p className="text-stone-500">同步功能开发中...</p>
          </div>
        )}
      </div>
    </div>
  )
}

function ModelConfigRow({
  label,
  module,
  config,
  onChange
}: {
  label: string
  module: string
  config: { provider: string; model: string; temperature: number }
  onChange: (config: { provider: string; model: string; temperature: number }) => void
}): JSX.Element {
  return (
    <div className="flex items-center gap-4">
      <label className="w-24 text-stone-400">{label}</label>
      <select
        value={config.provider}
        onChange={(e) => onChange({ ...config, provider: e.target.value })}
        className="px-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 focus:outline-none focus:border-stone-500"
      >
        <option value="ollama">Ollama</option>
        <option value="api">API</option>
      </select>
      <input
        type="text"
        value={config.model}
        onChange={(e) => onChange({ ...config, model: e.target.value })}
        placeholder="模型名称"
        className="flex-1 px-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 placeholder-stone-500 focus:outline-none focus:border-stone-500"
      />
      <div className="flex items-center gap-2">
        <label className="text-stone-400">温度</label>
        <input
          type="number"
          value={config.temperature}
          onChange={(e) => onChange({ ...config, temperature: parseFloat(e.target.value) })}
          step="0.1"
          min="0"
          max="1"
          className="w-20 px-2 py-2 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 focus:outline-none focus:border-stone-500"
        />
      </div>
    </div>
  )
}

export default Settings
