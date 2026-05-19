import { Outlet, useLocation } from 'react-router-dom'

const NAV_ITEMS = [
  { path: '/home', label: '首页', icon: '🏠' },
  { path: '/writers-room', label: '编剧会', icon: '💬' },
  { path: '/memory-graph', label: '记忆图谱', icon: '🧠' },
  { path: '/archive', label: '存稿', icon: '📚' },
  { path: '/character', label: '角色', icon: '🎭' },
  { path: '/settings', label: '设置', icon: '⚙️' }
]

function Layout(): JSX.Element {
  const location = useLocation()

  const isStudio = location.pathname.startsWith('/studio')

  if (isStudio) {
    return <Outlet />
  }

  return (
    <div className="h-full flex flex-col bg-stone-950 text-stone-100">
      <header className="flex items-center justify-between px-6 py-3 border-b border-stone-800 bg-stone-900">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-semibold text-stone-100">🎬 涌现叙事系统</h1>
        </div>
        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              className={`px-4 py-2 rounded-lg transition-colors ${
                location.pathname === item.path
                  ? 'bg-stone-700 text-stone-100'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
              }`}
            >
              <span className="mr-2">{item.icon}</span>
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  )
}

export default Layout
