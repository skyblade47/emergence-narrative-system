import { useParams, useNavigate, useEffect, useState, useCallback } from 'react-router-dom'
import { studioService } from '@/services/studio-service'
import type { Interaction } from '@shared/types'

interface Project {
  id: string
  name: string
  tone: string
}

interface Beat {
  id: string
  name: string
  status: string
  beat_index: number
}

interface Character {
  id: string
  name: string
  level: string
  energy: number
  emotion: string
}

function Studio(): JSX.Element {
  const { projectId, beatId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState<Project | null>(null)
  const [beats, setBeats] = useState<Beat[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [currentBeat, setCurrentBeat] = useState<Beat | null>(null)
  const [isPaused, setIsPaused] = useState(true)
  const [currentRound, setCurrentRound] = useState(0)
  const [interactions, setInteractions] = useState<Interaction[]>([])
  const [exitConditions, setExitConditions] = useState<string[]>([])
  const [exitConditionProgress, setExitConditionProgress] = useState<number[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [directorHint, setDirectorHint] = useState('')

  useEffect(() => {
    if (projectId) {
      loadProject()
      loadBeats()
      loadCharacters()
    }
  }, [projectId])

  useEffect(() => {
    if (beatId) {
      const beat = beats.find((b) => b.id === beatId)
      setCurrentBeat(beat || null)
      initBeat(beatId)
    } else if (beats.length > 0) {
      setCurrentBeat(beats[0])
    }
  }, [beatId, beats])

  const loadProject = async (): Promise<void> => {
    const result = await window.api.db.get(
      'SELECT id, name, tone FROM projects WHERE id = ?',
      [projectId]
    )
    if (result) {
      setProject(result as Project)
    }
  }

  const loadBeats = async (): Promise<void> => {
    const result = await window.api.db.query(
      'SELECT id, name, status, beat_index FROM story_beats WHERE project_id = ? ORDER BY beat_index',
      [projectId]
    )
    setBeats(result as Beat[])
  }

  const loadCharacters = async (): Promise<void> => {
    const result = await window.api.db.query(
      'SELECT id, name, level, energy, emotion FROM characters WHERE project_id = ?',
      [projectId]
    )
    setCharacters(result as Character[])
  }

  const initBeat = async (beatId: string): Promise<void> => {
    await studioService.initialize(projectId!, beatId)
    setCurrentRound(0)
    setInteractions([])
    setExitConditions(studioService.getExitConditions())
    setExitConditionProgress(studioService.getExitConditionProgress())
  }

  const startShooting = useCallback(async () => {
    if (!projectId || !currentBeat?.id) return
    
    setIsLoading(true)
    setIsPaused(false)
    
    try {
      await studioService.initialize(projectId, currentBeat.id)
      
      for (let round = 1; round <= studioService.getMaxRounds(); round++) {
        if (isPaused) break
        
        const roundInteractions = await studioService.executeRound(projectId, currentBeat.id)
        setInteractions(prev => [...prev, ...roundInteractions])
        setCurrentRound(round)
        setExitConditionProgress([...studioService.getExitConditionProgress()])
        
        if (studioService.isBeatComplete()) {
          setDirectorHint('🎉 出口条件已达成，场景杀青！')
          break
        }
      }
    } catch (error) {
      console.error('拍摄失败:', error)
    } finally {
      setIsLoading(false)
    }
  }, [projectId, currentBeat, isPaused])

  const pauseShooting = () => {
    setIsPaused(true)
  }

  const nextRound = useCallback(async () => {
    if (!projectId || !currentBeat?.id) return
    
    setIsLoading(true)
    
    try {
      const roundInteractions = await studioService.executeRound(projectId, currentBeat.id)
      setInteractions(prev => [...prev, ...roundInteractions])
      setCurrentRound(studioService.getCurrentRound())
      setExitConditionProgress([...studioService.getExitConditionProgress()])
      
      if (studioService.isBeatComplete()) {
        setDirectorHint('🎉 出口条件已达成，场景杀青！')
        setIsPaused(true)
      }
    } catch (error) {
      console.error('执行轮次失败:', error)
    } finally {
      setIsLoading(false)
    }
  }, [projectId, currentBeat])

  const backToProject = () => {
    navigate('/home')
  }

  if (!project) {
    return (
      <div className="h-full flex items-center justify-center text-stone-400">
        加载中...
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-stone-900">
      <header className="flex items-center justify-between px-6 py-3 border-b border-stone-800 bg-stone-950">
        <div className="flex items-center gap-4">
          <button
            onClick={backToProject}
            className="text-stone-400 hover:text-stone-200"
          >
            ← 返回
          </button>
          <div>
            <h1 className="text-lg font-semibold text-stone-100">
              🎬 片场 · {project.name}
            </h1>
            {currentBeat && (
              <p className="text-sm text-stone-500">{currentBeat.name}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-stone-500">
            轮次 {currentRound}/{studioService.getMaxRounds()}
          </span>
          <button
            onClick={() => (isPaused ? startShooting() : pauseShooting())}
            disabled={isLoading}
            className={`px-4 py-2 rounded-lg transition-colors ${
              isLoading
                ? 'bg-stone-700 text-stone-500 cursor-not-allowed'
                : isPaused
                ? 'bg-stone-700 text-stone-100 hover:bg-stone-600'
                : 'bg-red-900 text-red-200 hover:bg-red-800'
            }`}
          >
            {isLoading ? '⏳' : isPaused ? '▶ 开始' : '⏸ 暂停'}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-60 border-r border-stone-800 bg-stone-950 overflow-auto">
          <div className="p-4">
            <h3 className="text-sm font-semibold text-stone-400 uppercase mb-3">角色</h3>
            <div className="space-y-2">
              {characters.map((char) => (
                <CharacterCard key={char.id} {...char} />
              ))}
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 p-6 overflow-auto">
            <div className="max-w-3xl mx-auto">
              {currentRound === 0 ? (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎬</div>
                  <h2 className="text-2xl font-semibold text-stone-200 mb-4">
                    准备开拍
                  </h2>
                  <p className="text-stone-500 mb-8">
                    点击「开始」按钮，让故事开始表演
                  </p>
                  <button
                    onClick={startShooting}
                    disabled={isLoading}
                    className={`px-8 py-3 rounded-lg font-medium transition-colors ${
                      isLoading
                        ? 'bg-stone-700 text-stone-500 cursor-not-allowed'
                        : 'bg-stone-700 text-stone-100 hover:bg-stone-600'
                    }`}
                  >
                    {isLoading ? '⏳ 准备中...' : '▶ 开始表演'}
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {interactions.map((interaction, index) => {
                    const character = characters.find(c => c.id === interaction.characterId)
                    return (
                      <div
                        key={index}
                        className="bg-stone-800 rounded-xl p-6"
                      >
                        <div className="flex items-center gap-2 mb-4">
                          <span className="text-lg">🎭</span>
                          <span className="font-semibold text-stone-200">{character?.name || '未知'}</span>
                          <span className="text-xs px-2 py-0.5 bg-stone-700 rounded text-stone-400">
                            第{interaction.round}轮
                          </span>
                        </div>
                        <p className="text-stone-300 leading-relaxed">
                          {interaction.content}
                        </p>
                        {interaction.emotion && (
                          <p className="text-stone-500 text-sm mt-2 italic">
                            情绪: {interaction.emotion}
                          </p>
                        )}
                      </div>
                    )
                  })}

                  {!studioService.isBeatComplete() && (
                    <button
                      onClick={nextRound}
                      disabled={isLoading}
                      className={`w-full py-3 rounded-lg font-medium transition-colors ${
                        isLoading
                          ? 'bg-stone-700 text-stone-500 cursor-not-allowed'
                          : 'bg-stone-800 text-stone-400 hover:bg-stone-700 hover:text-stone-200'
                      }`}
                    >
                      {isLoading ? '⏳ 思考中...' : '继续 →'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {directorHint && (
            <div className="px-6 py-3 bg-green-900/30 border-t border-green-700">
              <p className="text-green-400 text-center">{directorHint}</p>
            </div>
          )}

          <footer className="p-4 border-t border-stone-800 bg-stone-950">
            <div className="max-w-3xl mx-auto flex gap-3">
              <input
                type="text"
                placeholder="给方向/改镜头..."
                className="flex-1 px-4 py-2 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 placeholder-stone-500 focus:outline-none focus:border-stone-500"
              />
              <button className="px-6 py-2 bg-stone-700 text-stone-100 rounded-lg hover:bg-stone-600 transition-colors">
                发送
              </button>
            </div>
          </footer>
        </main>

        <aside className="w-72 border-l border-stone-800 bg-stone-950 overflow-auto">
          <div className="p-4">
            <h3 className="text-sm font-semibold text-stone-400 uppercase mb-3">导演监视器</h3>
            
            <div className="space-y-4">
              <div>
                <div className="text-stone-500 text-sm mb-2">当前镜头</div>
                <div className="px-3 py-2 bg-stone-800 rounded text-stone-200">
                  过肩 · 苏岑视角
                </div>
              </div>

              <div>
                <div className="text-stone-500 text-sm mb-2">偏航检测</div>
                <div className="flex items-center gap-2 text-green-400">
                  <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                  无偏航
                </div>
              </div>

              <div>
                <div className="text-stone-500 text-sm mb-2">张力评估</div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-stone-500 text-sm w-8">节奏</span>
                    <div className="flex-1 h-2 bg-stone-800 rounded">
                      <div className="w-4/5 h-full bg-stone-600 rounded"></div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-stone-500 text-sm w-8">互动</span>
                    <div className="flex-1 h-2 bg-stone-800 rounded">
                      <div className="w-3/5 h-full bg-stone-600 rounded"></div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-stone-500 text-sm mb-2">出口条件</div>
                <div className="space-y-1">
                  {exitConditions.map((condition, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={exitConditionProgress[index] >= 100}
                        readOnly
                        className="rounded"
                      />
                      <span className="text-stone-400 text-sm">{condition}</span>
                    </div>
                  ))}
                  {exitConditions.length === 0 && (
                    <p className="text-stone-500 text-sm">暂无出口条件</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function CharacterCard({
  name,
  level,
  energy,
  emotion
}: {
  name: string
  level: string
  energy: number
  emotion: string
}): JSX.Element {
  return (
    <div className="p-3 bg-stone-900 rounded-lg">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">🎭</span>
        <span className="font-medium text-stone-200">{name}</span>
        <span className="text-xs px-1.5 py-0.5 bg-stone-700 rounded text-stone-400">
          {level}
        </span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-stone-500">能量: {energy}%</span>
        <span className="text-stone-500">{emotion || '平静'}</span>
      </div>
    </div>
  )
}

export default Studio
