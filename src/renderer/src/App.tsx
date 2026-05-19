import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Studio from './pages/Studio'
import WritersRoom from './pages/WritersRoom'
import Archive from './pages/Archive'
import Character from './pages/Character'
import MemoryGraph from './pages/MemoryGraph'
import Settings from './pages/Settings'
import Layout from './components/Layout'

function App(): JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/home" replace />} />
          <Route path="home" element={<Home />} />
          <Route path="studio/:projectId/:beatId?" element={<Studio />} />
          <Route path="writers-room/:projectId?" element={<WritersRoom />} />
          <Route path="archive/:projectId?" element={<Archive />} />
          <Route path="character/:projectId?" element={<Character />} />
          <Route path="memory-graph/:projectId?" element={<MemoryGraph />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default App
