import { useParams } from 'react-router-dom'

function Archive(): JSX.Element {
  const { projectId } = useParams()

  return (
    <div className="h-full flex items-center justify-center text-stone-400">
      <div className="text-center">
        <div className="text-6xl mb-4">📚</div>
        <h2 className="text-2xl font-semibold text-stone-200 mb-2">存稿</h2>
        <p className="text-stone-500">
          {projectId ? '查看已保存的章节' : '请先选择一个项目'}
        </p>
      </div>
    </div>
  )
}

export default Archive
