import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { memoryService } from '@/services/memory-service'
import type { CharacterMemory, CharacterRelationship } from '@shared/types'

interface Character {
  id: string
  name: string
  level: string
}

interface GraphNode {
  id: string
  name: string
  type: 'character' | 'memory' | 'tag'
  x: number
  y: number
  memoryType?: 'working' | 'pending' | 'archived'
  clarity?: string
  characterId?: string
}

interface GraphLink {
  source: string
  target: string
  type: 'memory_of' | 'relationship' | 'tagged'
  weight?: number
}

function MemoryGraph(): JSX.Element {
  const { projectId } = useParams()
  const [characters, setCharacters] = useState<Character[]>([])
  const [memories, setMemories] = useState<{
    working: CharacterMemory[]
    pending: CharacterMemory[]
    archived: CharacterMemory[]
  }>({ working: [], pending: [], archived: [] })
  const [relationships, setRelationships] = useState<CharacterRelationship[]>([])
  const [nodes, setNodes] = useState<GraphNode[]>([])
  const [links, setLinks] = useState<GraphLink[]>([])
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | 'working' | 'pending' | 'archived'>('all')

  useEffect(() => {
    if (projectId) {
      loadData(projectId)
    }
  }, [projectId, activeFilter])

  const loadData = useCallback(async (projectId: string) => {
    const [chars, rels] = await Promise.all([
      window.api.db.query(
        'SELECT id, name, level FROM characters WHERE project_id = ?',
        [projectId]
      ),
      window.api.db.query(
        'SELECT id, from_character_id, to_character_id, attitude, weight FROM character_relationships WHERE project_id = ?',
        [projectId]
      )
    ])

    setCharacters(chars as Character[])
    setRelationships(rels as CharacterRelationship[])

    const allMemories: CharacterMemory[] = []
    for (const char of chars as Character[]) {
      memoryService.setCharacterId(char.id)
      const { working, pending, archived } = await memoryService.getAllMemories()
      
      const filteredWorking = activeFilter === 'all' || activeFilter === 'working' ? working : []
      const filteredPending = activeFilter === 'all' || activeFilter === 'pending' ? pending : []
      const filteredArchived = activeFilter === 'all' || activeFilter === 'archived' ? archived : []
      
      allMemories.push(...filteredWorking, ...filteredPending, ...filteredArchived)
    }

    setMemories({
      working: allMemories.filter(m => m.type === 'working'),
      pending: allMemories.filter(m => m.type === 'pending'),
      archived: allMemories.filter(m => m.type === 'archived')
    })
  }, [activeFilter])

  useEffect(() => {
    buildGraph()
  }, [characters, memories, relationships])

  const buildGraph = () => {
    const newNodes: GraphNode[] = []
    const newLinks: GraphLink[] = []
    const tagSet = new Set<string>()

    const charY = 100
    const memoriesY = 250
    const archivedY = 400

    characters.forEach((char, index) => {
      newNodes.push({
        id: `char-${char.id}`,
        name: char.name,
        type: 'character',
        x: 100 + (index * 150),
        y: charY,
        characterId: char.id
      })
    })

    const allMemories = [...memories.working, ...memories.pending, ...memories.archived]
    const memoriesPerRow = 4

    allMemories.forEach((memory, index) => {
      const row = Math.floor(index / memoriesPerRow)
      const col = index % memoriesPerRow
      const baseY = memory.type === 'archived' ? archivedY : 
                   memory.type === 'pending' ? memoriesY : memoriesY
      
      newNodes.push({
        id: `mem-${memory.id}`,
        name: memory.content.substring(0, 20) + (memory.content.length > 20 ? '...' : ''),
        type: 'memory',
        x: 80 + (col * 180),
        y: baseY + (row * 100),
        memoryType: memory.type,
        clarity: memory.clarity,
        characterId: memory.characterId
      })

      newLinks.push({
        source: `char-${memory.characterId}`,
        target: `mem-${memory.id}`,
        type: 'memory_of'
      })

      if (memory.tags) {
        memory.tags.forEach(tag => {
          tagSet.add(tag)
          const tagNodeId = `tag-${tag}`
          if (!newNodes.find(n => n.id === tagNodeId)) {
            newNodes.push({
              id: tagNodeId,
              name: tag,
              type: 'tag',
              x: 600 + Array.from(tagSet).indexOf(tag) * 80,
              y: 450
            })
          }
          newLinks.push({
            source: `mem-${memory.id}`,
            target: tagNodeId,
            type: 'tagged'
          })
        })
      }
    })

    relationships.forEach(rel => {
      newLinks.push({
        source: `char-${rel.fromCharacterId}`,
        target: `char-${rel.toCharacterId}`,
        type: 'relationship',
        weight: rel.weight
      })
    })

    setNodes(newNodes)
    setLinks(newLinks)
  }

  const getNodeColor = (node: GraphNode): string => {
    if (node.type === 'character') return '#3b82f6'
    if (node.type === 'memory') {
      if (node.memoryType === 'working') return '#22c55e'
      if (node.memoryType === 'pending') return '#f59e0b'
      return '#6b7280'
    }
    return '#8b5cf6'
  }

  const getNodeSize = (node: GraphNode): number => {
    if (node.type === 'character') return 40
    if (node.type === 'memory') {
      if (node.clarity === 'vivid') return 28
      if (node.clarity === 'faded') return 22
      return 16
    }
    return 20
  }

  const getLinkColor = (link: GraphLink): string => {
    if (link.type === 'memory_of') return '#22c55e40'
    if (link.type === 'relationship') return '#3b82f660'
    return '#8b5cf640'
  }

  const handleNodeClick = (node: GraphNode) => {
    setSelectedNode(node)
  }

  const getSelectedDetails = () => {
    if (!selectedNode) return null

    if (selectedNode.type === 'memory') {
      const memory = [...memories.working, ...memories.pending, ...memories.archived].find(
        m => m.id === selectedNode.id.replace('mem-', '')
      )
      if (memory) {
        return {
          title: '记忆详情',
          content: memory.content,
          meta: [
            { label: '类型', value: memory.type === 'working' ? '工作记忆' : memory.type === 'pending' ? '待处理' : '归档' },
            { label: '清晰度', value: memory.clarity === 'vivid' ? '清晰' : memory.clarity === 'faded' ? '模糊' : '压抑' },
            { label: '来源', value: memory.sourceBeatId ? `Beat ${memory.sourceBeatId}` : '未知' },
            { label: '创建时间', value: new Date(memory.createdAt).toLocaleString('zh-CN') }
          ]
        }
      }
    }

    if (selectedNode.type === 'character') {
      const char = characters.find(c => c.id === selectedNode.id.replace('char-', ''))
      if (char) {
        return {
          title: '角色信息',
          content: char.name,
          meta: [
            { label: '等级', value: char.level }
          ]
        }
      }
    }

    return null
  }

  const filteredNodes = nodes.filter(node => {
    if (!searchQuery) return true
    return node.name.toLowerCase().includes(searchQuery.toLowerCase())
  })

  const filteredLinks = links.filter(link => 
    filteredNodes.some(n => n.id === link.source) && 
    filteredNodes.some(n => n.id === link.target)
  )

  return (
    <div className="h-full flex flex-col bg-stone-950">
      <header className="flex items-center justify-between px-6 py-3 border-b border-stone-800 bg-stone-900">
        <div>
          <h1 className="text-xl font-semibold text-stone-100">🧠 记忆图谱</h1>
          <p className="text-sm text-stone-500">探索角色记忆与关系网络</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex gap-2">
            {(['all', 'working', 'pending', 'archived'] as const).map(filter => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  activeFilter === filter
                    ? 'bg-stone-700 text-stone-100'
                    : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                }`}
              >
                {filter === 'all' ? '全部' : filter === 'working' ? '工作记忆' : filter === 'pending' ? '待处理' : '归档'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="flex-1 flex">
        <main className="flex-1 overflow-auto p-6">
          <div className="relative" style={{ minHeight: '600px' }}>
            <svg width="100%" height="600" className="border border-stone-800 rounded-lg bg-stone-900">
              <defs>
                <marker
                  id="arrowhead-memory"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="#22c55e" />
                </marker>
                <marker
                  id="arrowhead-relation"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
                </marker>
              </defs>

              {filteredLinks.map((link, index) => {
                const source = filteredNodes.find(n => n.id === link.source)
                const target = filteredNodes.find(n => n.id === link.target)
                if (!source || !target) return null

                const midX = (source.x + target.x) / 2
                const midY = (source.y + target.y) / 2

                return (
                  <g key={index}>
                    {link.type === 'relationship' ? (
                      <path
                        d={`M ${source.x} ${source.y} Q ${midX} ${midY - 30} ${target.x} ${target.y}`}
                        fill="none"
                        stroke={getLinkColor(link)}
                        strokeWidth={link.weight ? link.weight * 3 : 2}
                        markerEnd="url(#arrowhead-relation)"
                      />
                    ) : (
                      <line
                        x1={source.x}
                        y1={source.y}
                        x2={target.x}
                        y2={target.y}
                        stroke={getLinkColor(link)}
                        strokeWidth={link.type === 'memory_of' ? 2 : 1.5}
                        markerEnd={link.type === 'memory_of' ? 'url(#arrowhead-memory)' : undefined}
                        strokeDasharray={link.type === 'tagged' ? '5,5' : undefined}
                      />
                    )}
                  </g>
                )
              })}

              {filteredNodes.map((node) => {
                const isSelected = selectedNode?.id === node.id
                return (
                  <g
                    key={node.id}
                    onClick={() => handleNodeClick(node)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={getNodeSize(node) + (isSelected ? 5 : 0)}
                      fill={getNodeColor(node)}
                      opacity={isSelected ? 1 : 0.8}
                      className="transition-all duration-200"
                    />
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={getNodeSize(node) * 0.6}
                      fill="rgba(0,0,0,0.3)"
                    />
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      fill="white"
                      fontSize="10"
                      fontWeight="500"
                    >
                      {node.type === 'character' ? node.name.charAt(0) : '●'}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + getNodeSize(node) + 16}
                      textAnchor="middle"
                      fill="#a8a29e"
                      fontSize="11"
                    >
                      {node.name}
                    </text>
                  </g>
                )
              })}
            </svg>

            <div className="mt-4 flex items-center justify-center gap-6">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                <span className="text-stone-400 text-sm">角色</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-green-500"></div>
                <span className="text-stone-400 text-sm">工作记忆</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-amber-500"></div>
                <span className="text-stone-400 text-sm">待处理</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-stone-500"></div>
                <span className="text-stone-400 text-sm">归档</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-purple-500"></div>
                <span className="text-stone-400 text-sm">标签</span>
              </div>
            </div>
          </div>
        </main>

        <aside className="w-80 border-l border-stone-800 bg-stone-900 overflow-auto">
          <div className="p-4">
            <div className="mb-4">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索节点..."
                className="w-full px-3 py-2 bg-stone-800 border border-stone-700 rounded-lg text-stone-100 placeholder-stone-500 focus:outline-none focus:border-stone-500 text-sm"
              />
            </div>

            {selectedNode ? (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-stone-200">选中节点</h3>
                <div className="p-4 bg-stone-800 rounded-lg">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: getNodeColor(selectedNode) }}
                    >
                      <span className="text-white font-bold">
                        {selectedNode.type === 'character' ? selectedNode.name.charAt(0) : '●'}
                      </span>
                    </div>
                    <div>
                      <div className="font-medium text-stone-100">{selectedNode.name}</div>
                      <div className="text-xs text-stone-500">
                        {selectedNode.type === 'character' ? '角色' : 
                         selectedNode.type === 'memory' ? '记忆' : '标签'}
                      </div>
                    </div>
                  </div>

                  {getSelectedDetails() && (
                    <>
                      <div className="text-stone-300 text-sm mb-3">
                        {getSelectedDetails()!.content}
                      </div>
                      <div className="space-y-2">
                        {getSelectedDetails()!.meta.map((item, index) => (
                          <div key={index} className="flex justify-between text-sm">
                            <span className="text-stone-500">{item.label}</span>
                            <span className="text-stone-300">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center text-stone-500 py-12">
                <div className="text-4xl mb-4">👆</div>
                <p>点击图谱中的节点查看详情</p>
              </div>
            )}

            <div className="mt-6">
              <h3 className="text-sm font-semibold text-stone-400 uppercase mb-3">统计信息</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">角色数量</span>
                  <span className="text-stone-300">{characters.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">工作记忆</span>
                  <span className="text-green-400">{memories.working.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">待处理</span>
                  <span className="text-amber-400">{memories.pending.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">归档记忆</span>
                  <span className="text-stone-400">{memories.archived.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-stone-500">关系数量</span>
                  <span className="text-blue-400">{relationships.length}</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default MemoryGraph
