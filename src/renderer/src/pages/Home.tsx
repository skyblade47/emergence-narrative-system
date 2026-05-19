import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import DeconstructPanel from '@/components/DeconstructPanel'

interface Project {
  id: string
  name: string
  tone: string
  created_at: string
  updated_at: string
}

function Home(): JSX.Element {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [activeView, setActiveView] = useState<'projects' | 'deconstruct'>('projects')

  useEffect(() => {
    loadProjects()
  }, [])

  const loadProjects = async (): Promise<void> => {
    const result = await window.api.db.query(
      'SELECT id, name, tone, created_at, updated_at FROM projects ORDER BY updated_at DESC'
    )
    setProjects(result as Project[])
  }

  const createProject = async (): Promise<void> => {
    if (!newProjectName.trim()) return

    const id = await window.api.utils.uuid()
    await window.api.db.run(
      'INSERT INTO projects (id, name, tone) VALUES (?, ?, ?)',
      [id, newProjectName.trim(), '']
    )
    
    setNewProjectName('')
    setIsCreating(false)
    await loadProjects()
    navigate(`/home`)
  }

  const openProject = (projectId: string): void => {
    navigate(`/home`)
  }

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  return (
    <div className="h-full overflow-auto p-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-stone-100 mb-4">🎬 涌现叙事系统</h2>
          <p className="text-stone-400 text-lg">把你的画面变成故事，而不是憋在脑子里</p>
        </div>

        <div className="flex gap-3 mb-8">
          <button
            onClick={() => setActiveView('projects')}
            className={`flex-1 py-3 rounded-lg font-medium transition-colors ${
              activeView === 'projects'
                ? 'bg-stone-700 text-stone-100'
                : 'bg-stone-800 text-stone-400 hover:text-stone-200'
            }`}
          >
            📁 我的项目
          </button>
          <button
            onClick={() => setActiveView('deconstruct')}
            className={`flex-1 py-3 rounded-lg font-medium transition-colors ${
              activeView === 'deconstruct'
                ? 'bg-stone-700 text-stone-100'
                : 'bg-stone-800 text-stone-400 hover:text-stone-200'
            }`}
          >
            ✨ 灵感拆解
          </button>
        </div>

        {activeView === 'projects' && (
          <>
            {!isCreating ? (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full p-8 border-2 border-dashed border-stone-700 rounded-xl text-stone-400 hover:border-stone-500 hover:text-stone-300 transition-colors mb-8"
              >
                <div className="text-4xl mb-2">✨</div>
                <div className="text-lg">创建新项目</div>
              </button>
            ) : (
              <div className="p-8 border border-stone-700 rounded-xl mb-8 bg-stone-900">
                <h3 className="text-xl font-semibold text-stone-100 mb-4">新项目</h3>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createProject()}
                  placeholder="输入项目名称..."
                  className="w-full px-4 py-3 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 placeholder-stone-500 focus:outline-none focus:border-stone-500 mb-4"
                  autoFocus
                />
                <div className="flex gap-3">
                  <button
                    onClick={createProject}
                    className="px-6 py-2 bg-stone-700 text-stone-100 rounded-lg hover:bg-stone-600 transition-colors"
                  >
                    创建
                  </button>
                  <button
                    onClick={() => {
                      setIsCreating(false)
                      setNewProjectName('')
                    }}
                    className="px-6 py-2 text-stone-400 hover:text-stone-200 transition-colors"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            {projects.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-stone-300 mb-4">最近项目</h3>
                <div className="grid gap-4">
                  {projects.map((project) => (
                    <div
                      key={project.id}
                      onClick={() => openProject(project.id)}
                      className="p-6 bg-stone-900 border border-stone-800 rounded-xl hover:border-stone-600 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-lg font-semibold text-stone-100 mb-1">{project.name}</h4>
                          {project.tone && (
                            <p className="text-stone-500 text-sm">{project.tone}</p>
                          )}
                        </div>
                        <div className="text-stone-500 text-sm">
                          {formatDate(project.updated_at)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {projects.length === 0 && !isCreating && (
              <div className="text-center text-stone-500 py-12">
                <div className="text-6xl mb-4">📝</div>
                <p>还没有项目，开始创作你的第一个故事吧</p>
              </div>
            )}
          </>
        )}

        {activeView === 'deconstruct' && <DeconstructPanel />}
      </div>
    </div>
  )
}

export default Home
