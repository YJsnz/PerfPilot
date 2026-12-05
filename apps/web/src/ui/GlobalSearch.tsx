import { useEffect, useMemo, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Activity, ArrowRight, Folder, Search, X } from 'lucide-react'

type Project = { id: string; name: string }
type TaskRecord = { id: string; project_id: string; status: string; goal_json: string; created_at: string }
type SearchResult =
  | { kind: 'project'; id: string; title: string; subtitle: string; project: Project }
  | { kind: 'task'; id: string; title: string; subtitle: string; task: TaskRecord }

function taskTitle(task: TaskRecord) {
  try {
    const goal = JSON.parse(task.goal_json || '{}')?.user_goal
    return typeof goal === 'string' && goal.trim() ? goal.trim() : '性能优化任务'
  } catch { return '性能优化任务' }
}

export default function GlobalSearch({ open, projects, tasks, onClose, onSelectProject, onSelectTask }: {
  open: boolean
  projects: Project[]
  tasks: TaskRecord[]
  onClose: () => void
  onSelectProject: (project: Project) => void
  onSelectTask: (task: TaskRecord) => void
}) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const results = useMemo<SearchResult[]>(() => {
    const normalized = query.trim().toLocaleLowerCase()
    const projectResults: SearchResult[] = projects
      .filter(project => !normalized || project.name.toLocaleLowerCase().includes(normalized))
      .map(project => ({ kind: 'project', id: `project-${project.id}`, title: project.name, subtitle: '本地项目', project }))
    const taskResults: SearchResult[] = tasks
      .map(task => ({ task, title: taskTitle(task) }))
      .filter(({ task, title }) => {
        if (!normalized) return true
        const project = projects.find(item => item.id === task.project_id)
        return `${title} ${task.status} ${project?.name || ''}`.toLocaleLowerCase().includes(normalized)
      })
      .map(({ task, title }) => ({ kind: 'task', id: `task-${task.id}`, title, subtitle: `${projects.find(item => item.id === task.project_id)?.name || '已删除项目'} · ${task.status.replaceAll('_', ' ')}`, task }))
    return [...projectResults, ...taskResults].slice(0, 12)
  }, [projects, query, tasks])

  useEffect(() => {
    if (open) { setQuery(''); setActiveIndex(0) }
  }, [open])
  useEffect(() => setActiveIndex(index => Math.min(index, Math.max(0, results.length - 1))), [results.length])

  function choose(result: SearchResult) {
    onClose()
    if (result.kind === 'project') onSelectProject(result.project)
    else onSelectTask(result.task)
  }

  const active = results[activeIndex]
  return <Dialog.Root open={open} onOpenChange={nextOpen => { if (!nextOpen) onClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="global-search-backdrop" />
      <Dialog.Content className="global-search-dialog" onOpenAutoFocus={event => {
        restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        event.preventDefault()
        inputRef.current?.focus()
      }} onCloseAutoFocus={event => {
        event.preventDefault()
        restoreFocusRef.current?.focus()
        restoreFocusRef.current = null
      }}>
        <Dialog.Title className="global-search-sr-only">搜索项目与任务</Dialog.Title>
        <Dialog.Description className="global-search-sr-only">搜索已导入的本地项目和任务记录。使用上下方向键选择，Enter 打开，Escape 关闭。</Dialog.Description>
        <div className="global-search-input-row">
          <Search size={19} aria-hidden="true"/>
          <input ref={inputRef} value={query} onChange={event => { setQuery(event.target.value); setActiveIndex(0) }} onKeyDown={event => {
            if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); setActiveIndex(index => (index + 1) % results.length) }
            else if (event.key === 'ArrowUp' && results.length) { event.preventDefault(); setActiveIndex(index => (index - 1 + results.length) % results.length) }
            else if (event.key === 'Enter' && active) { event.preventDefault(); choose(active) }
          }} placeholder="搜索项目名称、任务目标或状态…" aria-label="搜索项目与任务" aria-controls="global-search-results" aria-activedescendant={active?.id}/>
          <Dialog.Close asChild><button type="button" className="global-search-close" aria-label="关闭搜索"><X size={16}/></button></Dialog.Close>
        </div>
        <div className="global-search-hint"><span>项目</span><span>任务</span><kbd>↑ ↓ 选择</kbd><kbd>Enter 打开</kbd><kbd>Esc 关闭</kbd></div>
        <div id="global-search-results" className="global-search-results" role="listbox" aria-label="搜索结果">
          {results.map((result, index) => <button key={result.id} id={result.id} type="button" role="option" aria-selected={index === activeIndex} className={`global-search-result ${index === activeIndex ? 'active' : ''}`} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(result)}>
            <span className="global-search-result-icon">{result.kind === 'project' ? <Folder size={17}/> : <Activity size={17}/>}</span>
            <span className="global-search-result-copy"><b>{result.title}</b><small>{result.subtitle}</small></span>
            <ArrowRight size={15} aria-hidden="true"/>
          </button>)}
          {results.length === 0 && <div className="global-search-empty"><Search size={19}/><b>没有匹配结果</b><span>试试项目名、任务目标或任务状态。</span></div>}
        </div>
        <footer className="global-search-footer">仅搜索 PerfPilot 已导入的项目与本地任务记录</footer>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
