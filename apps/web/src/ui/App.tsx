import { Fragment, KeyboardEvent, lazy, ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Blocks, BookOpenText, BrainCircuit, FileArchive, FileBox, FileChartColumn, FileCode, FileTerminal, FileVideo, FolderKanban, FolderSearch, Gpu, House, Network, Settings, type LucideIcon, Activity, ArrowDownToLine, ArrowLeft, ArrowRight, Braces, Check, ChevronDown, Circle, CircleHelp, CirclePlus, Cpu, File, FileCode2, FileJson2, FileText, Folder, FolderOpen, Gauge, GitBranch, HardDrive, Image as ImageIcon, LayoutDashboard, Library, MemoryStick, PanelLeft, Plus, ScanSearch, Search, Settings2, ShieldCheck, Sparkles, TerminalSquare, Timer, Trash2, TriangleAlert, Workflow, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import OptimizationWorkbench from './OptimizationWorkbench'
import SettingsCenter, { type AgentMemory, type ModelCapabilityProbe, type SettingsCapabilities } from './SettingsCenter'
import GlobalSearch from './GlobalSearch'
import DestructiveConfirmationDialog from './primitives/DestructiveConfirmationDialog'
const ExecutionTargetSelect = lazy(() => import('./ExecutionTargetSelect'))
const HighlightedCode = lazy(() => import('./HighlightedCode'))

const API = 'http://127.0.0.1:8765/api'
const SEARCH_SHORTCUT_LABEL = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
type Project = { id: string; name: string; source: string; created_at: string }
type ProjectFileNode = { name: string; path: string; directory: boolean; children: ProjectFileNode[] }
type ProjectFilePreview = { path: string; content: string; language: string; bytes: number }
type PendingConfirmation = { title: string; description: string; confirmLabel: string; onConfirm: () => void | Promise<void> }

function SkillHubPanel({ skills, query, onQueryChange, onActivate, onInstall, onConfigure }: {
  skills: any[]
  query: string
  onQueryChange: (value: string) => void
  onActivate: (id: string) => void
  onInstall: (id: string, installed: boolean) => Promise<void>
  onConfigure: () => void
}) {
  const [collection, setCollection] = useState('推荐')
  const [category, setCategory] = useState('全部分类')
  const [selected, setSelected] = useState<any>(null)
  const [busy, setBusy] = useState('')
  const categories = ['全部分类', ...Array.from(new Set(skills.map(skill => skill.category || '项目分析')))]
  const installedCount = skills.filter(skill => skill.installed).length
  const featured = skills.filter(skill => skill.featured)
  const filtered = skills.filter(skill => {
    const matchesQuery = `${skill.id} ${skill.name} ${skill.description || ''} ${(skill.tags || []).join(' ')}`.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (category === '全部分类' || skill.category === category) && (collection !== '已安装' || skill.installed) && (collection !== '推荐' || skill.featured || (!skills.some(item => item.featured) && skill.kind === 'guided'))
  })
  async function install(skill: any, installed: boolean) {
    setBusy(skill.id)
    try { await onInstall(skill.id, installed); if (selected?.id === skill.id) setSelected({ ...skill, installed, enabled: installed }); }
    finally { setBusy('') }
  }
  const iconFor = (group: string) => {
    const Icon = skillIcons[group] ?? Blocks
    return <Icon size={20} strokeWidth={1.8} aria-hidden="true"/>
  }
  return <div className="skill-store">
    <header className="skill-store-hero"><div className="skill-store-orbit"/><div className="skill-store-hero-copy"><span className="skill-store-kicker"><Library size={14}/> PERF PILOT · SKILL STORE</span><h1>给每类性能问题，<em>配一位专家。</em></h1><p>发现可组合的分析能力，让 Agent 基于项目代码和实测证据推进优化。</p><div className="skill-store-stats"><span><b>{skills.length}</b> 项技能</span><i/><span><b>{installedCount}</b> 已安装</span><i/><span><b>{categories.length - 1}</b> 个方向</span></div></div><div className="skill-store-orbit-core"><Sparkles size={24}/><span>SKILLS<br/>FOR PERFORMANCE</span></div></header>
    <div className="skill-store-toolbar"><div className="skill-store-tabs">{['推荐', '全部技能', '已安装'].map(tab => <button key={tab} className={collection === tab ? 'active' : ''} onClick={() => setCollection(tab)}>{tab}{tab === '已安装' && <small>{installedCount}</small>}</button>)}</div><label className="skill-store-search"><Search size={16}/><input value={query} onChange={event => onQueryChange(event.target.value)} placeholder="搜索名称、能力或标签"/><kbd>{SEARCH_SHORTCUT_LABEL}</kbd></label></div>
    <div className="skill-store-categories">{categories.map(item => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
    {collection === '推荐' && !query && category === '全部分类' && featured.length > 0 && <section className="skill-featured"><div className="skill-section-heading"><div><span>为你精选</span><h2>从真实工程工作流开始</h2></div><small>FEATURED SKILLS</small></div><div className="skill-featured-grid">{featured.slice(0, 3).map(skill => <button key={skill.id} onClick={() => setSelected(skill)} className="skill-featured-card"><span className="skill-feature-icon">{iconFor(skill.category)}</span><span className="skill-feature-copy"><b>{skill.name}</b><small>{skill.category} · {skill.installed ? '已在本机' : '一键安装'}</small></span><ArrowRight size={16}/></button>)}</div></section>}
    <div className="skill-store-content">
      <section className="skill-store-main">
        <div className="skill-section-heading"><div><span>{collection === '推荐' ? '探索技能' : collection}</span><h2>{category === '全部分类' ? '技能目录' : category}</h2></div><small>{filtered.length} 项</small></div>
        <div className="skill-store-grid">
          {filtered.map(skill => <article key={skill.id} className={`skill-store-card ${selected?.id === skill.id ? 'selected' : ''}`}>
            <button type="button" className="skill-card-select" aria-pressed={selected?.id === skill.id} onClick={() => setSelected(skill)}>
              <span className="skill-card-top"><span className="skill-card-icon">{iconFor(skill.category)}</span><span className={`skill-card-state ${skill.installed ? 'installed' : ''}`}>{skill.installed ? (skill.enabled ? '已启用' : '已安装') : skill.available ? '可安装' : '待配置'}</span></span>
              <span className="skill-card-title"><span role="heading" aria-level={3}>{skill.name}</span>{skill.featured && <span>推荐</span>}</span>
              <span className="skill-card-description">{skill.description}</span>
              <span className="skill-card-tags"><span>{skill.category}</span>{(skill.tags || []).slice(0, 2).map((tag: string) => <span key={tag}>{tag}</span>)}</span>
            </button>
            <footer><small>{skill.kind === 'tool' ? (skill.tools?.length ? `本机工具 · ${skill.tools.join(', ')}` : '本机项目分析') : 'Agent 引导式分析'} · v{skill.version}</small><button onClick={() => skill.installed ? onActivate(skill.id) : skill.available ? void install(skill, true) : onConfigure()} disabled={busy === skill.id || (!skill.installed && !skill.available && !skill.missing_tools?.includes('模型 Provider 配置'))}>{busy === skill.id ? '处理中…' : skill.installed ? '打开' : skill.available ? '安装' : '配置'}</button></footer>
            {skill.missing_tools?.length > 0 && <div className="skill-card-warning"><TriangleAlert size={13}/>{skill.missing_tools.includes('模型 Provider 配置') ? '先在设置中配置模型服务' : `缺少本机依赖：${skill.missing_tools.join(', ')}`}</div>}
          </article>)}
        </div>
        {filtered.length === 0 && <div className="skill-store-empty"><Library size={22}/><b>没有找到匹配技能</b><span>试试其他关键词或切换分类。</span></div>}
      </section>
      <aside className="skill-store-detail">{selected ? <><button className="skill-detail-close" onClick={() => setSelected(null)}><X size={15}/></button><span className="skill-detail-icon">{iconFor(selected.category)}</span><small className="skill-store-kicker">{selected.category} · v{selected.version}</small><h2>{selected.name}</h2><p>{selected.description}</p><div className="skill-detail-divider"/><b>能力标签</b><div className="skill-card-tags">{(selected.tags || []).map((tag: string) => <span key={tag}>{tag}</span>)}</div><b>运行方式</b><p>{selected.kind === 'tool' ? `调用本机能力：${selected.tools?.join(', ') || '项目扫描'}` : selected.id === 'rag_research_assistant' ? '调用项目联网检索，把公开技术文档收录进当前项目知识库，再让 Agent 结合项目证据总结。' : '由 Agent 结合项目文件与实验数据进行分析；输出会区分代码证据与推测。此分析技能不会声称执行代码。'}</p>{selected.preconditions?.length > 0 && <><b>适用条件</b><ul>{selected.preconditions.map((item: string) => <li key={item}>{item.replaceAll('_', ' ')}</li>)}</ul></>}<div className="skill-detail-actions">{selected.installed ? <><button className="skill-detail-primary" onClick={() => onActivate(selected.id)}>打开工作流<ArrowRight size={15}/></button><button className="skill-detail-remove" onClick={() => void install(selected, false)} disabled={busy === selected.id}>{busy === selected.id ? '处理中…' : '卸载'}</button></> : <button className="skill-detail-primary" onClick={() => selected.available ? void install(selected, true) : onConfigure()} disabled={busy === selected.id || (!selected.available && !selected.missing_tools?.includes('模型 Provider 配置'))}>{busy === selected.id ? '正在安装…' : selected.available ? '安装技能' : '配置模型服务'}<ArrowRight size={15}/></button>}</div></> : <div className="skill-detail-placeholder"><Library size={24}/><b>技能详情</b><span>选择技能，查看运行方式、适用条件与安装状态。</span></div>}</aside></div>
  </div>
}

type SkillSuggestion = { skill_id: string; eligible: boolean; missing_tools: string[]; missing_preconditions: string[] }
type Task = { id: string; status: string; skill_suggestions: SkillSuggestion[] }
type TaskRecord = { id: string; project_id: string; status: string; goal_json: string; created_at: string }
type EventItem = { type: string; payload: any; created_at: string }
type OptimizationState = { status: 'queued' | 'running' | 'pausing' | 'paused' | 'complete' | 'failed' | 'cancelled'; stage: string; pause_requested?: boolean; resume_stage?: string; iteration: number; max_iterations: number; samples_per_candidate?: number; warmup_runs?: number; no_improvement: number; baseline_median?: number | null; best_median: number | null; best_improvement_percent?: number; metric?: string; metric_label?: string; objective?: string; stop_reason?: string | null; cancel_requested?: boolean; error?: string | null; execution_target?: string; iterations: { iteration: number; title: string; summary: string; technique?: string | null; hypothesis?: string; execution_trace?: { step: string; tool: string; status: string; detail?: string }[]; status: string; median: number | null; improvement_percent: number | null; correctness_status: string; constraint_status?: string; changed_files: string[]; unified_diff?: string }[] }
type ExecutionTargetInfo = { selected: string; recommended: string; rationale: string; confidence: string; evidence: string[]; capabilities: { gpu_available: boolean; cuda_compiler: boolean; cuda_kernels: number; gpu_framework: boolean; languages: string[] }; options: { id: string; label: string; description: string }[] }
type KnowledgeSource = { id: string; query: string; title: string; url: string; domain: string; snippet: string; fetched_at: string }
type ChatMessage = { id: number; role: 'user' | 'assistant'; content: string; meta?: Record<string, any>; created_at: string }
type PatchProposal = { title: string; summary: string; unified_diff: string; changed_files: string[]; technique?: string | null; knowledge_sources?: { title: string; url: string }[]; execution_target?: string }
type CpuStrategyHypothesis = { category: string; title: string; status: 'inferred'; confidence: string; source: string; evidence: { file: string; line: number; function: string; calls: number; self_seconds: number; cumulative_seconds: number; nested_loop_depth: number; call_names: string[]; array_framework_imports: string[] }; options: string[]; validation: string; falsifier: string; expected_speedup: null }
type CpuProfile = { status: string; profiled_entrypoint?: string; hotspots: { file: string; line: number; function: string; calls: number; self_seconds: number; cumulative_seconds: number }[]; tottime_hotspots?: CpuProfile['hotspots']; target_functions?: CpuProfile['hotspots']; strategy_hypotheses?: CpuStrategyHypothesis[] }
type MemoryProfile = { status?: string; metric_status: string; source?: string; peak_traced_bytes?: number | null; current_traced_bytes?: number | null; live_allocation_sites?: { file: string; line: number; live_bytes: number; live_blocks: number }[]; scope_note?: string; summary?: string }
type GpuDiagnosis = { route: string; recommendation: string; alternatives: string[]; risks: string[]; evidence: string[] }
type CudaRun = { status: string; source: string; tool?: 'memcheck' | 'racecheck' | 'initcheck' | 'synccheck'; note?: string; compile?: any; check?: any; memcheck?: any }
type OptimizationSpec = { schema_version: number; user_goal: string; primary_metric: string; objective: 'minimize' | 'maximize'; secondary_objectives: string[]; objective_weights: Record<string, number>; allowed_techniques: string[]; hard_constraints: { preserve_functional_output: boolean; accuracy_tolerance: number | null; max_memory_mb: number | null; max_runtime_ms: number | null }; correctness: { mode: 'match_baseline_output' | 'exit_code'; tolerance: number | null }; requested_execution_target: 'auto' | 'cpu' | 'gpu' | 'other'; workload: { description?: string }; experiment_budget: { candidate_iterations: number; samples_per_candidate: number; warmup_runs: number; adaptive_extra_samples: number; adaptive_cv_threshold_percent: number }; confirmed: boolean; confirmed_at?: string | null; needs_review: boolean; parse_note: string }
type DiagnosticHypothesis = { category: string; title: string; confidence: string; evidence: string[]; validation: string[]; prerequisites: string[]; falsifiers: string[]; expected_benefit: string; engineering_cost: string; risks: string[]; evidence_level: string }
type ProjectProfile = { languages: string[]; frameworks: { name: string; signal: string }[]; build_systems: { name: string; manifest: string }[]; dependencies: { python_imports: string[]; declared: string[] }; workload_assets: { models: string[]; media_or_samples: string[] }; workload_hypothesis?: string | null; host_capabilities?: { tools: Record<string, boolean>; gpu_devices: string[]; gpu_backends: string[]; cuda_version?: string | null; evidence_level: string } }
type RequirementProgress = { items: { key: string; label: string; complete: boolean; detail: string }[]; completed: number; total: number; percent: number; build_ready: boolean; optimization_spec: OptimizationSpec; selected_entrypoint?: string; entrypoint_candidates: { path: string; reason: string; confidence: string }[]; analysis_summary: { summary: string; analysis_complete: boolean; languages: string[]; config_files: string[]; text_file_count: number; readmes: { path: string; excerpt: string }[]; project_profile?: ProjectProfile; diagnostics?: { project_type: string; project_type_confidence: string; primary_hypothesis: DiagnosticHypothesis; hypotheses: DiagnosticHypothesis[]; recommended_next_step: string; measured: boolean; tool_readiness?: { status: 'ready' | 'partial' | 'unavailable'; available_count: number; required_count: number; evidence_level: string; note: string; tools: { id: string; available: boolean; unavailable_reason?: string | null }[] } } } }

async function api(path: string, init?: RequestInit) {
  const response = await fetch(`${API}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
  return data
}

function buildProjectTree(files: string[], directories: string[] = []): ProjectFileNode[] {
  const root: ProjectFileNode[] = []
  const index = new Map<string, ProjectFileNode>()
  const insert = (path: string, directory: boolean) => {
    const parts = path.replaceAll('\\', '/').split('/').filter(Boolean)
    let siblings = root
    let parentPath = ''
    parts.forEach((name, position) => {
      const currentPath = parentPath ? `${parentPath}/${name}` : name
      const isDirectory = directory || position < parts.length - 1
      let node = index.get(currentPath)
      if (!node) {
        node = { name, path: currentPath, directory: isDirectory, children: [] }
        index.set(currentPath, node)
        siblings.push(node)
      } else if (isDirectory) node.directory = true
      siblings = node.children
      parentPath = currentPath
    })
  }
  directories.forEach(path => insert(path, true))
  files.forEach(path => insert(path, false))
  const sort = (nodes: ProjectFileNode[]) => {
    nodes.sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
    nodes.forEach(node => sort(node.children))
  }
  sort(root)
  return root
}

function containsCudaSource(nodes: ProjectFileNode[]): boolean {
  return nodes.some(node => node.directory ? containsCudaSource(node.children) : /\.(cu|cuh)$/i.test(node.path))
}

function collectCudaSources(nodes: ProjectFileNode[]): string[] {
  return nodes.flatMap(node => node.directory ? collectCudaSources(node.children) : /\.cu$/i.test(node.path) ? [node.path] : [])
}

function containsOnnxVideoProject(nodes: ProjectFileNode[]): boolean {
  const paths: string[] = []
  const visit = (items: ProjectFileNode[]) => items.forEach(node => node.directory ? visit(node.children) : paths.push(node.path.toLowerCase()))
  visit(nodes)
  return paths.some(path => path.startsWith('model/') && path.endsWith('.onnx')) &&
    paths.some(path => path.startsWith('media/') && /\.(mp4|avi|mov|mkv)$/.test(path)) &&
    paths.includes('src/main.py')
}

const skillIcons: Record<string, LucideIcon> = {
  '项目分析': FolderSearch, 'CPU 优化': Cpu, 'GPU 与 CUDA': Gpu,
  '内存与数据': MemoryStick, '內存與数据': MemoryStick, '并行与流水线': Workflow,
  '算法与数据结构': Network, '工程质量': ShieldCheck, '模型推理': BrainCircuit,
  '知识检索': BookOpenText,
}

const fileKinds: [string[], LucideIcon, string][] = [
  [['py', 'pyi', 'sh', 'bat', 'ps1'], FileTerminal, 'script'],
  [['js', 'jsx', 'ts', 'tsx'], FileCode, 'web'],
  [['cu', 'cuh'], Gpu, 'gpu'],
  [['c', 'h', 'cpp', 'cc', 'hpp', 'rs'], FileCode2, 'code'],
  [['json', 'jsonc'], FileJson2, 'json'],
  [['toml', 'yaml', 'yml', 'xml'], Braces, 'config'],
  [['md', 'rst'], BookOpenText, 'docs'],
  [['txt', 'log'], FileText, 'text'],
  [['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'pgm', 'bmp'], ImageIcon, 'image'],
  [['mp4', 'mov', 'avi', 'mkv', 'webm'], FileVideo, 'video'],
  [['onnx', 'pt', 'pth', 'engine', 'safetensors'], FileBox, 'model'],
  [['csv', 'parquet', 'xlsx'], FileChartColumn, 'data'],
  [['zip', 'tar', 'gz', '7z'], FileArchive, 'archive'],
]

// Move only the inner rim. Content stays still while the light direction changes.
function reflectGlass(event: React.PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
  const surface = event.target.closest<HTMLElement>('.topbar,.agent-composer,.chat-compose,.rail-icon,.chat-suggestions button,.skill-store-toolbar,.optimizer-workflow-nav,.optimizer-context-strip,.cuda-lab-actions,.module-actions,.skill-detail-actions,.tools-disclosure')
  if (!surface || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const rect = surface.getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width
  const y = (event.clientY - rect.top) / rect.height
  surface.style.setProperty('--rim-x', (2 - x * 4).toFixed(1) + 'px')
  surface.style.setProperty('--rim-y', (2 - y * 4).toFixed(1) + 'px')
}

function TrialValue({ label, value, unit, best = false }: {
  label: string; value?: number | null; unit: string; best?: boolean
}) {
  const number = value != null && Number.isFinite(value) ? value.toFixed(3) : null
  return <div className={`trial-value${best && number ? ' trial-best' : ''}`}>
    <small>{label}</small>
    {number ? <><b key={number} style={{ fontSize: `min(32px, ${165 / number.length}cqi)` }}>{number}</b>
      {unit && <span>{unit}</span>}</> : <span>{best ? '—' : '待采集'}</span>}
  </div>
}

function ProjectFileIcon({ name }: { name: string }) {
  const extension = name.split('.').pop()?.toLowerCase() || ''
  const [, Icon, kind] = fileKinds.find(([extensions]) => extensions.includes(extension)) ?? [[], File, 'default']
  return <Icon className={`file-icon-${kind}`} size={16} strokeWidth={1.8} aria-hidden="true"/>
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([])
  const [projectTrees, setProjectTrees] = useState<Record<string, ProjectFileNode[]>>({})
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({})
  const [expandedProjectDirs, setExpandedProjectDirs] = useState<Record<string, boolean>>({})
  const [fileEditorOpen, setFileEditorOpen] = useState(false)
  const [selectedFilePath, setSelectedFilePath] = useState('')
  const [filePreview, setFilePreview] = useState<ProjectFilePreview | null>(null)
  const [filePreviewBusy, setFilePreviewBusy] = useState(false)
  const [filePreviewError, setFilePreviewError] = useState('')
  const [taskRecords, setTaskRecords] = useState<TaskRecord[]>([])
  const [environment, setEnvironment] = useState<any>(null)
  const [agentStatus, setAgentStatus] = useState<{ provider: string; model: string; configured: boolean } | null>(null)
  const [projectId, setProjectId] = useState('')
  const [goal, setGoal] = useState('')
  const [task, setTask] = useState<Task | null>(null)
  const [workspaceStarted, setWorkspaceStarted] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [progress, setProgress] = useState<RequirementProgress | null>(null)
  const [optimizationSpecDirty, setOptimizationSpecDirty] = useState(false)
  const [chatDraft, setChatDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendingLabel, setSendingLabel] = useState('Agent 正在整理信息')
  const [events, setEvents] = useState<EventItem[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null)
  const [showImport, setShowImport] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState<SettingsCapabilities | null>(null)
  const [agentMemories, setAgentMemories] = useState<AgentMemory[]>([])
  const [zipFile, setZipFile] = useState<File | null>(null)
  const [folderFiles, setFolderFiles] = useState<File[]>([])
  const [folderName, setFolderName] = useState('')
  const [importBusy, setImportBusy] = useState(false)
  const [apiKeyDraft, setApiKeyDraft] = useState('')
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [modelProbe, setModelProbe] = useState<ModelCapabilityProbe | null>(null)
  const [shadowEvalBusy, setShadowEvalBusy] = useState(false)
  const [baselineCommand, setBaselineCommand] = useState('["python", "main.py"]')
  const [candidateCommand, setCandidateCommand] = useState('["python", "optimized.py"]')
  const [buildCommand, setBuildCommand] = useState('')
  const [testCommand, setTestCommand] = useState('')
  const [measureRuns, setMeasureRuns] = useState(5)
  const [runTimeoutSeconds, setRunTimeoutSeconds] = useState(60)
  const [isolationBackend, setIsolationBackend] = useState<'process_copy' | 'wsl_bubblewrap'>('process_copy')
  const [isolationBackends, setIsolationBackends] = useState<any[]>([])
  const [maxCpuSeconds, setMaxCpuSeconds] = useState(0)
  const [maxOutputMb, setMaxOutputMb] = useState(0)
  const [maxProcessRssMb, setMaxProcessRssMb] = useState(0)
  const [maxProcessTreeCpuSeconds, setMaxProcessTreeCpuSeconds] = useState(0)
  const [maxProcessTreeRssMb, setMaxProcessTreeRssMb] = useState(0)
  const [maxWorkingTreeMb, setMaxWorkingTreeMb] = useState(0)
  const [maxProcessCount, setMaxProcessCount] = useState(0)
  const [runMetric, setRunMetric] = useState<'total_runtime_ms' | 'startup_time_ms' | 'latency_ms' | 'throughput' | 'io_requests_per_second' | 'read_bytes' | 'write_bytes' | 'stdout_numeric' | 'peak_memory_mb' | 'peak_vram_gb' | 'vision_fps'>('total_runtime_ms')
  const [runMetricLabel, setRunMetricLabel] = useState('端到端运行时间')
  const [readinessMarker, setReadinessMarker] = useState('')
  const [runObjective, setRunObjective] = useState<'minimize' | 'maximize'>('minimize')
  const [verificationType, setVerificationType] = useState<'match_baseline_output' | 'exit_code'>('match_baseline_output')
  const [configSaved, setConfigSaved] = useState(false)
  const [buildApproved, setBuildApproved] = useState(false)
  const [executionApproved, setExecutionApproved] = useState(false)
  const [runResult, setRunResult] = useState<any>(null)
  const [optimization, setOptimization] = useState<OptimizationState | null>(null)
  const [executionTargetInfo, setExecutionTargetInfo] = useState<ExecutionTargetInfo | null>(null)
  const [selectedExecutionTarget, setSelectedExecutionTarget] = useState('cpu')
  const [knowledgeSources, setKnowledgeSources] = useState<KnowledgeSource[]>([])
  const [knowledgeQuery, setKnowledgeQuery] = useState('')
  const [knowledgeBusy, setKnowledgeBusy] = useState(false)
  const [knowledgeMessage, setKnowledgeMessage] = useState('')
  const [experimentHistory, setExperimentHistory] = useState<any[]>([])
  const [runnerBusy, setRunnerBusy] = useState(false)
  const [patchProposal, setPatchProposal] = useState<PatchProposal | null>(null)
  const [patchStatus, setPatchStatus] = useState<'none' | 'proposed' | 'applied'>('none')
  const [patchBusy, setPatchBusy] = useState(false)
  const [projectExportBusy, setProjectExportBusy] = useState(false)
  const [projectExportMessage, setProjectExportMessage] = useState('')
  const [visionPreviewBusy, setVisionPreviewBusy] = useState(false)
  const [visionPreviewUrl, setVisionPreviewUrl] = useState('')
  const [visionPreviewMessage, setVisionPreviewMessage] = useState('')
  const [cpuProfile, setCpuProfile] = useState<CpuProfile | null>(null)
  const [memoryProfile, setMemoryProfile] = useState<MemoryProfile | null>(null)
  const [gpuDiagnosis, setGpuDiagnosis] = useState<GpuDiagnosis | null>(null)
  const [cudaSource, setCudaSource] = useState('')
  const [cudaExtraSources, setCudaExtraSources] = useState('')
  const [cudaSanitizer, setCudaSanitizer] = useState<'memcheck' | 'racecheck' | 'initcheck' | 'synccheck'>('memcheck')
  const [cudaKernelFilter, setCudaKernelFilter] = useState('')
  const [cudaProfile, setCudaProfile] = useState<any>(null)
  const [cudaRun, setCudaRun] = useState<CudaRun | null>(null)
  const [systemProfile, setSystemProfile] = useState<any>(null)
  const [agentPlan, setAgentPlan] = useState<any>(null)
  const [planBusy, setPlanBusy] = useState(false)
  const [skills, setSkills] = useState<any[]>([])
  const [skillQuery, setSkillQuery] = useState('')
  const [skillPickerOpen, setSkillPickerOpen] = useState(false)
  const [skillPickerQuery, setSkillPickerQuery] = useState('')
  const [skillPickerIndex, setSkillPickerIndex] = useState(0)
  const [skillPickerTarget, setSkillPickerTarget] = useState<'agent' | 'goal'>('agent')
  const agentComposerRef = useRef<HTMLTextAreaElement | null>(null)
  const [activeRail, setActiveRail] = useState('总览')
  const railRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const rail = railRef.current
    const selected = rail?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!rail || !selected) return
    const align = () => {
      rail.style.setProperty('--selection-y', selected.offsetTop + 'px')
      rail.style.setProperty('--selection-size', selected.offsetHeight + 'px')
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(rail)
    observer.observe(selected)
    return () => observer.disconnect()
  }, [activeRail])

  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const transition = pageRef.current?.animate?.(
      [{ opacity: .65, translate: '0 6px' }, { opacity: 1, translate: '0 0' }],
      { duration: 210, easing: 'cubic-bezier(.2,.75,.25,1)' }
    )
    return () => transition?.cancel()
  }, [activeRail])
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 960px)').matches)
  const [treeVisible, setTreeVisible] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const [toolsExpanded, setToolsExpanded] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 960px)')
    const resize = () => { setCompact(media.matches); setDrawer(false) }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  const [optimizationTab, selectTool] = useState('计划')
  function setOptimizationTab(tab: string) { setToolsExpanded(true); selectTool(tab) }
  const specDialog = useRef<HTMLDialogElement>(null)
  const conversationEndRef = useRef<HTMLDivElement | null>(null)
  const folderInputRef = useRef<HTMLInputElement | null>(null)
  const restoredTaskRef = useRef(false)
  const knowledgeReloadedRef = useRef(false)
  const eventsPollAtRef = useRef(0)
  const agentReplyStartedAtRef = useRef(0)
  const activeTaskRef = useRef(task)
  const patchStatusRef = useRef(patchStatus)
  const confirmationReturnFocusRef = useRef<HTMLElement | null>(null)
  const confirmationBusyRef = useRef(false)
  activeTaskRef.current = task
  patchStatusRef.current = patchStatus

  async function loadProjectTree(id: string) {
    try {
      const result = await api(`/projects/${id}/files`)
      setProjectTrees(current => ({ ...current, [id]: buildProjectTree(result.files || [], result.directories || []) }))
      setExpandedProjects(current => ({ ...current, [id]: true }))
      setExpandedProjectDirs(current => {
        const next = { ...current }
        for (const path of result.directories || []) next[`${id}:${path}`] = true
        return next
      })
    } catch (e) { setError(`无法读取项目目录：${String(e)}`) }
  }

  function toggleProject(id: string) {
    const expanded = !expandedProjects[id]
    setExpandedProjects(current => ({ ...current, [id]: expanded }))
    if (expanded && !projectTrees[id]) void loadProjectTree(id)
  }

  async function openProjectFile(project: Project, path: string) {
    setSelectedFilePath(`${project.id}:${path}`)
    setFileEditorOpen(true); setFilePreviewBusy(true); setFilePreviewError(''); setFilePreview(null)
    try {
      const result = await api(`/projects/${project.id}/file?path=${encodeURIComponent(path)}`)
      setFilePreview(result)
    } catch (e) { setFilePreviewError(String(e)) } finally { setFilePreviewBusy(false) }
  }

  function renderProjectNodes(project: Project, nodes: ProjectFileNode[], depth = 1): ReactNode {
    return nodes.map(node => {
      const expanded = expandedProjectDirs[`${project.id}:${node.path}`] !== false
      if (node.directory) return <Fragment key={`${project.id}:${node.path}`}><button className="project-file-row directory" aria-expanded={expanded} style={{ paddingLeft: `${14 + depth * 13}px` }} onClick={() => setExpandedProjectDirs(current => ({ ...current, [`${project.id}:${node.path}`]: !expanded }))}>{expanded ? <ChevronDown size={12}/> : <ArrowRight size={12}/>}<Folder size={14}/><span>{node.name}</span></button>{expanded && renderProjectNodes(project, node.children, depth + 1)}</Fragment>
      return <button className={`project-file-row file ${selectedFilePath === `${project.id}:${node.path}` ? 'active' : ''}`} aria-current={selectedFilePath === `${project.id}:${node.path}` ? 'page' : undefined} key={`${project.id}:${node.path}`} style={{ paddingLeft: `${29 + depth * 13}px` }} onClick={() => void openProjectFile(project, node.path)}><ProjectFileIcon name={node.name}/><span>{node.name}</span></button>
    })
  }

  async function refresh() {
    try {
      const [p, e, a, s, t, isolation] = await Promise.all([api('/projects'), api('/environment'), api('/agent/status'), api('/skills'), api('/tasks'), api('/runner/isolation')])
      setProjects(p.projects)
      setTaskRecords(t.tasks || [])
      setEnvironment(e)
      setAgentStatus(a)
      setSkills(s.skills || [])
      setIsolationBackends(isolation.backends || [])
      const currentProjectId = projectId || p.projects[0]?.id
      if (!projectId && p.projects[0]) setProjectId(p.projects[0].id)
      if (currentProjectId && !projectTrees[currentProjectId]) void loadProjectTree(currentProjectId)
      if (!restoredTaskRef.current) {
        restoredTaskRef.current = true
        const savedTaskId = window.localStorage.getItem('perfpilot.activeTaskId')
        const savedTask = savedTaskId ? t.tasks?.find((record: TaskRecord) => record.id === savedTaskId) : null
        if (savedTask) void openTask(savedTask)
      }
    } catch (e) { setError(`无法连接 PerfPilot 本地服务。请先启动 API：${String(e)}`) }
  }
  useEffect(() => { void refresh() }, [])
  useEffect(() => {
    function handleGlobalSearchShortcut(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (globalSearchOpen) { event.preventDefault(); setGlobalSearchOpen(false); return }
        if (showImport || showSettings || fileEditorOpen) return
        event.preventDefault()
        const skillSearch = document.querySelector<HTMLInputElement>('.skill-store-search input')
        if (skillSearch) { skillSearch.focus(); skillSearch.select(); return }
        setGlobalSearchOpen(open => !open)
      }
    }
    window.addEventListener('keydown', handleGlobalSearchShortcut)
    return () => window.removeEventListener('keydown', handleGlobalSearchShortcut)
  }, [fileEditorOpen, globalSearchOpen, showImport, showSettings])
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    conversationEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'end' })
  }, [messages, sending])
  useEffect(() => {
    function closeTopmostOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (globalSearchOpen) { setGlobalSearchOpen(false); return }
      if (skillPickerOpen) { setSkillPickerOpen(false); return }
      if (fileEditorOpen) { setFileEditorOpen(false); return }
      if (showSettings) { setShowSettings(false); return }
      if (showImport && !importBusy) setShowImport(false)
    }
    window.addEventListener('keydown', closeTopmostOnEscape)
    return () => window.removeEventListener('keydown', closeTopmostOnEscape)
  }, [globalSearchOpen, skillPickerOpen, fileEditorOpen, showSettings, showImport, importBusy])
  useEffect(() => {
    setVisionPreviewUrl(''); setVisionPreviewMessage('')
    if (!task) return
    let active = true
    const previewUrl = `${API}/tasks/${task.id}/preview`
    void fetch(previewUrl, { method: 'HEAD' }).then(response => {
      if (!active || !response.ok) return
      setVisionPreviewUrl(previewUrl)
      setVisionPreviewMessage('已载入当前代码对应的已保存预览。')
    }).catch(() => {})
    return () => { active = false }
  }, [task?.id])
  useEffect(() => {
    if (!task || !optimization || !['queued', 'running', 'pausing'].includes(optimization.status)) return
    let active = true
    const poll = async () => {
      try {
        const result = await api(`/tasks/${task.id}/optimization`)
        if (!active || !result.optimization) return
        setOptimization(result.optimization)
        if (Date.now() - eventsPollAtRef.current >= 3000) {
          eventsPollAtRef.current = Date.now()
          const eventResult = await api(`/tasks/${task.id}/events`)
          if (active) setEvents(eventResult.events || [])
        }
        if (!knowledgeReloadedRef.current && !['queued', 'knowledge_search'].includes(result.optimization.stage)) {
          knowledgeReloadedRef.current = true
          const knowledge = await api(`/tasks/${task.id}/knowledge`)
          if (active) setKnowledgeSources(knowledge.documents || [])
        }
        if (['complete', 'failed', 'cancelled'].includes(result.optimization.status)) {
          const [patchResult, profileResult, memoryProfileResult, experimentResult, eventResult, knowledgeResult] = await Promise.all([
            api(`/tasks/${task.id}/patch`), api(`/tasks/${task.id}/profile/cpu`), api(`/tasks/${task.id}/profile/memory`),
            api(`/tasks/${task.id}/experiments`), api(`/tasks/${task.id}/events`), api(`/tasks/${task.id}/knowledge`)
          ])
          if (!active) return
          setPatchProposal(patchResult.proposal || null); setPatchStatus(patchResult.status || 'none')
          setCpuProfile(profileResult.profile || null); setMemoryProfile(memoryProfileResult.profile || null); setExperimentHistory(experimentResult.experiments || [])
          setEvents(eventResult.events || []); setKnowledgeSources(knowledgeResult.documents || [])
          eventsPollAtRef.current = Date.now()
        }
      } catch (e) { if (active) setError(String(e)) }
    }
    const timer = window.setInterval(() => void poll(), 900)
    void poll()
    return () => { active = false; window.clearInterval(timer) }
  }, [task?.id, optimization?.status])

  useEffect(() => {
    if (!task || !sending || !agentReplyStartedAtRef.current) return
    let active = true
    const pollAgentActivity = async () => {
      try {
        const result = await api(`/tasks/${task.id}/events`)
        if (!active) return
        const nextEvents = result.events || []
        setEvents(nextEvents)
        const started = [...nextEvents].reverse().find((event: EventItem) =>
          event.type === 'agent_response_started' && new Date(event.created_at).getTime() >= agentReplyStartedAtRef.current)
        if (!started) return
        const operationId = started.payload?.operation_id
        const finished = nextEvents.some((event: EventItem) =>
          ['agent_response_completed', 'agent_response_failed'].includes(event.type) &&
          event.payload?.operation_id === operationId)
        setSendingLabel(finished ? '回复已生成，正在同步对话' : '已接收需求，正在整理项目证据并生成回复')
      } catch { /* the original request owns its visible error state */ }
    }
    const timer = window.setInterval(() => void pollAgentActivity(), 900)
    void pollAgentActivity()
    return () => { active = false; window.clearInterval(timer) }
  }, [task?.id, sending])

  function selectProject(id: string) {
    if (id === projectId) return
    setProjectId(id); setTask(null); setGoal(''); setMessages([]); setProgress(null); setOptimizationSpecDirty(false); setEvents([])
    setWorkspaceStarted(false); setActiveRail('总览'); setBuildApproved(false); setExecutionApproved(false); setConfigSaved(false); setRunResult(null); setOptimization(null)
    setIsolationBackend('process_copy')
    setMaxProcessCount(0)
    setExecutionTargetInfo(null); setSelectedExecutionTarget('cpu'); setKnowledgeSources([]); setKnowledgeQuery(''); setKnowledgeMessage(''); knowledgeReloadedRef.current = false
      setPatchProposal(null); setPatchStatus('none'); setCpuProfile(null); setMemoryProfile(null); setGpuDiagnosis(null); setCudaRun(null); setCudaProfile(null); setSystemProfile(null); setAgentPlan(null); setExperimentHistory([])
    setBaselineCommand('["python", "main.py"]'); setCandidateCommand('["python", "optimized.py"]'); setBuildCommand(''); setTestCommand('')
    setCudaSource(''); setCudaExtraSources(''); setCudaKernelFilter(''); setCudaRun(null); setCudaProfile(null)
    window.localStorage.removeItem('perfpilot.activeTaskId')
    if (!projectTrees[id]) void loadProjectTree(id)
  }

  function deleteProject(project: Project) {
    confirmationReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPendingConfirmation({
      title: `删除项目“${project.name}”？`,
      description: '这会移除 PerfPilot 保存的项目副本、关联任务记录与候选文件。原始导入目录不会被修改。此操作不可撤销。',
      confirmLabel: '删除项目',
      onConfirm: () => performDeleteProject(project),
    })
  }

  async function performDeleteProject(project: Project) {
    setError('')
    try {
      await api(`/projects/${project.id}`, { method: 'DELETE' })
      const remainingProjects = projects.filter(item => item.id !== project.id)
      setProjects(remainingProjects)
      setTaskRecords(records => records.filter(record => record.project_id !== project.id))
      if (projectId === project.id) {
        if (remainingProjects[0]) selectProject(remainingProjects[0].id)
        else { setProjectId(''); startNewTask() }
      }
    } catch (e) { setError(`删除项目失败：${String(e)}`) }
  }

  function startNewTask() {
    setTask(null); setGoal(''); setMessages([]); setProgress(null); setOptimizationSpecDirty(false); setEvents([])
    setWorkspaceStarted(false); setActiveRail('总览'); setBuildApproved(false); setExecutionApproved(false); setConfigSaved(false); setRunResult(null); setOptimization(null)
    setIsolationBackend('process_copy')
    setMaxProcessCount(0)
    setExecutionTargetInfo(null); setSelectedExecutionTarget('cpu'); setKnowledgeSources([]); setKnowledgeQuery(''); setKnowledgeMessage(''); knowledgeReloadedRef.current = false
    setPatchProposal(null); setPatchStatus('none'); setCpuProfile(null); setMemoryProfile(null); setGpuDiagnosis(null); setCudaRun(null); setCudaProfile(null); setSystemProfile(null); setAgentPlan(null); setExperimentHistory([])
    window.localStorage.removeItem('perfpilot.activeTaskId')
  }

  async function createTask(initialGoal = goal, destination = '总览') {
    setError(''); setBusy(true)
    try {
      let selected = projectId
      if (!selected) {
        setShowImport(true); setBusy(false); return
      }
      const rawGoal = initialGoal.trim()
      const slashCommand = rawGoal.match(/^\/([\w-]+)(?:\s+([\s\S]*))?$/)
      const slashSkill = slashCommand ? skills.find(skill => skill.id === slashCommand[1]) : null
      if (slashCommand && !slashSkill) throw new Error(`没有找到 Skill：${slashCommand[1]}`)
      if (slashSkill && (!slashSkill.installed || !slashSkill.enabled)) throw new Error(`请先在 SkillHub 安装并启用「${slashSkill.name}」。`)
      if (slashSkill && !slashSkill.available) throw new Error(`「${slashSkill.name}」当前不可用：${slashSkill.missing_tools?.join(', ') || '请检查配置'}`)
      const taskRequirement = slashSkill
        ? `启用 Skill「${slashSkill.name}」\n\n${slashSkill.prompt || `${slashSkill.description} 请结合当前项目证据给出分析，并明确工具调用的前置条件。`}\n\n本次具体需求：${slashCommand?.[2]?.trim() || '请根据当前项目执行此技能的分析流程。'}`
        : initialGoal
      const displayGoal = slashSkill ? `${slashSkill.name}${slashCommand?.[2]?.trim() ? `：${slashCommand[2].trim()}` : ' · 分析当前项目'}` : initialGoal
      const skillDestination: Record<string, string> = { project_structure_analysis: '项目中心', cpu_hotspot_analysis: '全面优化', gpu_migration_assessment: '全面优化', cuda_correctness_debug: '全面优化', cuda_kernel_profiling: '全面优化', pipeline_profiling: '全面优化' }
      const taskDestination = slashSkill ? skillDestination[slashSkill.id] || destination : destination
      const createdTask = await api('/tasks', { method: 'POST', body: JSON.stringify({ project_id: selected, text: taskRequirement }) })
      setTask(createdTask)
      setGoal(displayGoal)
      window.localStorage.setItem('perfpilot.activeTaskId', createdTask.id)
      setMessages(createdTask.messages || [])
      setProgress(createdTask.progress || null)
      setOptimizationSpecDirty(false)
      setPatchProposal(null); setPatchStatus('none'); setWorkspaceStarted(false); setActiveRail(taskDestination); setExperimentHistory([]); setBuildApproved(false); setExecutionApproved(false); setOptimization(null)
      if (slashSkill?.id === 'cpu_hotspot_analysis') setOptimizationTab('CPU 分析')
      if (slashSkill?.id === 'gpu_migration_assessment' || slashSkill?.id === 'pipeline_profiling') setOptimizationTab('GPU 分析')
      if (slashSkill?.id === 'cuda_correctness_debug' || slashSkill?.id === 'cuda_kernel_profiling') setOptimizationTab('CUDA 工具')
      setExecutionTargetInfo(null); setSelectedExecutionTarget('cpu'); setKnowledgeSources([]); setKnowledgeMessage(''); knowledgeReloadedRef.current = false
      setCpuProfile(null); setMemoryProfile(null); setGpuDiagnosis(null); setCudaRun(null); setCudaProfile(null); setSystemProfile(null); setAgentPlan(null)
      const log = await api(`/tasks/${createdTask.id}/events`)
      setEvents(log.events)
      if (taskDestination === 'CUDA 优化台') {
        const targetResult = await api(`/tasks/${createdTask.id}/execution-target`, { method: 'POST', body: JSON.stringify({ target: 'gpu' }) })
        setExecutionTargetInfo(targetResult.execution_target || null); setSelectedExecutionTarget('gpu')
      }
      if (slashSkill?.id === 'rag_research_assistant') {
        const query = `${projects.find(item => item.id === selected)?.name || ''} ${slashCommand?.[2] || displayGoal} performance optimization official documentation`.trim()
        setKnowledgeBusy(true); setKnowledgeMessage('正在为当前项目检索公开技术文档…')
        try {
          const searchResult = await api(`/tasks/${createdTask.id}/knowledge/search`, { method: 'POST', body: JSON.stringify({ query, network_approved: true }) })
          setKnowledgeSources(searchResult.matches || searchResult.documents || []); setKnowledgeQuery(query)
          setKnowledgeMessage(`检索到 ${searchResult.result_count} 条结果，已收录 ${searchResult.document_count} 份文档。`)
          const followup = await api(`/tasks/${createdTask.id}/messages`, { method: 'POST', body: JSON.stringify({ message: `使用「技术资料检索助手」总结刚刚联网收录的资料。检索主题：${query}。请列出来源链接、与项目的关联、源码证据和仍需实验验证的建议。` }) })
          setMessages(current => [...current, { id: Date.now(), role: 'user', content: '检索并总结当前项目相关技术资料', created_at: new Date().toISOString() }, followup.assistant_message])
          setProgress(followup.progress)
          setOptimizationSpecDirty(false)
        } catch (knowledgeError) { setKnowledgeMessage(`检索失败：${String(knowledgeError)}`) }
        finally { setKnowledgeBusy(false) }
      }
      const taskIndex = await api('/tasks'); setTaskRecords(taskIndex.tasks || [])
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }

  async function openTask(record: TaskRecord) {
    setError(''); setBusy(true)
    try {
      const [conversation, eventLog, configResult, patchResult, profileResult, memoryProfileResult, diagnosisResult, cudaResult, cudaProfileResult, systemProfileResult, planResult, experimentResult, optimizationResult, targetResult, knowledgeResult] = await Promise.all([
        api(`/tasks/${record.id}/conversation`), api(`/tasks/${record.id}/events`), api(`/tasks/${record.id}/run-config`),
        api(`/tasks/${record.id}/patch`), api(`/tasks/${record.id}/profile/cpu`), api(`/tasks/${record.id}/profile/memory`), api(`/tasks/${record.id}/diagnosis/gpu`),
        api(`/tasks/${record.id}/cuda/sanitize`), api(`/tasks/${record.id}/cuda/profile`), api(`/tasks/${record.id}/system/profile`),
        api(`/tasks/${record.id}/agent/plan`), api(`/tasks/${record.id}/experiments`), api(`/tasks/${record.id}/optimization`),
        api(`/tasks/${record.id}/execution-target`), api(`/tasks/${record.id}/knowledge`)
      ])
      const goalSpec = JSON.parse(record.goal_json || '{}')
      window.localStorage.setItem('perfpilot.activeTaskId', record.id)
      const config = configResult.config || {}
      setTask({ id: record.id, status: record.status, skill_suggestions: [] })
      setProjectId(record.project_id); setGoal(goalSpec.user_goal || '')
      setMessages(conversation.messages || []); setProgress(conversation.progress || null); setOptimizationSpecDirty(false); setEvents(eventLog.events || [])
      setWorkspaceStarted(record.status !== 'UNDERSTANDING'); setActiveRail('总览')
      setExecutionApproved(false)
      setBuildApproved(false)
      setBaselineCommand(JSON.stringify(config.baseline_command || ['python', 'main.py']))
      setCandidateCommand(JSON.stringify(config.candidate_command || config.baseline_command || ['python', 'main.py']))
      setBuildCommand(config.build_command?.length ? JSON.stringify(config.build_command) : '')
      setTestCommand(config.test_command?.length ? JSON.stringify(config.test_command) : '')
      setRunTimeoutSeconds(config.timeout_seconds || 60)
      setReadinessMarker(config.readiness_marker || '')
      setIsolationBackend(config.isolation_backend === 'wsl_bubblewrap' ? 'wsl_bubblewrap' : 'process_copy')
      setMaxCpuSeconds(config.resource_limits?.max_cpu_seconds || 0)
      setMaxOutputMb(config.resource_limits?.max_output_mb || 0)
      setMaxProcessRssMb(config.resource_limits?.max_rss_mb || 0)
      setMaxProcessTreeCpuSeconds(config.resource_limits?.max_process_tree_cpu_seconds || 0)
      setMaxProcessTreeRssMb(config.resource_limits?.max_process_tree_rss_mb || 0)
      setMaxWorkingTreeMb(config.resource_limits?.max_working_tree_mb || 0)
      setMaxProcessCount(config.resource_limits?.max_process_count || 0)
      setMeasureRuns(config.measure_runs || 10); setConfigSaved(Boolean(config.baseline_command && config.candidate_command && (config.metric !== 'startup_time_ms' || config.readiness_marker)))
      setRunMetric(config.metric === 'startup_time_ms' ? 'startup_time_ms' : config.metric === 'latency_ms' ? 'latency_ms' : config.metric === 'throughput' ? 'throughput' : config.metric === 'io_requests_per_second' ? 'io_requests_per_second' : config.metric === 'read_bytes' ? 'read_bytes' : config.metric === 'write_bytes' ? 'write_bytes' : config.metric === 'stdout_numeric' ? 'stdout_numeric' : config.metric === 'peak_memory_mb' ? 'peak_memory_mb' : config.metric === 'peak_vram_gb' ? 'peak_vram_gb' : config.metric === 'vision_fps' ? 'vision_fps' : 'total_runtime_ms')
      setRunMetricLabel(config.metric_label || (config.metric === 'startup_time_ms' ? '启动至就绪时间（ms）' : config.metric === 'latency_ms' ? '请求级 P95 延迟（ms）' : config.metric === 'throughput' ? '吞吐量（items/s）' : config.metric === 'io_requests_per_second' ? 'I/O 请求吞吐（requests/s）' : config.metric === 'read_bytes' ? '进程读取字节' : config.metric === 'write_bytes' ? '进程写入字节' : config.metric === 'stdout_numeric' ? '程序输出指标' : config.metric === 'peak_memory_mb' ? '进程峰值 RSS' : config.metric === 'peak_vram_gb' ? '进程峰值显存' : config.metric === 'vision_fps' ? '视觉项目 FPS' : '端到端运行时间'))
      setRunObjective(config.objective === 'maximize' ? 'maximize' : 'minimize')
      setVerificationType(config.verification_type === 'exit_code' ? 'exit_code' : 'match_baseline_output')
      setPatchProposal(patchResult.proposal || null); setPatchStatus(patchResult.status || 'none')
      setCpuProfile(profileResult.profile || null); setMemoryProfile(memoryProfileResult.profile || null); setGpuDiagnosis(diagnosisResult.diagnosis || null); setCudaRun(cudaResult.result || null); setCudaProfile(cudaProfileResult.profile || null)
      setSystemProfile(systemProfileResult.profile || null); setAgentPlan(planResult.plan || null)
      setExperimentHistory(experimentResult.experiments || []); setOptimization(optimizationResult.optimization || null)
      setExecutionTargetInfo(targetResult.execution_target || null); setSelectedExecutionTarget(targetResult.execution_target?.selected || targetResult.execution_target?.recommended || 'cpu')
      setKnowledgeSources(knowledgeResult.documents || []); setKnowledgeMessage(''); knowledgeReloadedRef.current = false
      setRunResult(null)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }

  async function sendAgentMessage(text = chatDraft, entrypoint?: string) {
    if (!task || !text.trim() || sending) return
    const rawText = text.trim()
    const memoryCommand = rawText.match(/^记住(?:(?:到|在)(?:本)?项目)?[：:]\s*([\s\S]+)$/)
    if (memoryCommand) {
      const scope = /^(?:记住到项目|记住在项目|记住到本项目|记住在本项目)[：:]/.test(rawText) ? 'project' : 'global'
      setSending(true); setSendingLabel('正在保存 Agent 记忆'); setError(''); setChatDraft('')
      try {
        const result = await api(`/tasks/${task.id}/memories`, { method: 'POST', body: JSON.stringify({ scope, content: memoryCommand[1], command: rawText }) })
        setMessages(current => [...current, result.user_message, result.assistant_message])
        setAgentMemories(current => [result.memory, ...current.filter(memory => memory.id !== result.memory.id)])
      } catch (e) { setError(String(e)); setChatDraft(rawText) } finally { setSending(false) }
      return
    }
    const slashCommand = rawText.match(/^\/([\w-]+)(?:\s+([\s\S]*))?$/)
    let messageText = rawText
    if (slashCommand) {
      const selectedSkill = skills.find(skill => skill.id === slashCommand[1])
      if (!selectedSkill) { setError(`没有找到 Skill：${slashCommand[1]}`); return }
      if (!selectedSkill.installed || !selectedSkill.enabled) { setError(`请先在 SkillHub 安装并启用「${selectedSkill.name}」。`); return }
      if (!selectedSkill.available) { setError(`「${selectedSkill.name}」当前不可用：${selectedSkill.missing_tools?.join(', ') || '请检查配置'}`); return }
      if (selectedSkill.kind === 'tool' && selectedSkill.id !== 'rag_research_assistant') {
        setChatDraft(slashCommand[2] || ''); setSkillPickerOpen(false); activateSkill(selectedSkill.id, slashCommand[2] || ''); return
      }
      if (selectedSkill.id === 'rag_research_assistant') {
        setChatDraft(''); setSkillPickerOpen(false); activateSkill(selectedSkill.id, slashCommand[2] || ''); return
      }
      const request = slashCommand[2]?.trim() || '请根据当前项目直接执行此技能的分析流程。'
      messageText = `启用 Skill「${selectedSkill.name}」\n\n${selectedSkill.prompt}\n\n本次具体需求：${request}`
    }
    agentReplyStartedAtRef.current = Date.now()
    setSending(true); setSendingLabel('Agent 正在分析需求与验证条件'); setError(''); setChatDraft(''); setSkillPickerOpen(false)
    try {
      const result = await api(`/tasks/${task.id}/messages`, { method: 'POST', body: JSON.stringify({ message: messageText, entrypoint }) })
      setMessages(current => [...current, { id: Date.now(), role: 'user', content: messageText, created_at: new Date().toISOString() }, result.assistant_message])
      setProgress(result.progress)
      setOptimizationSpecDirty(false)
    } catch (e) { setError(String(e)); setChatDraft(rawText) } finally { agentReplyStartedAtRef.current = 0; setSending(false) }
  }

  const slashSkills = skills.filter(skill => skill.installed && skill.enabled && skill.available &&
    `${skill.id} ${skill.name} ${skill.description || ''} ${(skill.tags || []).join(' ')}`.toLowerCase().includes(skillPickerQuery.toLowerCase()))

  function selectSlashSkill(skill: any) {
    const command = `/${skill.id} `
    if (skillPickerTarget === 'agent') setChatDraft(command)
    else setGoal(command)
    setSkillPickerOpen(false); setSkillPickerQuery(''); setSkillPickerIndex(0)
    if (skillPickerTarget === 'agent') requestAnimationFrame(() => {
      agentComposerRef.current?.focus(); agentComposerRef.current?.setSelectionRange(command.length, command.length)
    })
  }

  function updateSlashDraft(value: string, target: 'agent' | 'goal') {
    if (target === 'agent') setChatDraft(value)
    else setGoal(value)
    const command = value.match(/^\/([^\s/]*)$/)
    setSkillPickerTarget(target); setSkillPickerOpen(Boolean(command)); setSkillPickerQuery(command?.[1] || ''); setSkillPickerIndex(0)
  }

  function onSlashComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, target: 'agent' | 'goal', submit: () => void) {
    const pickerActive = skillPickerOpen && skillPickerTarget === target
    if (pickerActive && slashSkills.length && event.key === 'ArrowDown') { event.preventDefault(); setSkillPickerIndex(index => (index + 1) % Math.min(8, slashSkills.length)); return }
    if (pickerActive && slashSkills.length && event.key === 'ArrowUp') { event.preventDefault(); setSkillPickerIndex(index => (index - 1 + Math.min(8, slashSkills.length)) % Math.min(8, slashSkills.length)); return }
    if (pickerActive && event.key === 'Escape') { event.preventDefault(); setSkillPickerOpen(false); return }
    if (pickerActive && event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (slashSkills[skillPickerIndex]) selectSlashSkill(slashSkills[skillPickerIndex])
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit() }
  }

  function onAgentComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) { onSlashComposerKeyDown(event, 'agent', () => void sendAgentMessage()) }
  function onGoalComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) { onSlashComposerKeyDown(event, 'goal', () => void createTask()) }

  function renderSlashSkillMenu(target: 'agent' | 'goal') {
    if (!skillPickerOpen || skillPickerTarget !== target) return null
    return <div className="slash-skill-menu" role="listbox" aria-label="选择已安装 Skill"><div className="slash-skill-menu-head"><span><Library size={14}/>可用 Skills</span><kbd>↑ ↓ 选择 · Enter 确认 · Esc 关闭</kbd></div>{slashSkills.slice(0, 8).map((skill, index) => <button key={skill.id} role="option" aria-selected={index === skillPickerIndex} className={index === skillPickerIndex ? 'selected' : ''} onMouseDown={event => event.preventDefault()} onClick={() => selectSlashSkill(skill)}><span className="slash-skill-icon"><Sparkles size={14}/></span><span className="slash-skill-copy"><b>{skill.name}</b><small>{skill.category} · {skill.description}</small></span><code>/{skill.id}</code></button>)}{slashSkills.length === 0 && <div className="slash-skill-empty">没有匹配的已启用技能。可以先去 SkillHub 安装。</div>}</div>
  }

  function updateOptimizationSpec(patch: Partial<OptimizationSpec>) {
    setProgress(current => current?.optimization_spec
      ? { ...current, optimization_spec: { ...current.optimization_spec, ...patch } }
      : current)
    setOptimizationSpecDirty(true)
  }

  function changePrimaryMetric(metric: string) {
    const maximize = metric === 'fps' || metric === 'throughput' || metric === 'io_requests_per_second' || metric === 'accuracy'
    const secondaryObjectives = progress?.optimization_spec.secondary_objectives.filter(item => item !== metric) || []
    updateOptimizationSpec({ primary_metric: metric, objective: maximize ? 'maximize' : 'minimize', secondary_objectives: secondaryObjectives, objective_weights: Object.fromEntries(secondaryObjectives.map(item => [item, progress?.optimization_spec.objective_weights[item] ?? 1])) })
  }

  function changeSecondaryObjective(metric: string, enabled: boolean) {
    const spec = progress?.optimization_spec
    if (!spec) return
    const secondaryObjectives = enabled ? [...new Set([...spec.secondary_objectives, metric])] : spec.secondary_objectives.filter(item => item !== metric)
    updateOptimizationSpec({ secondary_objectives: secondaryObjectives, objective_weights: Object.fromEntries(secondaryObjectives.map(item => [item, spec.objective_weights[item] ?? 1])) })
  }

  async function confirmOptimizationSpec() {
    if (!task || !progress?.optimization_spec || sending) return
    setSending(true); setSendingLabel('正在确认优化目标与执行路线'); setError('')
    try {
      const result = await api(`/tasks/${task.id}/optimization-spec`, {
        method: 'POST', body: JSON.stringify(progress.optimization_spec)
      })
      setProgress(result.progress)
      setMeasureRuns(result.progress.optimization_spec.experiment_budget.samples_per_candidate)
      setOptimizationSpecDirty(false)
      specDialog.current?.close()
      const targetResult = result.execution_target || await api(`/tasks/${task.id}/execution-target`)
      setExecutionTargetInfo(targetResult.execution_target || targetResult)
      setSelectedExecutionTarget(targetResult.execution_target?.selected || targetResult.selected || 'cpu')
      const taskIndex = await api('/tasks'); setTaskRecords(taskIndex.tasks || [])
    } catch (e) { setError(`保存优化目标失败：${String(e)}`) }
    finally { setSending(false) }
  }

  async function startBuild() {
    if (!task || !progress?.build_ready || optimizationSpecDirty) return
    setSending(true); setSendingLabel('正在准备隔离工作区'); setError('')
    try {
      const result = await api(`/tasks/${task.id}/start-build`, { method: 'POST', body: JSON.stringify({}) })
      if (result.config) {
        setBaselineCommand(JSON.stringify(result.config.baseline_command))
        setCandidateCommand(JSON.stringify(result.config.candidate_command))
        setMeasureRuns(result.config.measure_runs || 5)
        setRunTimeoutSeconds(result.config.timeout_seconds || 300)
        setReadinessMarker(result.config.readiness_marker || '')
        setIsolationBackend(result.config.isolation_backend === 'wsl_bubblewrap' ? 'wsl_bubblewrap' : 'process_copy')
        setMaxCpuSeconds(result.config.resource_limits?.max_cpu_seconds || 0)
        setMaxOutputMb(result.config.resource_limits?.max_output_mb || 0)
        setMaxProcessRssMb(result.config.resource_limits?.max_rss_mb || 0)
        setMaxProcessTreeCpuSeconds(result.config.resource_limits?.max_process_tree_cpu_seconds || 0)
        setMaxProcessTreeRssMb(result.config.resource_limits?.max_process_tree_rss_mb || 0)
        setMaxWorkingTreeMb(result.config.resource_limits?.max_working_tree_mb || 0)
        setMaxProcessCount(result.config.resource_limits?.max_process_count || 0)
        setRunMetric(result.config.metric === 'startup_time_ms' ? 'startup_time_ms' : result.config.metric === 'latency_ms' ? 'latency_ms' : result.config.metric === 'throughput' ? 'throughput' : result.config.metric === 'io_requests_per_second' ? 'io_requests_per_second' : result.config.metric === 'read_bytes' ? 'read_bytes' : result.config.metric === 'write_bytes' ? 'write_bytes' : result.config.metric === 'vision_fps' ? 'vision_fps' : result.config.metric === 'peak_memory_mb' ? 'peak_memory_mb' : result.config.metric === 'peak_vram_gb' ? 'peak_vram_gb' : result.config.metric === 'stdout_numeric' ? 'stdout_numeric' : 'total_runtime_ms')
        setRunMetricLabel(result.config.metric_label || (result.config.metric === 'startup_time_ms' ? '启动至就绪时间（ms）' : result.config.metric === 'latency_ms' ? '请求级 P95 延迟（ms）' : result.config.metric === 'throughput' ? '吞吐量（items/s）' : result.config.metric === 'io_requests_per_second' ? 'I/O 请求吞吐（requests/s）' : result.config.metric === 'read_bytes' ? '进程读取字节' : result.config.metric === 'write_bytes' ? '进程写入字节' : result.config.metric === 'vision_fps' ? '视觉项目 FPS' : result.config.metric === 'peak_memory_mb' ? '进程峰值 RSS' : result.config.metric === 'peak_vram_gb' ? '进程峰值显存' : '端到端运行时间'))
        setRunObjective(result.config.objective === 'maximize' ? 'maximize' : 'minimize')
        setConfigSaved(result.config.metric !== 'startup_time_ms' || Boolean(result.config.readiness_marker))
      } else {
        setConfigSaved(false)
      }
      const targetResult = await api(`/tasks/${task.id}/execution-target`)
      setExecutionTargetInfo(targetResult.execution_target || null)
      setSelectedExecutionTarget(targetResult.execution_target?.selected || targetResult.execution_target?.recommended || 'cpu')
      const knowledgeResult = await api(`/tasks/${task.id}/knowledge`)
      setKnowledgeSources(knowledgeResult.documents || [])
      setWorkspaceStarted(true); setActiveRail('总览')
    } catch (e) { setError(String(e)) } finally { setSending(false) }
  }

  async function saveRunConfig() {
    if (!task) return
    setError(''); setRunnerBusy(true)
    try {
      const parseCommand = (draft: string, label: string) => {
        try {
          const value = JSON.parse(draft)
          if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) throw new Error()
          return value
        } catch { throw new Error(`${label}必须是 JSON 字符串数组，例如 ["python", "main.py"]`) }
      }
      await api(`/tasks/${task.id}/run-config`, { method: 'POST', body: JSON.stringify({
        baseline_command: parseCommand(baselineCommand, '基线命令'), candidate_command: parseCommand(candidateCommand, '候选命令'),
        build_command: buildCommand.trim() ? parseCommand(buildCommand, '构建命令') : [],
        test_command: testCommand.trim() ? parseCommand(testCommand, '测试命令') : [],
        metric: runMetric, metric_label: runMetricLabel, readiness_marker: readinessMarker, objective: runObjective, timeout_seconds: runTimeoutSeconds,
        isolation_backend: isolationBackend, execution_target: selectedExecutionTarget,
        resource_limits: { max_output_mb: maxOutputMb > 0 ? maxOutputMb : null,
          max_cpu_seconds: maxCpuSeconds > 0 ? maxCpuSeconds : null,
          max_rss_mb: maxProcessRssMb > 0 ? maxProcessRssMb : null,
          max_process_tree_cpu_seconds: maxProcessTreeCpuSeconds > 0 ? maxProcessTreeCpuSeconds : null,
          max_process_tree_rss_mb: maxProcessTreeRssMb > 0 ? maxProcessTreeRssMb : null,
          max_working_tree_mb: maxWorkingTreeMb > 0 ? maxWorkingTreeMb : null,
          max_process_count: maxProcessCount > 0 ? maxProcessCount : null },
        warmup_runs: progress?.optimization_spec.experiment_budget.warmup_runs ?? 1,
        measure_runs: progress?.optimization_spec.experiment_budget.samples_per_candidate ?? measureRuns,
        adaptive_extra_runs: progress?.optimization_spec.experiment_budget.adaptive_extra_samples ?? 0,
        adaptive_cv_threshold_percent: progress?.optimization_spec.experiment_budget.adaptive_cv_threshold_percent ?? 5,
        verification_type: verificationType
      }) })
      setConfigSaved(true)
    } catch (e) { setError(String(e)); setConfigSaved(false) } finally { setRunnerBusy(false) }
  }

  async function saveAgentSettings(): Promise<boolean> {
    setSettingsBusy(true); setSettingsMessage('')
    try {
      if (!settingsDraft) throw new Error('设置尚未加载完成。')
      const result = await api('/settings', { method: 'POST', body: JSON.stringify({
        api_key: apiKeyDraft, provider: settingsDraft.provider, model: settingsDraft.model, base_url: settingsDraft.base_url, agent_actions: settingsDraft.agent_actions,
        skills_enabled: settingsDraft.skills_enabled, skills_installed: settingsDraft.skills_installed,
        rag: settingsDraft.rag, privacy: settingsDraft.privacy, memory: settingsDraft.memory, local_shadow: settingsDraft.local_shadow
      }) })
      setSettingsDraft({ ...result, memory: result.memory || settingsDraft.memory, local_shadow: result.local_shadow || settingsDraft.local_shadow })
      setAgentStatus({ provider: result.provider, model: result.model, configured: result.configured })
      setSkills(result.skills || [])
      setApiKeyDraft(''); setSettingsMessage('设置已保存到本机，Agent 工具、Skills 与 RAG 已按新配置运行。')
      return true
    } catch (e) { setSettingsMessage(String(e)); return false } finally { setSettingsBusy(false) }
  }

  async function openSettings() {
    setShowSettings(true); setSettingsBusy(true); setSettingsMessage('')
    try {
      const result = await api('/settings')
      setSettingsDraft({ ...result, provider: result.provider || 'deepseek', base_url: result.base_url || '', memory: result.memory || { enabled: true, top_k: 12 }, local_shadow: result.local_shadow || { enabled: false, base_url: 'http://localhost:11434/v1', model: 'qwen2.5-coder:7b', max_latency_ratio: 1.5 } })
      try {
        const memories = await api(`/memories${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ''}`)
        setAgentMemories(memories.memories || [])
      } catch { setAgentMemories([]) }
      setAgentStatus({ provider: result.provider, model: result.model, configured: result.configured })
      setSkills(result.skills || [])
    } catch (e) { setSettingsMessage(`无法读取设置：${String(e)}`) } finally { setSettingsBusy(false) }
  }

  async function createAgentMemory(scope: 'global' | 'project', content: string) {
    try {
      const result = await api('/memories', { method: 'POST', body: JSON.stringify({ scope, project_id: scope === 'project' ? projectId : null, content, category: scope === 'global' ? 'preference' : 'project_decision', source_task_id: task?.id }) })
      setAgentMemories(current => [result.memory, ...current.filter(memory => memory.id !== result.memory.id)])
      setSettingsMessage('记忆已保存在本机。')
    } catch (e) { setSettingsMessage(`保存记忆失败：${String(e)}`); throw e }
  }

  async function updateAgentMemory(id: string, content: string) {
    try {
      const result = await api(`/memories/${id}`, { method: 'POST', body: JSON.stringify({ content }) })
      setAgentMemories(current => current.map(memory => memory.id === id ? result.memory : memory))
      setSettingsMessage('记忆已更新。')
    } catch (e) { setSettingsMessage(`更新记忆失败：${String(e)}`); throw e }
  }

  async function deleteAgentMemory(id: string) {
    try {
      await api(`/memories/${id}`, { method: 'DELETE' })
      setAgentMemories(current => current.filter(memory => memory.id !== id))
      setSettingsMessage('记忆已删除。')
    } catch (e) { setSettingsMessage(`删除记忆失败：${String(e)}`) }
  }

  async function requestAgentPlan() {
    if (!task || planBusy) return
    setPlanBusy(true)
    try {
      const result = await api(`/tasks/${task.id}/agent/plan`, { method: 'POST', body: JSON.stringify({}) })
      setAgentPlan(result.plan)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
    } catch (e) { setError(String(e)) } finally { setPlanBusy(false) }
  }

  async function runVisionPreview() {
    if (!task || !executionApproved || visionPreviewBusy) return
    setVisionPreviewBusy(true); setVisionPreviewMessage('正在隔离副本中启动 ONNX 推理…'); setError('')
    try {
      const device = selectedExecutionTarget === 'gpu' ? 'cuda' : 'cpu'
      const result = await api(`/tasks/${task.id}/preview`, { method: 'POST', body: JSON.stringify({ execution_approved: true, device }) })
      setVisionPreviewUrl(`${API}${String(result.preview_url || '').replace(/^\/api/, '')}`)
      setVisionPreviewMessage(`${device === 'cuda' ? 'GPU / CUDA' : 'CPU'} · ${result.codec === 'h264' ? 'H.264 浏览器兼容视频' : 'MP4 视频'} · ${result.cached ? '已复用保存的预览' : '快速推理预览已生成'} · ${(result.bytes / (1024 * 1024)).toFixed(1)} MiB`)
    } catch (e) { setVisionPreviewMessage(`预览失败：${String(e)}`) }
    finally { setVisionPreviewBusy(false) }
  }

  async function testAgentConnection() {
    setSettingsBusy(true); setSettingsMessage('正在验证模型服务…'); setModelProbe(null)
    try {
      const result = await api('/agent/test', { method: 'POST', body: JSON.stringify({}) })
      setSettingsMessage(result.message)
      if (result.capabilities) setModelProbe({ provider: result.provider, model: result.model, capabilities: result.capabilities })
    } catch (e) { setSettingsMessage(String(e)) } finally { setSettingsBusy(false) }
  }

  async function runModelShadowEvaluation() {
    if (shadowEvalBusy || settingsBusy) return
    setShadowEvalBusy(true); setSettingsMessage('正在向当前模型和本机候选发送固定合成评测…')
    try {
      if (!await saveAgentSettings()) return
      const result = await api('/settings/model/shadow-evaluate', { method: 'POST', body: JSON.stringify({}) })
      setSettingsDraft(current => current ? { ...current, model_shadow_latest: result.evaluation } : current)
      setSettingsMessage(result.evaluation.decision_note)
    } catch (e) { setSettingsMessage(String(e)) }
    finally { setShadowEvalBusy(false) }
  }

  async function importZipProject() {
    if (!zipFile || importBusy) return
    setImportBusy(true); setError('')
    try {
      const form = new FormData(); form.append('file', zipFile)
      const response = await fetch(`${API}/projects/upload-zip`, { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || `Request failed: ${response.status}`)
      selectProject(result.id); setZipFile(null); await refresh(); setShowImport(false)
    } catch (e) { setError(String(e)) } finally { setImportBusy(false) }
  }

  async function importFolderProject() {
    if (!folderFiles.length || importBusy) return
    setImportBusy(true); setError('')
    try {
      const form = new FormData()
      form.append('name', folderName.trim())
      for (const file of folderFiles) form.append('file', file, file.webkitRelativePath || file.name)
      const response = await fetch(`${API}/projects/upload-directory`, { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || `Request failed: ${response.status}`)
      selectProject(result.id); setFolderFiles([]); setFolderName('')
      await refresh(); setShowImport(false)
    } catch (e) { setError(`导入文件夹失败：${String(e)}`) } finally { setImportBusy(false) }
  }

  async function runComparison() {
    if (!task) return
    if (!executionApproved) { setError('请先批准运行项目命令。'); return }
    if ((buildCommand.trim() || testCommand.trim()) && !buildApproved) { setError('当前配置含构建或测试命令；请先单独批准构建与测试。'); return }
    setError(''); setRunnerBusy(true)
    try {
      const result = await api(`/tasks/${task.id}/run`, { method: 'POST', body: JSON.stringify({ execution_approved: true, build_approved: buildApproved }) })
      setRunResult(result)
      setCpuProfile(result.cpu_profile?.status === 'PROFILED' ? result.cpu_profile : null)
      const log = await api(`/tasks/${task.id}/events`)
      setEvents(log.events)
      const history = await api(`/tasks/${task.id}/experiments`); setExperimentHistory(history.experiments || [])
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function startAutonomousOptimization(targetOverride?: string) {
    if (!task || !configSaved || !executionApproved || runnerBusy || ['queued', 'running', 'pausing', 'paused'].includes(optimization?.status || '')) return
    const target = targetOverride || selectedExecutionTarget
    const cudaSanitizerBuildRequired = target === 'gpu' && containsCudaSource(projectTrees[projectId] || [])
    if ((buildCommand.trim() || testCommand.trim() || cudaSanitizerBuildRequired) && !buildApproved) { setError(cudaSanitizerBuildRequired ? 'GPU/CUDA 自动优化会编译候选并运行 Compute Sanitizer；请先单独批准本机构建。' : '当前配置含构建或测试命令；请先单独批准构建与测试。'); return }
    if (!settingsDraft?.privacy.share_project_context) { setError('自动优化需要把项目与实验上下文发送给当前模型；请先在设置 → 模型与 API 中授权。'); return }
    setError(''); setRunnerBusy(true)
    try {
      knowledgeReloadedRef.current = false
      const result = await api(`/tasks/${task.id}/optimization/start`, {
        method: 'POST', body: JSON.stringify({ execution_approved: true, build_approved: buildApproved, execution_target: targetOverride || selectedExecutionTarget })
      })
      setOptimization(result.optimization)
      setRunResult(null)
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function cancelAutonomousOptimization() {
    if (!task || !['queued', 'running', 'pausing', 'paused'].includes(optimization?.status || '')) return
    setError(''); setRunnerBusy(true)
    try {
      const result = await api(`/tasks/${task.id}/optimization/cancel`, { method: 'POST', body: JSON.stringify({}) })
      setOptimization(result.optimization)
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function controlAutonomousOptimization(action: 'pause' | 'resume') {
    if (!task || runnerBusy) return
    setError(''); setRunnerBusy(true)
    try {
      const result = await api(`/tasks/${task.id}/optimization/${action}`, { method: 'POST', body: JSON.stringify({}) })
      setOptimization(result.optimization)
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function selectExecutionTarget(target: string) {
    if (!task || !['cpu', 'gpu', 'other'].includes(target) || ['queued', 'running', 'pausing', 'paused'].includes(optimization?.status || '')) return
    setSelectedExecutionTarget(target)
    try {
      const result = await api(`/tasks/${task.id}/execution-target`, { method: 'POST', body: JSON.stringify({ target }) })
      setExecutionTargetInfo(result.execution_target || null)
    } catch (e) { setError(String(e)) }
  }

  async function openCudaWorkbench() {
    setActiveRail('CUDA 优化台')
    if (task && hasCudaProjectFiles) await selectExecutionTarget('gpu')
  }

  async function startCudaTask() {
    if (!projectId) { setShowImport(true); return }
    if (!hasCudaProjectFiles) { setError('当前项目未检测到 .cu CUDA 源文件。请从左侧项目目录选择或导入 CUDA 项目。'); return }
    const cudaGoal = `针对 ${projects.find(project => project.id === projectId)?.name || '当前 CUDA 项目'} 进行 CUDA 专项优化：优先分析并优化实际 GPU Kernel 执行路径，保持输出与基线一致；通过正确性检查后，按端到端运行时间进行多轮实验并保留最佳方案。`
    await createTask(cudaGoal, 'CUDA 优化台')
  }

  async function searchProjectKnowledge() {
    if (!task || knowledgeBusy) return
    setKnowledgeBusy(true); setKnowledgeMessage('正在检索项目文件并联网搜索公开技术文档…'); setError('')
    try {
      const inferred = `${executionTargetInfo?.capabilities?.languages?.join(' ') || ''} ${goal.slice(0, 120)} performance optimization documentation`.trim()
      const result = await api(`/tasks/${task.id}/knowledge/search`, { method: 'POST', body: JSON.stringify({ query: knowledgeQuery.trim() || inferred, network_approved: true }) })
      setKnowledgeSources(result.matches || [...(result.project_matches || []), ...(result.documents || [])])
      setKnowledgeMessage(`项目文件匹配 ${result.project_matches?.length || 0} 段；联网结果 ${result.result_count} 条，已收录 ${result.document_count} 份公开文档。${result.errors?.length ? ` 公网来源提示：${result.errors[0]}` : ''}`)
    } catch (e) { setKnowledgeMessage(`检索失败：${String(e)}`) } finally { setKnowledgeBusy(false) }
  }

  async function generateCandidatePatch() {
    if (!task || patchBusy) return
    setPatchBusy(true); setError('')
    try {
      const result = await api(`/tasks/${task.id}/patch/propose`, { method: 'POST', body: JSON.stringify({}) })
      setPatchProposal(result.proposal); setPatchStatus(result.status); setRunResult(null)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
    } catch (e) { setError(String(e)) } finally { setPatchBusy(false) }
  }

  function rollbackCandidatePatch() {
    if (!task || patchStatus !== 'applied') return
    const taskId = task.id
    confirmationReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPendingConfirmation({
      title: '回滚当前候选版本？',
      description: '回滚会删除 PerfPilot 的当前候选副本并恢复到上一个状态。原始项目目录不会改变。',
      confirmLabel: '回滚候选版本',
      onConfirm: () => performRollbackCandidatePatch(taskId),
    })
  }

  async function performRollbackCandidatePatch(taskId: string) {
    if (activeTaskRef.current?.id !== taskId || patchStatusRef.current !== 'applied') return
    setPatchBusy(true); setError('')
    try {
      await api(`/tasks/${taskId}/patch/rollback`, { method: 'POST', body: JSON.stringify({ rollback: true }) })
      if (activeTaskRef.current?.id !== taskId) return
      setPatchStatus('proposed'); setRunResult(null)
      const log = await api(`/tasks/${taskId}/events`)
      if (activeTaskRef.current?.id === taskId) setEvents(log.events)
    } catch (e) { setError(String(e)) } finally { setPatchBusy(false) }
  }

  async function selectCandidateVersion(versionId: string) {
    if (!task || patchBusy || runnerBusy) return
    setPatchBusy(true); setError('')
    try {
      const result = await api(`/tasks/${task.id}/optimization/select-version`, {
        method: 'POST', body: JSON.stringify({ version_id: versionId })
      })
      setOptimization(result.optimization)
      setPatchProposal(result.proposal || null)
      setPatchStatus(result.status || 'applied')
      setRunResult(null)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
    } catch (e) { setError(String(e)) } finally { setPatchBusy(false) }
  }

  async function profileCpu() {
    if (!task || !configSaved || !executionApproved || runnerBusy) return
    setRunnerBusy(true); setError('')
    try {
      const result = await api(`/tasks/${task.id}/profile/cpu`, { method: 'POST', body: JSON.stringify({ execution_approved: true }) })
      setCpuProfile(result.profile)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function profileMemory() {
    if (!task || !configSaved || !executionApproved || runnerBusy) return
    setRunnerBusy(true); setError('')
    try {
      const result = await api(`/tasks/${task.id}/profile/memory`, { method: 'POST', body: JSON.stringify({ execution_approved: true }) })
      setMemoryProfile(result.profile)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function assessGpuMigration() {
    if (!task || !cpuProfile || runnerBusy) return
    setRunnerBusy(true); setError('')
    try {
      const result = await api(`/tasks/${task.id}/diagnosis/gpu`, { method: 'POST', body: JSON.stringify({}) })
      setGpuDiagnosis(result.diagnosis)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function runCudaCheck(sourceOverride?: string, extraSourcesOverride?: string[]) {
    const source = (sourceOverride || cudaSource).trim()
    if (!task || !source || !executionApproved || runnerBusy) return
    if (!buildApproved) { setError('CUDA 检查需要编译源文件；请先批准本机构建。'); return }
    setRunnerBusy(true); setError('')
    try {
      const extra_sources = extraSourcesOverride ?? cudaExtraSources.split(/\r?\n/).map(path => path.trim()).filter(Boolean)
      const result = await api(`/tasks/${task.id}/cuda/sanitize`, { method: 'POST', body: JSON.stringify({ source, extra_sources, tool: cudaSanitizer, execution_approved: true, build_approved: buildApproved }) })
      setCudaRun(result.result)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function runCudaProfile(sourceOverride?: string, extraSourcesOverride?: string[]) {
    const source = (sourceOverride || cudaSource).trim()
    if (!task || !source || !executionApproved || runnerBusy || !available.profile_kernel) return
    if (!buildApproved) { setError('Kernel Profiling 需要编译源文件；请先批准本机构建。'); return }
    setRunnerBusy(true); setError('')
    try {
      const extra_sources = extraSourcesOverride ?? cudaExtraSources.split(/\r?\n/).map(path => path.trim()).filter(Boolean)
      const result = await api(`/tasks/${task.id}/cuda/profile`, { method: 'POST', body: JSON.stringify({ source, extra_sources, kernel_filter: cudaKernelFilter, execution_approved: true, build_approved: buildApproved }) })
      setCudaProfile(result.profile)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function runSystemProfile() {
    if (!task || !configSaved || !executionApproved || runnerBusy || !available.profile_system) return
    if ((buildCommand.trim() || testCommand.trim()) && !buildApproved) { setError('当前配置含构建或测试命令；请先单独批准构建与测试。'); return }
    setRunnerBusy(true); setError('')
    try {
      const result = await api(`/tasks/${task.id}/system/profile`, { method: 'POST', body: JSON.stringify({ execution_approved: true, build_approved: buildApproved }) })
      setSystemProfile(result.profile)
      const log = await api(`/tasks/${task.id}/events`); setEvents(log.events)
      void requestAgentPlan()
    } catch (e) { setError(String(e)) } finally { setRunnerBusy(false) }
  }

  async function downloadSystemProfile() {
    if (!task || !systemProfile?.id || !systemProfile?.artifact) return
    try {
      const response = await fetch(`${API}/tasks/${task.id}/system/profile/${systemProfile.id}/artifact`)
      if (!response.ok) throw new Error(`报告下载失败：${response.status}`)
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a'); link.href = url; link.download = `perfpilot-${task.id.slice(0, 8)}-timeline.nsys-rep`; link.click(); URL.revokeObjectURL(url)
    } catch (e) { setError(String(e)) }
  }

  function runAgentPlanAction(action: string) {
    if (action === 'configure_run') {
      setActiveRail('全面优化')
      setOptimizationTab('计划')
      window.requestAnimationFrame(() => {
        const config = document.getElementById('optimizer-run-config')
        if (config instanceof HTMLDetailsElement) config.open = true
        config?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
      return
    }
    if (action === 'run_comparison') {
      if (!executionApproved) { setError('请先在试验台勾选“批准本机执行”，再运行项目命令。'); return }
      void runComparison(); return
    }
    if (action === 'profile_cpu') { setActiveRail('全面优化'); setOptimizationTab('CPU 分析'); void profileCpu(); return }
    if (action === 'profile_memory') { setActiveRail('全面优化'); setOptimizationTab('CPU 分析'); void profileMemory(); return }
    if (action === 'gpu_migration_assessment') { setActiveRail('全面优化'); setOptimizationTab('GPU 分析'); void assessGpuMigration(); return }
    if (action === 'cuda_correctness_debug' || action === 'cuda_kernel_profiling') {
      setActiveRail('全面优化'); setOptimizationTab('CUDA 工具')
      const source = cudaSources.includes(cudaSource.trim()) ? cudaSource.trim() : cudaSources[0] || ''
      if (!source) { setError('Agent 建议运行 CUDA 工具，但当前项目没有可编译的 .cu 源文件。'); return }
      if (cudaSources.length > 33) { setError(`当前项目有 ${cudaSources.length} 个 CUDA 编译单元，超过单次工具上限 33 个；请在 CUDA 工具页选择需要验证的源文件集合。`); return }
      if (!executionApproved) { setError('CUDA 工具需要先批准本机执行。'); return }
      const extraSources = cudaSources.filter(path => path !== source)
      setCudaSource(source); setCudaExtraSources(extraSources.join('\n'))
      if (action === 'cuda_correctness_debug') {
        if (!available.cuda_sanitize) { setError('当前环境的 CUDA Sanitizer 工具链不可用。'); return }
        void runCudaCheck(source, extraSources); return
      }
      if (!available.profile_kernel) { setError('当前环境的 Nsight Compute 工具不可用。'); return }
      void runCudaProfile(source, extraSources); return
    }
    if (action === 'pipeline_profiling') {
      setActiveRail('全面优化'); setOptimizationTab('GPU 分析')
      if (!configSaved) { setError('Agent 建议采集系统时间线；请先保存基线运行配置。'); return }
      if (!executionApproved) { setError('采集系统时间线需要先批准本机执行。'); return }
      if (!available.profile_system) { setError('当前环境未检测到 Nsight Systems，无法执行时间线采集。'); return }
      void runSystemProfile(); return
    }
    if (action === 'review_results') {
      setActiveRail('全面优化')
      setOptimizationTab('计划')
      window.requestAnimationFrame(() => document.getElementById('optimization-review')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      return
    }
    if (action === 'request_more_evidence') {
      setActiveRail('总览')
      window.requestAnimationFrame(() => document.getElementById('agent-conversation')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }
    if (action === 'generate_candidate_patch') { void generateCandidatePatch(); return }
    setActiveRail('全面优化'); setOptimizationTab('计划')
  }

  async function downloadTaskReport() {
    if (!task) return
    try {
      const result = await api(`/tasks/${task.id}/report`)
      const url = URL.createObjectURL(new Blob([result.markdown], { type: 'text/markdown;charset=utf-8' }))
      const link = document.createElement('a'); link.href = url; link.download = `perfpilot-${task.id.slice(0, 8)}-report.md`; link.click(); URL.revokeObjectURL(url)
    } catch (e) { setError(String(e)) }
  }

  async function downloadOptimizedProject() {
    if (!task || projectExportBusy || ['queued', 'running', 'pausing', 'paused'].includes(optimization?.status || '')) return
    setProjectExportBusy(true); setProjectExportMessage('')
    try {
      const response = await fetch(`${API}/tasks/${task.id}/export`)
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error || `项目打包失败：${response.status}`)
      }
      const blob = await response.blob()
      const filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || `perfpilot-${task.id.slice(0, 8)}-project.zip`
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      const source = response.headers.get('X-PerfPilot-Export-Source')
      setProjectExportMessage(source === 'best_verified' ? '已导出通过验证的最佳项目版本。' : source === 'candidate' ? '已导出当前候选版本；它尚未被自动优化流程标记为胜出版本。' : '尚无胜出候选，已导出原始项目快照。')
    } catch (e) { setError(String(e)) } finally { setProjectExportBusy(false) }
  }

  const available = environment?.tools || {}
  const hasCudaProjectFiles = containsCudaSource(projectTrees[projectId] || [])
  const cudaSources = collectCudaSources(projectTrees[projectId] || [])
  useEffect(() => {
    if (activeRail === 'CUDA 优化台' && !cudaSource && cudaSources.length) {
      setCudaSource(cudaSources[0])
      setCudaExtraSources(cudaSources.slice(1).join('\n'))
    }
  }, [activeRail, projectId, projectTrees, cudaSource])
  const baselineIsPython = (() => { try { const executable = String(JSON.parse(baselineCommand)[0] ?? "").toLowerCase().replaceAll(String.fromCharCode(92), "/").split("/").pop() || ""; return ["python", "python.exe", "py", "py.exe"].includes(executable) } catch { return false } })()
  function activateSkill(id: string, extra = '') {
    const selectedSkill = skills.find(skill => skill.id === id)
    if (selectedSkill && selectedSkill.installed === false) { setError('请先在 Skill Store 安装此技能。'); return }
    if (selectedSkill && selectedSkill.enabled === false) { setError('此 Skill 已停用，请在全面设置 → Skills 中启用后再打开。'); return }
    if (id === 'rag_research_assistant') {
      if (!task) { setGoal(selectedSkill?.prompt || '检索当前项目的性能优化资料'); setActiveRail('总览'); setError('已将检索目标放入 Agent 输入框。创建任务后即可联网搜索并收录资料。'); return }
      void (async () => {
        setActiveRail('总览'); setKnowledgeBusy(true); setKnowledgeMessage('正在为当前项目检索公开技术文档…')
        try {
          const query = `${projects.find(item => item.id === projectId)?.name || ''} ${extra || goal || task.id} performance optimization official documentation`.trim()
          const result = await api(`/tasks/${task.id}/knowledge/search`, { method: 'POST', body: JSON.stringify({ query, network_approved: true }) })
          setKnowledgeQuery(query); setKnowledgeSources(result.matches || result.documents || []); setKnowledgeMessage(`检索到 ${result.result_count} 条结果，已收录 ${result.document_count} 份文档。`)
          await sendAgentMessage(`使用「技术资料检索助手」总结本次刚刚联网收录的资料：检索主题：${query}。${extra ? `用户补充：${extra}。` : ''}请给出来源链接、与当前项目相关的发现、哪些建议有源码证据支持，以及仍需实验验证的部分。`)
        } catch (e) { setKnowledgeMessage(`检索失败：${String(e)}`); setError(String(e)) } finally { setKnowledgeBusy(false) }
      })()
      return
    }
    if (selectedSkill?.kind === 'guided') {
      const prompt = selectedSkill.prompt || `请执行「${selectedSkill.name}」，依据当前项目文件和真实实验数据给出分析，不要编造数据。`
      setActiveRail('总览')
      if (task) void sendAgentMessage(prompt)
      else { setGoal(prompt); setChatDraft(prompt) }
      return
    }
    if (id === 'project_structure_analysis') { setActiveRail('项目中心'); return }
    if (id === 'cpu_hotspot_analysis') { setActiveRail('全面优化'); setOptimizationTab('CPU 分析'); if (configSaved && executionApproved) void profileCpu(); return }
    if (id === 'python_memory_allocation_profile') { setActiveRail('全面优化'); setOptimizationTab('CPU 分析'); if (configSaved && executionApproved) void profileMemory(); return }
    if (id === 'gpu_migration_assessment') { setActiveRail('全面优化'); setOptimizationTab('GPU 分析'); if (cpuProfile) void assessGpuMigration(); return }
    if (id === 'cuda_correctness_debug' || id === 'cuda_kernel_profiling') { setActiveRail('全面优化'); setOptimizationTab('CUDA 工具'); if (id === 'cuda_correctness_debug' && cudaSource.trim() && executionApproved) void runCudaCheck(); if (id === 'cuda_kernel_profiling' && cudaSource.trim() && executionApproved && available.profile_kernel) void runCudaProfile(); return }
    if (id === 'pipeline_profiling') { setActiveRail('全面优化'); setOptimizationTab('GPU 分析'); if (configSaved && executionApproved && available.profile_system) void runSystemProfile(); return }
  }

  async function installSkill(id: string, installed: boolean) {
    try {
      const result = await api(`/skills/${id}/install`, { method: 'POST', body: JSON.stringify({ installed }) })
      setSkills(result.skills || [])
      if (settingsDraft) {
        const next = result.skills || []
        setSettingsDraft({ ...settingsDraft, skills: next, skills_enabled: Object.fromEntries(next.map((skill: any) => [skill.id, skill.enabled])), skills_installed: Object.fromEntries(next.map((skill: any) => [skill.id, skill.installed])) })
      }
    } catch (e) { setError(`Skill ${installed ? '安装' : '卸载'}失败：${String(e)}`) }
  }

  const explorer = (
    <aside className="sidebar">
      <div className="sidebar-brand"><span className="brand-logo-icon" aria-hidden="true"/><span className="brand-logo-wordmark" role="img" aria-label="PerfPilot"/><span className="brand-tag">LOCAL</span></div>
      <div className="explorer-tree"><div className="tree-heading"><span>项目</span><button title="导入项目" aria-label="导入项目" onClick={() => setShowImport(true)}><Plus size={15}/></button></div><div className="tree-section"><ChevronDown size={13}/><span>本地项目</span><button title="添加项目" aria-label="添加项目" onClick={() => setShowImport(true)}><CirclePlus size={14}/></button></div>{projects.length ? projects.map(project => <div className="project-tree-group" key={project.id}><div className="project-tree-entry"><button className={`project-tree-row ${project.id === projectId ? 'selected' : ''}`} aria-pressed={project.id === projectId} aria-expanded={Boolean(expandedProjects[project.id])} onClick={() => { selectProject(project.id); toggleProject(project.id) }}>{expandedProjects[project.id] ? <ChevronDown size={13}/> : <ArrowRight size={13}/>}<Folder size={15}/><span>{project.name}</span></button><button className="project-delete" title={`删除项目 ${project.name}`} aria-label={`删除项目 ${project.name}`} onClick={() => void deleteProject(project)}><Trash2 size={14}/></button></div>{expandedProjects[project.id] && <div className="project-file-tree">{projectTrees[project.id] ? renderProjectNodes(project, projectTrees[project.id]) : <div className="project-tree-loading">正在读取文件结构…</div>}</div>}</div>) : <div className="tree-empty"><span>还没有导入项目</span><button onClick={() => setShowImport(true)}>打开项目文件夹 <ArrowRight size={12}/></button><small>导入后，项目目录会显示在这里</small></div>}</div><div className="task-tree"><div className="tree-section"><Activity size={13}/><span>最近任务</span><small>{taskRecords.length}</small><button title="新建对话" aria-label="新建对话" onClick={startNewTask}><Plus size={14}/></button></div>{taskRecords.slice(0,12).map(record => { let label = '性能优化任务'; try { label = JSON.parse(record.goal_json).user_goal || label } catch {} return <button key={record.id} className={`task-tree-row ${task?.id === record.id ? 'selected' : ''}`} aria-current={task?.id === record.id ? 'page' : undefined} onClick={() => void openTask(record)} title={label}><span className="task-tree-dot"/><span>{label}</span><small>{record.status.replaceAll('_', ' ')}</small></button> })}</div>
    </aside>)
  const trialMetric = optimization?.metric || runMetric
  const trialLabel = optimization?.metric_label || runMetricLabel || trialMetric
  const isFrameRate = ['fps', 'vision_fps', 'vision_armor_fps'].includes(trialMetric) || /^FPS\b/i.test(trialLabel)
  const trialUnit = isFrameRate ? 'FPS' : trialMetric === 'total_runtime_ms' ? 'ms' : ''
  const trialNote = isFrameRate ? trialLabel.replace(/^FPS\s*/i, '').replace(/^[（(]|[）)]$/g, '') : trialUnit ? '' : trialLabel
  const viewMode = workspaceStarted ? 'work-mode' : task ? 'agent-mode' : 'start-mode'
  return <div onPointerMove={reflectGlass} className={`app-shell ${viewMode}`} data-module={activeRail} data-tree={compact || !treeVisible ? "closed" : "open"}>
    <nav className="activity-rail" aria-label="功能导航">
      <div className="rail-top" ref={railRef}>
        <button className={`rail-icon ${activeRail === '总览' ? 'rail-selected' : ''}`} title="总览" aria-label="总览" aria-current={activeRail === '总览' ? 'page' : undefined} onClick={() => setActiveRail('总览')}><House size={21} strokeWidth={1.8} aria-hidden="true"/></button>
        <button className={`rail-icon ${activeRail === '项目中心' ? 'rail-selected' : ''}`} title="项目中心" aria-label="项目中心" aria-current={activeRail === '项目中心' ? 'page' : undefined} onClick={() => setActiveRail('项目中心')}><FolderKanban size={21} strokeWidth={1.8} aria-hidden="true"/></button>
        <button className={`rail-icon ${activeRail === '全面优化' ? 'rail-selected' : ''}`} title="全面优化" aria-label="全面优化" aria-current={activeRail === '全面优化' ? 'page' : undefined} onClick={() => setActiveRail('全面优化')}><Gauge size={21} strokeWidth={1.8} aria-hidden="true"/></button>
        <button className={`rail-icon ${activeRail === 'SkillHub' ? 'rail-selected' : ''}`} title="SkillHub" aria-label="SkillHub" aria-current={activeRail === 'SkillHub' ? 'page' : undefined} onClick={() => setActiveRail('SkillHub')}><Blocks size={21} strokeWidth={1.8} aria-hidden="true"/></button>
        <button className={`rail-icon ${activeRail === 'CUDA 优化台' ? 'rail-selected cuda-rail-selected' : ''}`} title="CUDA 专项优化台" aria-label="CUDA 专项优化台" aria-current={activeRail === 'CUDA 优化台' ? 'page' : undefined} onClick={() => void openCudaWorkbench()}><Gpu size={21} strokeWidth={1.8} aria-hidden="true"/></button>
      </div>
      <div className="rail-bottom"><button className="rail-icon" title="设置" aria-label="设置" aria-haspopup="dialog" aria-expanded={showSettings} onClick={() => void openSettings()}><Settings size={21} strokeWidth={1.8} aria-hidden="true"/></button><div className="rail-avatar" title="PerfPilot">PP</div></div>
    </nav>
    {!compact && treeVisible && explorer}


    <main className="main-area">
      <header className="topbar">
        {compact ? <Dialog.Root open={drawer} onOpenChange={setDrawer}>
          <Dialog.Trigger className="tree-toggle" aria-label="打开项目与最近任务"><PanelLeft size={19}/></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="tree-shade"/>
            <Dialog.Content className="tree-sheet" aria-describedby={undefined} onClick={event => {
              if ((event.target as Element).closest('.project-file-row.file, .task-tree-row, .tree-heading button, .tree-section button, .tree-empty button, .project-delete')) setDrawer(false)
            }}>
              <Dialog.Title>项目与最近任务</Dialog.Title>
              <Dialog.Close aria-label="收起目录"><X size={18}/></Dialog.Close>
              {explorer}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root> : <button className="tree-toggle" aria-label="项目侧栏" aria-expanded={treeVisible} onClick={() => setTreeVisible(value => !value)}><PanelLeft size={19}/></button>}
        <div className="breadcrumbs"><span>{activeRail === "总览" ? "Agent" : activeRail}</span><b>/</b><strong>{projects.find(p => p.id === projectId)?.name || '总览'}</strong></div><div className="top-actions"><button type="button" className="search" aria-haspopup="dialog" aria-expanded={globalSearchOpen} onClick={() => setGlobalSearchOpen(true)}><Search size={15}/><span>搜索项目与任务</span><kbd>{SEARCH_SHORTCUT_LABEL}</kbd></button><span className="top-divider"/><button className="icon-button" title="刷新设备能力" onClick={() => void refresh()}><Activity size={15}/></button><Dialog.Root><Dialog.Trigger className="icon-button" aria-label="使用帮助"><CircleHelp size={18}/></Dialog.Trigger>
          <Dialog.Portal><Dialog.Overlay className="tree-shade"/><Dialog.Content className="quick-help">
            <Dialog.Title>从项目开始</Dialog.Title><Dialog.Description>导入项目，描述目标并确认正确性要求。批准本机执行后，Agent 才会运行实验。</Dialog.Description>
            <p><kbd>{SEARCH_SHORTCUT_LABEL}</kbd> 搜索项目与任务</p><p><kbd>/</kbd> 在输入框选择技能</p>
            <Dialog.Close className="primary">知道了</Dialog.Close>
          </Dialog.Content></Dialog.Portal></Dialog.Root></div></header>

      <div className="page-content" ref={pageRef}>
        {error && <div className="error-banner" role="alert"><TriangleAlert size={16}/><span>{error}</span><button aria-label="关闭错误提示" onClick={() => setError('')}><X size={15}/></button></div>}
        <section className="chat-home">
          <div className="chat-brand"><div className="chat-mark"><span className="brand-logo-icon" aria-hidden="true"/><i/></div><span>PERFPILOT <b>AI</b></span></div>
          <h1>今天想优化什么？</h1>
          <p className="chat-intro">选择项目，描述目标。确认方案后，Agent 会在独立副本中运行实验。</p>
          <div className="chat-compose">
            {renderSlashSkillMenu('goal')}
            <textarea value={goal} onChange={event => updateSlashDraft(event.target.value, 'goal')} onKeyDown={onGoalComposerKeyDown} rows={3} placeholder="描述优化目标…也可以输入 / 选择 Skill" aria-label="描述性能优化目标"/>
            <div className="chat-compose-footer"><div className="chat-context">{projects.length ? <select className="project-picker" value={projectId} onChange={e => selectProject(e.target.value)} aria-label="选择项目">{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select> : <span className="no-project">尚未导入项目</span>}<button className="attach-project" onClick={() => setShowImport(true)} title="导入本地项目"><CirclePlus size={15}/><span>导入</span></button><span className="context-divider"/><span className="local-note"><ShieldCheck size={13}/>本地快照 · 执行前会再次确认</span></div><button className="send-goal" onClick={() => void createTask()} disabled={busy || !goal.trim()} aria-label="开始任务">{busy ? '正在读取工程…' : '开始'}<ArrowRight size={15}/></button></div>
          </div>
          <div className="chat-suggestions"><button onClick={() => setGoal('找出这个工程中最耗时的函数，并给出有数据支持的优化建议')}><ScanSearch size={17}/>定位性能瓶颈</button><button onClick={() => setGoal('降低处理延迟，同时确保输出与基线保持一致')}><Timer size={17}/>降低处理延迟</button><button onClick={() => setGoal('检查 CUDA Kernel 的正确性并分析可能的性能瓶颈')}><Cpu size={17}/>检查 CUDA Kernel</button></div>
        </section>
        {task && <section id="agent-conversation" className="agent-conversation">
          <div className="agent-heading"><div className="agent-heading-icon"><Sparkles size={17}/></div><div className="agent-heading-copy"><b>PerfPilot Agent</b><span>{progress?.build_ready ? '信息已齐备，可以开始构建' : '先读取项目，再确认需求与验证标准'}</span></div><span className="agent-session" title={agentStatus?.configured ? '已授权项目文本发送到所选模型服务' : '未配置模型服务，当前使用本地规则引导'}><i/>{agentStatus?.configured ? `${agentStatus.provider === 'deepseek' ? 'DEEPSEEK' : 'LOCAL MODEL'} · ${agentStatus.model}` : '本地引导 · 未配置模型服务'}</span></div>
          {progress?.optimization_spec && <div className="chat-task-bar">
            <span title={goal}>{goal || '等待确认优化目标'}</span>
            <button type="button" aria-haspopup="dialog" onClick={() => specDialog.current?.showModal()}>
              <Settings2 size={15}/>{optimizationSpecDirty ? '继续编辑目标' : progress.optimization_spec.confirmed ? '查看目标' : '确认目标'}
            </button>
          </div>}
          <div className="conversation-scroll"><div className="conversation-label">对话 · {projects.find(p => p.id === projectId)?.name || '当前项目'}</div>{messages.map(message => <article className={`chat-message ${message.role}`} key={message.id}><div className={`message-avatar ${message.role}`}>{message.role === 'assistant' ? <Sparkles size={14}/> : '你'}</div><div className="message-content"><div className="message-author">{message.role === 'assistant' ? 'PERFPILOT AGENT' : '你'}<time>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div><div className="message-bubble">{message.role === 'assistant' ? <div className="agent-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div> : message.content}</div></div></article>)}{sending && <div className="agent-thinking" role="status" aria-live="polite" aria-atomic="true"><span/><span/><span/>{sendingLabel}</div>}<div className="conversation-end" ref={conversationEndRef}/></div>
          <div className="agent-compose-area">
            {progress?.optimization_spec && <dialog ref={specDialog} key={task.id} className="chat-spec-dialog" aria-label="优化任务设置">
              <header><strong>优化任务设置</strong><button type="button" aria-label="返回对话" onClick={() => specDialog.current?.close()}><X size={18}/></button></header>
          <div className="agent-pinned-context"><div><span>当前项目</span><b><Folder size={14}/>{projects.find(p => p.id === projectId)?.name || '未选择项目'}</b>{progress?.analysis_summary.project_profile && <small className="agent-project-tech">{[(progress.analysis_summary.project_profile.languages || []).join(' / '), (progress.analysis_summary.project_profile.frameworks || []).map(item => item.name).join(' · '), (progress.analysis_summary.project_profile.build_systems || []).map(item => item.name).join(' · ')].filter(Boolean).join('  ·  ') || '正在生成项目画像'}</small>}</div><div className="agent-pinned-goal"><span>优化目标</span><p>{goal || '等待确认优化目标'}</p></div><div className="agent-pinned-stage"><span>流程</span><b>{workspaceStarted ? '优化工作台' : progress?.build_ready ? '需求已齐备' : '需求确认中'}</b></div></div>
              {error && <p role="alert">{error}</p>}
              <div className={`optimization-spec-card ${progress.optimization_spec.confirmed ? 'confirmed' : ''}`}>
              <div className="optimization-spec-heading"><div><b>确认本次优化任务</b><span>Agent 的识别结果是建议，开始前由你确认优化目标和边界。</span></div><small>{progress.optimization_spec.confirmed && !optimizationSpecDirty ? '已确认' : '待确认'}</small></div>
              <div className="optimization-spec-fields">
                <label>主要目标<select value={progress.optimization_spec.primary_metric} onChange={event => changePrimaryMetric(event.target.value)}>
                  <option value="total_runtime_ms">降低端到端耗时</option><option value="startup_time_ms">降低启动时间</option><option value="latency_ms">降低延迟</option><option value="fps">提高 FPS</option><option value="throughput">提高通用吞吐量</option><option value="io_requests_per_second">提高 I/O 请求吞吐（PERFPILOT_IO）</option><option value="read_bytes">降低进程读取字节</option><option value="write_bytes">降低进程写入字节</option><option value="peak_memory_mb">降低内存占用</option><option value="peak_vram_gb">降低显存占用</option><option value="accuracy">提高准确率</option><option value="energy_j">降低能耗</option>
                </select></label>
                <label>目标方向<select value={progress.optimization_spec.objective} onChange={event => updateOptimizationSpec({ objective: event.target.value as OptimizationSpec['objective'] })}><option value="minimize">越低越好</option><option value="maximize">越高越好</option></select></label>
                <label>运行路线<select value={progress.optimization_spec.requested_execution_target} onChange={event => updateOptimizationSpec({ requested_execution_target: event.target.value as OptimizationSpec['requested_execution_target'] })}><option value="auto">由 Agent 根据项目推荐</option><option value="cpu">CPU</option><option value="gpu">GPU / CUDA</option><option value="other">内存 / I/O / 其他</option></select></label>
                <label>正确性校验<select value={progress.optimization_spec.correctness.mode} onChange={event => updateOptimizationSpec({ correctness: { ...progress.optimization_spec.correctness, mode: event.target.value as OptimizationSpec['correctness']['mode'] } })}><option value="match_baseline_output">与基线输出一致</option><option value="exit_code">仅要求程序正常退出</option></select></label>
                <label>候选迭代上限（1–20）<input type="number" min="1" max="20" step="1" value={progress.optimization_spec.experiment_budget.candidate_iterations} onChange={event => updateOptimizationSpec({ experiment_budget: { ...progress.optimization_spec.experiment_budget, candidate_iterations: Number(event.target.value) } })}/></label>
                <label>每候选至少测量次数（1–20）<input type="number" min="1" max="20" step="1" value={progress.optimization_spec.experiment_budget.samples_per_candidate} onChange={event => updateOptimizationSpec({ experiment_budget: { ...progress.optimization_spec.experiment_budget, samples_per_candidate: Number(event.target.value) } })}/></label>
                <label>预热次数（0–5）<input type="number" min="0" max="5" step="1" value={progress.optimization_spec.experiment_budget.warmup_runs} onChange={event => updateOptimizationSpec({ experiment_budget: { ...progress.optimization_spec.experiment_budget, warmup_runs: Number(event.target.value) } })}/></label>
                <label>噪声追加样本上限（0–10）<input type="number" min="0" max="10" step="1" value={progress.optimization_spec.experiment_budget.adaptive_extra_samples} onChange={event => updateOptimizationSpec({ experiment_budget: { ...progress.optimization_spec.experiment_budget, adaptive_extra_samples: Number(event.target.value) } })}/></label>
                <label>CV 停止阈值（%）<input type="number" min="0.1" max="50" step="0.1" value={progress.optimization_spec.experiment_budget.adaptive_cv_threshold_percent} onChange={event => updateOptimizationSpec({ experiment_budget: { ...progress.optimization_spec.experiment_budget, adaptive_cv_threshold_percent: Number(event.target.value) } })}/></label>
                <label>内存上限（MiB，可选）<input type="number" min="1" value={progress.optimization_spec.hard_constraints.max_memory_mb ?? ''} onChange={event => updateOptimizationSpec({ hard_constraints: { ...progress.optimization_spec.hard_constraints, max_memory_mb: event.target.value ? Number(event.target.value) : null } })}/></label>
                <label>运行时间上限（ms，可选）<input type="number" min="1" value={progress.optimization_spec.hard_constraints.max_runtime_ms ?? ''} onChange={event => updateOptimizationSpec({ hard_constraints: { ...progress.optimization_spec.hard_constraints, max_runtime_ms: event.target.value ? Number(event.target.value) : null } })}/></label>
                <label>精度容差（0–1，可选）<input type="number" min="0.000001" max="1" step="any" value={progress.optimization_spec.hard_constraints.accuracy_tolerance ?? ''} onChange={event => updateOptimizationSpec({ hard_constraints: { ...progress.optimization_spec.hard_constraints, accuracy_tolerance: event.target.value ? Number(event.target.value) : null } })}/></label>
                <label className="optimization-workload">工作负载说明（可选）<input value={progress.optimization_spec.workload.description || ''} maxLength={2000} onChange={event => updateOptimizationSpec({ workload: { ...progress.optimization_spec.workload, description: event.target.value } })} placeholder="例如：处理 1080p 视频，优先保证实时延迟"/></label>
              </div>
              <div className="optimization-secondary-objectives"><b>同时关注实测指标（Pareto 权衡）</b>{([['cpu_time_seconds','CPU 时间'],['peak_memory_mb','峰值内存'],['peak_vram_gb','进程峰值显存（NVIDIA）'],['read_bytes','读取字节'],['write_bytes','写入字节'],['io_requests_per_second','I/O 请求吞吐（目标程序自报）'],['latency_ms','请求 P95 延迟（目标程序自报）'],['throughput','通用吞吐量（目标程序自报）']] as const).map(([key,label]) => <label key={key}><input type="checkbox" checked={progress.optimization_spec.secondary_objectives.includes(key) && progress.optimization_spec.primary_metric !== key} disabled={progress.optimization_spec.primary_metric === key} onChange={event => changeSecondaryObjective(key, event.target.checked)}/>{label}</label>)}<small>只纳入实测成功、正确性通过且约束满足的候选；缺少指标数据的候选不会进入前沿。I/O 请求率来自程序自报的 PERFPILOT_IO；显存从 nvidia-smi 进程级采样获得。各自限制见实验配置说明。</small></div>
              {!!progress.optimization_spec.secondary_objectives.length && <div className="optimization-objective-weights"><b>次目标偏好权重</b><small>主目标固定权重 1；权重越高，推荐越偏向该指标。0 表示展示但不参与加权推荐。</small>{progress.optimization_spec.secondary_objectives.map(metric => <label key={metric}><span>{metric === 'cpu_time_seconds' ? 'CPU 时间' : metric === 'peak_memory_mb' ? '峰值内存' : metric === 'peak_vram_gb' ? '进程峰值显存（GiB）' : metric === 'io_requests_per_second' ? 'I/O 请求吞吐（requests/s）' : metric === 'read_bytes' ? '读取字节' : metric === 'write_bytes' ? '写入字节' : metric === 'latency_ms' ? '请求 P95 延迟（ms）' : metric === 'throughput' ? '吞吐量（items/s）' : metric}</span><input type="range" min="0" max="5" step="0.5" value={progress.optimization_spec.objective_weights[metric] ?? 1} aria-label={`${metric}偏好权重`} onChange={event => updateOptimizationSpec({ objective_weights: { ...progress.optimization_spec.objective_weights, [metric]: Number(event.target.value) } })}/><output>{(progress.optimization_spec.objective_weights[metric] ?? 1).toFixed(1)}</output></label>)}</div>}
              <div className="optimization-technique-options"><b>允许 Agent 尝试的改动方向</b>{([['algorithm_change','算法与复杂度'],['cpu_optimization','CPU 与并行优化'],['gpu_offloading','GPU 迁移'],['cuda_kernel','CUDA Kernel'],['memory_optimization','内存与数据布局'],['io_optimization','I/O 与流水线']] as const).map(([key,label]) => <label key={key}><input type="checkbox" checked={progress.optimization_spec.allowed_techniques.includes(key)} disabled={progress.optimization_spec.allowed_techniques.length === 1 && progress.optimization_spec.allowed_techniques.includes(key)} onChange={event => updateOptimizationSpec({ allowed_techniques: event.target.checked ? [...new Set([...progress.optimization_spec.allowed_techniques, key])] : progress.optimization_spec.allowed_techniques.filter(item => item !== key) })}/>{label}</label>)}<small>至少保留一个方向。候选生成仅接受已选方向的声明类别；这用于约束 Agent 规划，仍需审阅 Patch 和正确性实验。</small></div>
              <div className="optimization-spec-footer"><span>{progress.optimization_spec.parse_note} 实验最多预算 <b className="optimization-budget-count">{(progress.optimization_spec.experiment_budget.candidate_iterations + 1) * (progress.optimization_spec.experiment_budget.samples_per_candidate + progress.optimization_spec.experiment_budget.adaptive_extra_samples + progress.optimization_spec.experiment_budget.warmup_runs)} / 200 次</b>（含基线与噪声追加上限）；噪声 CV 低于阈值时提前停止追加。运行时间和内存上限由 Runner 检查。非端到端指标仍需项目专属采集器，准确率容差目前不能独立验证。{((progress.optimization_spec.experiment_budget.candidate_iterations + 1) * (progress.optimization_spec.experiment_budget.samples_per_candidate + progress.optimization_spec.experiment_budget.adaptive_extra_samples + progress.optimization_spec.experiment_budget.warmup_runs) > 200 || progress.optimization_spec.experiment_budget.samples_per_candidate + progress.optimization_spec.experiment_budget.adaptive_extra_samples > 20) && <b className="optimization-budget-warning">超出单任务或单候选测量预算，请减少迭代、样本、预热或追加上限。</b>}</span><button onClick={() => void confirmOptimizationSpec()} disabled={sending || (!optimizationSpecDirty && progress.optimization_spec.confirmed) || (progress.optimization_spec.experiment_budget.samples_per_candidate + progress.optimization_spec.experiment_budget.adaptive_extra_samples > 20) || (progress.optimization_spec.experiment_budget.candidate_iterations + 1) * (progress.optimization_spec.experiment_budget.samples_per_candidate + progress.optimization_spec.experiment_budget.adaptive_extra_samples + progress.optimization_spec.experiment_budget.warmup_runs) > 200}><Check size={14}/>{sending ? '保存中…' : progress.optimization_spec.confirmed && !optimizationSpecDirty ? '目标已确认' : '确认并保存目标'}</button></div>
            </div></dialog>}
            {progress && <div className="info-progress"><div className="progress-top"><div className="progress-summary"><b>信息收集</b><span>{progress.completed}/{progress.total} 项已确认</span></div><div className="progress-track"><i style={{ width: `${progress.percent}%` }}/></div><button className="build-button" disabled={!progress.build_ready || optimizationSpecDirty || sending} onClick={() => void startBuild()}><Workflow size={15}/>{progress.build_ready && !optimizationSpecDirty ? '开始构建' : '信息齐全后开始构建'}<ArrowRight size={14}/></button></div><div className="progress-checks">{progress.items.map(item => <div className={`progress-check ${item.complete ? 'done' : ''}`} key={item.key}><span>{item.complete ? <Check size={11}/> : <i/>}</span><b>{item.label}</b><small>{item.detail}</small></div>)}</div>{progress.items.find(x => x.key === 'entrypoint' && !x.complete) && progress.entrypoint_candidates.length > 0 && <div className="entrypoint-picks"><span>选择运行入口</span>{progress.entrypoint_candidates.slice(0, 8).map(candidate => <button key={candidate.path} onClick={() => void sendAgentMessage(`运行入口选择：${candidate.path}`, candidate.path)} disabled={sending}><FileCode2 size={12}/>{candidate.path}</button>)}</div>}</div>}
            <div className="agent-composer">
              {renderSlashSkillMenu('agent')}
              <textarea ref={agentComposerRef} value={chatDraft} onChange={event => updateSlashDraft(event.target.value, 'agent')} onKeyDown={onAgentComposerKeyDown} rows={2} placeholder="补充目标、约束或验证方式… 输入 / 选择 Skill" aria-label="回复 PerfPilot Agent"/>
              <div className="agent-composer-footer"><div className="agent-composer-tools"><Suspense fallback={<button className="execution-target-trigger" disabled>运行设备…</button>}><ExecutionTargetSelect value={selectedExecutionTarget} onChange={target => void selectExecutionTarget(target)} disabled={['queued', 'running', 'pausing', 'paused'].includes(optimization?.status || '')} options={executionTargetInfo?.options || [{id:'cpu',label:'CPU'},{id:'gpu',label:'GPU / CUDA'},{id:'other',label:'其他路线'}]}/></Suspense><span className="agent-model-chip"><i/>{agentStatus?.configured ? `${agentStatus.provider === 'deepseek' ? 'DeepSeek' : '本地模型'} · ${agentStatus.model}` : '本地引导'}</span><span className="agent-local-chip"><ShieldCheck size={12}/>本机 Runner</span></div><button onClick={() => void sendAgentMessage()} disabled={sending || !chatDraft.trim()}>{sending ? '处理中…' : '发送'}<ArrowRight size={14}/></button></div>
            </div>
          </div>
        </section>}
        {task && <aside className="agent-trial-panel"><div className="agent-trial-heading"><span className="agent-trial-icon"><Workflow size={17}/></span><div><b>试验台</b><small>项目分析与优化进度</small></div><span className={`agent-trial-live ${optimization?.status === 'running' ? 'running' : ''}`}><i/>{optimization?.status === 'running' ? '运行中' : '待命'}</span></div><div className="agent-trial-device"><small>当前运行目标</small><b>{executionTargetInfo?.options.find(option => option.id === selectedExecutionTarget)?.label || (selectedExecutionTarget === 'gpu' ? 'GPU / CUDA' : selectedExecutionTarget === 'other' ? '其他路线' : 'CPU')}</b><span>{executionTargetInfo?.rationale || '正在分析项目语言、依赖和本机设备能力。'}</span></div>{progress?.analysis_summary.diagnostics?.primary_hypothesis && <section className="agent-diagnostic-card"><div><small>静态诊断 · 尚未实测</small><span>{progress.analysis_summary.diagnostics.project_type_confidence} 置信度</span></div><b>{progress.analysis_summary.diagnostics.primary_hypothesis.title}</b><p>{(progress.analysis_summary.diagnostics.primary_hypothesis.evidence || []).slice(0,2).join(' · ')}</p><details><summary>查看方向、验证方法与风险</summary><strong>预期收益（待量化）</strong><span>{progress.analysis_summary.diagnostics.primary_hypothesis.expected_benefit}</span><strong>工程成本</strong><span>{progress.analysis_summary.diagnostics.primary_hypothesis.engineering_cost}</span><strong>验证</strong>{progress.analysis_summary.diagnostics.primary_hypothesis.validation.map(item => <span key={item}>{item}</span>)}<strong>前置条件</strong>{progress.analysis_summary.diagnostics.primary_hypothesis.prerequisites.map(item => <span key={item}>{item}</span>)}<strong>反证信号</strong>{progress.analysis_summary.diagnostics.primary_hypothesis.falsifiers.map(item => <span key={item}>{item}</span>)}<strong>风险</strong>{progress.analysis_summary.diagnostics.primary_hypothesis.risks.map(item => <span key={item}>{item}</span>)}{progress.analysis_summary.diagnostics.hypotheses.length > 1 && <><strong>其他待验证方向</strong>{progress.analysis_summary.diagnostics.hypotheses.slice(1).map(item => <span key={item.category}>{item.title} · {item.confidence}</span>)}</>}</details></section>}{progress && <div className="agent-trial-progress"><div><span>需求信息</span><b>{progress.completed}/{progress.total}</b></div><i><span style={{width:`${progress.percent}%`}}/></i>{progress.items.map(item => <div className={`agent-trial-check ${item.complete ? 'complete' : ''}`} key={item.key}><span>{item.complete ? <Check size={12}/> : <Circle size={11}/>}</span><b>{item.label}</b><small>{item.complete ? '已确认' : '待确认'}</small></div>)}</div>}<div className="agent-trial-metrics">
            <TrialValue label={isFrameRate ? '基线帧率' : '基线'} value={optimization?.baseline_median} unit={trialUnit}/>
            <TrialValue label="当前最佳" value={optimization?.best_median} unit={trialUnit} best/>
            {trialNote && <small className="trial-note">{trialNote}</small>}
            <div className="trial-rounds"><small>候选轮次</small><b>{optimization ? `${optimization.iteration}/${optimization.max_iterations}` : `0/${progress?.optimization_spec.experiment_budget.candidate_iterations || 5}`}</b></div>
          </div>{optimization?.iterations?.length ? <div className="agent-trial-history"><small>最近候选</small>{optimization.iterations.slice(-3).reverse().map((item,index)=><div key={`${item.iteration}-${index}`}><span className={item.status === 'best' ? 'good' : item.status === 'rejected' ? 'bad' : ''}/><span>第 {item.iteration} 轮 · {item.title}</span><b>{item.status === 'best' ? '最佳' : item.status === 'rejected' ? '已淘汰' : item.status === 'generation_failed' ? '生成失败' : item.status}</b></div>)}</div> : <div className="agent-trial-empty">确认目标和验证标准后，试验记录会显示在这里。</div>}{!workspaceStarted && progress?.build_ready && <button className="agent-trial-build" disabled={sending || optimizationSpecDirty} onClick={() => void startBuild()}><Workflow size={15}/>{optimizationSpecDirty ? '请先保存目标变更' : '进入优化工作台'}<ArrowRight size={14}/></button>}{workspaceStarted && <button className="agent-trial-build" onClick={() => setActiveRail('全面优化')}><Activity size={15}/>查看完整试验工作台<ArrowRight size={14}/></button>}</aside>}
        {activeRail === '全面优化' && task && <button className="tools-disclosure" aria-expanded={toolsExpanded} onClick={() => setToolsExpanded(value => !value)}><Settings2 size={17}/>分析工具与 Agent 计划<ChevronDown size={16}/></button>}
        {activeRail !== '总览' && (activeRail !== '全面优化' || !task || toolsExpanded) && <section className="module-screen">
          <div className="eyebrow"><span className="eyebrow-line"/>PERFPILOT WORKSPACE</div>
          <div className="module-title-row"><div><h1>{activeRail === '项目中心' ? '项目' : activeRail === 'CUDA 优化台' ? 'CUDA 专项优化台' : activeRail === 'SkillHub' ? 'SkillHub' : '优化工具'}</h1><p>{activeRail === 'SkillHub' ? '可配置的 Agent 工作流与本机工具能力' : `${projects.find(p => p.id === projectId)?.name || '当前项目'} · ${activeRail === 'CUDA 优化台' ? 'GPU Kernel · CUDA 正确性 · 多轮性能验证' : workspaceStarted ? '当前优化任务' : '开始对话并确认需求后可运行工作流'}`}</p></div><button className="quiet-button" onClick={() => setActiveRail('总览')}><LayoutDashboard size={14}/>返回总览</button></div>
          {activeRail === '全面优化' && <nav className="optimization-tool-tabs" aria-label="优化工具"><button className={optimizationTab === '计划' ? 'selected' : ''} onClick={() => setOptimizationTab('计划')}>Agent 计划</button><button className={optimizationTab === 'CPU 分析' ? 'selected' : ''} onClick={() => setOptimizationTab('CPU 分析')}>CPU 分析</button><button className={optimizationTab === 'GPU 分析' ? 'selected' : ''} onClick={() => setOptimizationTab('GPU 分析')}>GPU 分析</button>{hasCudaProjectFiles && <button className={optimizationTab === 'CUDA 工具' ? 'selected' : ''} onClick={() => setOptimizationTab('CUDA 工具')}>CUDA 工具</button>}<button className={optimizationTab === 'Agent 技能' ? 'selected' : ''} onClick={() => setOptimizationTab('Agent 技能')}>Agent 技能</button></nav>}
          {activeRail === '项目中心' && <div className="module-card"><h3>项目目录</h3><p>项目快照在导入时创建，实验在独立副本运行。</p><div className="module-project-list">{projects.map(project => <div className="module-project-entry" key={project.id}><button className={`module-project-select ${project.id === projectId ? 'selected' : ''}`} onClick={() => selectProject(project.id)}><Folder size={15}/><span>{project.name}</span><small>{project.id === projectId ? '当前项目' : '切换项目'}</small></button><button className="project-delete" title={`删除项目 ${project.name}`} aria-label={`删除项目 ${project.name}`} onClick={() => void deleteProject(project)}><Trash2 size={14}/></button></div>)}</div><button className="quiet-button" onClick={() => setShowImport(true)}><CirclePlus size={14}/>导入另一个项目</button></div>}
          {activeRail === 'SkillHub' && <SkillHubPanel skills={skills} query={skillQuery} onQueryChange={setSkillQuery} onActivate={activateSkill} onInstall={installSkill} onConfigure={() => void openSettings()}/>}
          {activeRail === 'CUDA 优化台' && <div className="cuda-lab-shell">
            <section className="cuda-lab-hero"><div className="cuda-lab-hero-main"><span className="cuda-lab-eyebrow"><Gpu size={17}/> CUDA PERFORMANCE LAB</span><h2>专注真实 GPU Kernel 的优化闭环</h2><p>自动基线、生成 CUDA 候选、编译与正确性验证，再用本机 GPU 多轮测量筛选最佳版本。每个候选仍在隔离副本中运行。</p></div><div className="cuda-lab-chip"><span className={environment?.cuda_compiler && available.cuda_sanitize ? 'ready' : ''}/><div><b>{environment?.cuda_version ? `CUDA ${environment.cuda_version}` : 'CUDA 工具链'}</b><small>{environment?.cuda_compiler ? '编译器已检测' : '等待检测'}</small></div></div></section>
            {!hasCudaProjectFiles ? <section className="cuda-lab-empty"><div className="cuda-lab-empty-icon"><FolderSearch size={24}/></div><h3>{projectId ? '当前项目未检测到 CUDA 源文件' : '先导入一个 CUDA 项目'}</h3><p>{projectId ? '请在左侧切换到包含 .cu 文件的项目，或导入 CUDA 工程。此工作台只对 CUDA 项目开放。' : '从资源管理器选择包含 .cu / .cuh 文件的项目，CUDA 专项分析会自动识别源文件。'}</p><button className="quiet-button" onClick={() => setShowImport(true)}><FolderOpen size={15}/>导入 CUDA 项目</button></section> : <>
              <section className="cuda-lab-overview"><article><small>当前工程</small><b>{projects.find(project => project.id === projectId)?.name || 'CUDA 项目'}</b><span>{cudaSources.length} 个 .cu 编译单元</span></article><article><small>GPU 设备</small><b>{environment?.gpu_devices?.[0] || environment?.gpu_probe || '正在读取设备'}</b><span>{environment?.gpu_devices?.length ? `${environment.gpu_devices.length} 个可见设备` : '请确认驱动与设备状态'}</span></article><article><small>Sanitizer</small><b>{available.cuda_sanitize ? '可运行' : '未就绪'}</b><span>{available.cuda_sanitize ? 'memcheck / racecheck 等检查' : '需要 Compute Sanitizer 与编译链'}</span></article><article><small>Kernel Profiler</small><b>{available.profile_kernel ? 'Nsight Compute 就绪' : '未检测到 Nsight Compute'}</b><span>{available.profile_system ? 'Nsight Systems 也已就绪' : 'Kernel 指标采集暂不可用'}</span></article></section>
              <div className="cuda-lab-grid"><section className="cuda-lab-card cuda-lab-source"><div className="cuda-lab-card-heading"><span><FileCode2 size={16}/></span><div><h3>CUDA 实验目标</h3><p>选择本轮需要编译、检查和分析的 Kernel 源文件。</p></div></div><label className="module-field">主 CUDA 源文件<input list="cuda-source-options" value={cudaSource} onChange={event => { setCudaSource(event.target.value); setBuildApproved(false); setExecutionApproved(false) }} placeholder="例如 src/kernels.cu"/><datalist id="cuda-source-options">{cudaSources.map(path => <option key={path} value={path}/>)}</datalist></label><label className="module-field">附加 CUDA 源文件（每行一个）<textarea value={cudaExtraSources} onChange={event => { setCudaExtraSources(event.target.value); setBuildApproved(false); setExecutionApproved(false) }} rows={3} placeholder={'src/reduction.cu\nsrc/operators.cu'}/></label><div className="cuda-lab-inline-fields"><label className="module-field">Sanitizer 检查<select value={cudaSanitizer} onChange={event => setCudaSanitizer(event.target.value as typeof cudaSanitizer)}><option value="memcheck">memcheck · 内存安全</option><option value="racecheck">racecheck · 线程竞争</option><option value="initcheck">initcheck · 未初始化访问</option><option value="synccheck">synccheck · 同步用法</option></select></label><label className="module-field">Kernel 筛选<input value={cudaKernelFilter} onChange={event => setCudaKernelFilter(event.target.value)} placeholder="留空分析全部 Kernel"/></label></div><div className="cuda-lab-actions"><button className="quiet-button" onClick={() => void runCudaCheck()} disabled={!task || !available.cuda_sanitize || !environment?.cuda_compiler || !executionApproved || !cudaSource.trim() || runnerBusy}><TerminalSquare size={14}/>{runnerBusy ? '正在编译与检查…' : '运行正确性检查'}</button><button className="primary" onClick={() => void runCudaProfile()} disabled={!task || !available.profile_kernel || !environment?.cuda_compiler || !executionApproved || !cudaSource.trim() || runnerBusy}><Gauge size={14}/>{runnerBusy ? '正在采集…' : '采集 Kernel 指标'}</button></div>{cudaRun && <div className={`cuda-result ${cudaRun.status === 'PASSED' ? 'success' : 'failure'}`}><b>{cudaRun.status === 'PASSED' ? `${cudaRun.tool || 'memcheck'} 通过` : `检查结果：${cudaRun.status}`}</b><small>{cudaRun.note || [cudaRun.compile?.stdout, cudaRun.compile?.stderr, (cudaRun.check || cudaRun.memcheck)?.stdout, (cudaRun.check || cudaRun.memcheck)?.stderr].filter(Boolean).join('\n') || '查看报告获取完整运行输出。'}</small></div>}{cudaProfile && <div className={`cuda-result ${cudaProfile.status === 'PROFILED' ? 'success' : 'failure'}`}><b>Nsight Compute：{cudaProfile.status}</b><small>{cudaProfile.note || cudaProfile.compile?.stderr || '查看下方原始 CSV 输出。'} · 指标状态 {cudaProfile.metric_status || '不可用'}</small>{cudaProfile.metrics?.length ? <div className="cuda-metric-list">{cudaProfile.metrics.slice(0, 30).map((metric: any, index: number) => <div key={`${metric.name}-${metric.kernel}-${index}`}><span>{metric.name}{metric.kernel ? ` · ${metric.kernel}` : ''}</span><b>{metric.value} {metric.unit || ''}</b></div>)}</div> : <small>没有可验证的结构化 Kernel 指标；原始输出仅供检查。</small>}{cudaProfile.strategy_hypotheses?.length > 0 && <div className="cuda-strategy-list"><h4>计数器提示 <small>推断 · 待验证</small></h4>{cudaProfile.strategy_hypotheses.map((item: any) => <article key={item.category}><b>{item.title}</b><small>{(item.evidence || []).map((metric: any) => `${metric.name}: ${metric.value} ${metric.unit || ''}`).join(' · ')}</small><p>{item.validation}</p><em>反证：{item.falsifier}</em></article>)}</div>}{cudaProfile.profile?.stdout && <pre>{cudaProfile.profile.stdout}</pre>}</div>}</section>
                <aside className="cuda-lab-card cuda-lab-flow"><span className="cuda-lab-eyebrow">CUDA OPTIMIZATION LOOP</span><h3>{task ? '当前任务的 CUDA 优化流程' : '创建 CUDA 专项任务'}</h3><div className="cuda-lab-steps"><div><i>01</i><span><b>确认运行入口</b><small>Agent 读取项目和 CUDA 构建方式</small></span></div><div><i>02</i><span><b>锁定 GPU / CUDA</b><small>候选必须真正调用 GPU Kernel</small></span></div><div><i>03</i><span><b>正确性与性能验证</b><small>Sanitizer、基线和最多 5 轮对照</small></span></div><div><i>04</i><span><b>保留最佳候选</b><small>只接受正确且实测更快的改动</small></span></div></div>{!task ? <button className="primary cuda-lab-main-action" onClick={() => void startCudaTask()} disabled={busy}><Sparkles size={15}/>{busy ? '正在分析 CUDA 项目…' : '创建 CUDA 专项优化任务'}<ArrowRight size={15}/></button> : !workspaceStarted ? <button className="primary cuda-lab-main-action" onClick={() => setActiveRail('总览')}><Activity size={15}/>继续 Agent 需求确认<ArrowRight size={15}/></button> : <div className="cuda-lab-lock-note"><ShieldCheck size={15}/><span>优化环境已固定为 GPU / CUDA；开始迭代前需要在右侧工作台批准本机执行。</span></div>}</aside></div>
            </>}
          </div>}
          {activeRail === '全面优化' && optimizationTab === '计划' && <div className="module-card"><div className="agent-plan-head"><div><h3>证据驱动的下一步</h3><p>Agent 根据运行证据发起可审阅的工具调用；执行项目代码仍需本机授权。</p></div><button className="primary" onClick={() => void requestAgentPlan()} disabled={!task || planBusy}><Sparkles size={14}/>{planBusy ? '正在分析证据…' : '分析并规划'}</button></div>{agentPlan ? <div className="agent-plan-card"><div className="agent-plan-meta"><span>第 {agentPlan.iteration} 轮</span><span>{agentPlan.model_source && !agentPlan.model_source.startsWith('local_evidence_router') ? `${agentPlan.model_source} Function Call` : '本地证据路由'}</span><span>置信度：{agentPlan.confidence}</span></div><div className="agent-plan-tool-call"><span>工具调用</span><code>{agentPlan.tool_call?.name || 'request_agent_action'}({agentPlan.tool_call?.arguments?.action_id || agentPlan.action_id})</code><small>待你确认后执行；需运行项目代码的动作仍受 Runner 授权与隔离保护。</small></div>{agentPlan.hypothesis && <div><small>待验证假设</small><b>{agentPlan.hypothesis}</b></div>}<div><small>规划依据</small><p>{agentPlan.rationale}</p></div>{agentPlan.evidence_refs?.length > 0 && <div><small>引用证据</small><div className="agent-plan-evidence">{agentPlan.evidence_refs.map((item: string, index: number) => <span key={index}>{item}</span>)}</div></div>}<div><small>预期观察</small><p>{agentPlan.expected_signal}</p></div><button className="quiet-button" onClick={() => runAgentPlanAction(agentPlan.tool_call?.arguments?.action_id || agentPlan.action_id)} disabled={!task || runnerBusy || patchBusy}>{({configure_run:'配置基线入口',run_comparison:'运行基线与候选',profile_cpu:'采集 CPU 热点',profile_memory:'采集内存快照',gpu_migration_assessment:'评估 GPU 迁移',cuda_correctness_debug:'打开 CUDA 检查',cuda_kernel_profiling:'打开 Kernel 分析',pipeline_profiling:'采集系统时间线',generate_candidate_patch:'生成候选 Patch',review_results:'查看实验结论',request_more_evidence:'查看需求对话'} as Record<string,string>)[agentPlan.action_id] || '执行工具调用'}<ArrowRight size={14}/></button></div> : <div className="agent-plan-empty">完成至少一项实验后，Agent 会基于实际证据提出下一步。</div>}<div className="module-actions"><button className="quiet-button" onClick={() => void generateCandidatePatch()} disabled={!task || !agentStatus?.configured || patchBusy}><GitBranch size={14}/>生成候选 Patch</button><button className="quiet-button" onClick={() => void downloadTaskReport()} disabled={!task}><ArrowDownToLine size={14}/>导出任务报告</button></div></div>}
          {activeRail === '全面优化' && optimizationTab === 'CPU 分析' && <div className="module-card"><h3>CPU 热点分析</h3><p>批准基线运行后，Runner 会自动在隔离快照中采集并保存 cProfile 热点；也可以在这里重新采集。</p><button className="primary" onClick={() => void profileCpu()} disabled={!task || !configSaved || !executionApproved || !baselineIsPython || runnerBusy}><Cpu size={14}/>{runnerBusy ? '正在分析…' : '重新采集 CPU 热点'}</button><button className="quiet-button" onClick={() => void profileMemory()} disabled={!task || !configSaved || !executionApproved || !baselineIsPython || runnerBusy}><MemoryStick size={14}/>{runnerBusy ? '正在采集内存…' : '采集内存分配快照'}</button>{memoryProfile && <div className="memory-profile-card"><div><b>Python tracemalloc</b><span>{memoryProfile.metric_status} · {memoryProfile.source || 'python_tracemalloc'}</span></div><strong>{memoryProfile.peak_traced_bytes == null ? '—' : `${(memoryProfile.peak_traced_bytes / 1048576).toFixed(2)} MiB`}</strong><small>{memoryProfile.scope_note || memoryProfile.summary}</small>{memoryProfile.live_allocation_sites?.length ? <div className="memory-site-list">{memoryProfile.live_allocation_sites.slice(0, 10).map((site, index) => <div key={`${site.file}:${site.line}:${index}`}><code>{site.file}:{site.line}</code><span>{site.live_bytes.toLocaleString()} B · {site.live_blocks.toLocaleString()} blocks</span></div>)}</div> : null}</div>}{cpuProfile && <div className="profile-table"><div className="profile-row profile-head"><span>函数</span><span>调用</span><span>自身耗时</span></div>{(cpuProfile.tottime_hotspots || cpuProfile.hotspots).slice(0, 10).map((row, index) => <div className="profile-row" key={`${row.file}:${row.line}:${index}`}><span><b>{row.function}</b><small>{row.file}:{row.line}</small></span><span>{row.calls.toLocaleString()}</span><span>{row.self_seconds.toFixed(6)} s</span></div>)}{cpuProfile.target_functions?.map((row, index) => <div className="profile-row" key={`target:${row.function}:${index}`}><span><b>{row.function}</b><small>{row.file}:{row.line} · 指定函数</small></span><span>{row.calls.toLocaleString()}</span><span>{row.self_seconds.toFixed(6)} s</span></div>)}</div>}{cpuProfile?.strategy_hypotheses?.length ? <div className="cpu-strategy-list"><h4>热点对应的候选方向 <small>静态推断 · 待实验</small></h4>{cpuProfile.strategy_hypotheses.map(item => <article key={`${item.category}:${item.evidence.file}:${item.evidence.line}`}><div><b>{item.title}</b><span>{item.confidence} 置信度</span></div><small>{item.evidence.file}:{item.evidence.line} · {item.evidence.function} · {item.evidence.calls.toLocaleString()} 次 · 自身 {item.evidence.self_seconds.toFixed(6)} s</small><ul>{item.options.map(option => <li key={option}>{option}</li>)}</ul><p>{item.validation}</p><em>反证：{item.falsifier}</em></article>)}</div> : cpuProfile?.status === 'PROFILED' && <div className="cpu-strategy-empty">当前热点没有匹配到可解释的静态模式；保留实测排行，Agent 会结合源码继续分析，不会把 GPU 迁移当作默认答案。</div>}</div>}
          {activeRail === '全面优化' && optimizationTab === 'GPU 分析' && <><div className="module-card"><h3>GPU 迁移评估</h3><p>结合 CPU 热点和项目上下文，评估 GPU 迁移价值；这是分析建议，不代表已测得加速。</p><button className="primary" onClick={() => void assessGpuMigration()} disabled={!task || !cpuProfile || runnerBusy}><Gauge size={14}/>评估 GPU 迁移</button>{gpuDiagnosis && <div className="diagnosis-card"><b>{gpuDiagnosis.route === 'gpu_candidate' ? '值得验证 GPU 路线' : gpuDiagnosis.route === 'cpu_first' ? '建议先优化 CPU 路径' : '需要更多证据'}</b><p>{gpuDiagnosis.recommendation}</p><small>风险：{(gpuDiagnosis.risks || []).join(' · ') || '未列出'}</small></div>}</div><div className="module-card system-profile-card"><div className="system-profile-heading"><div><h3>Nsight Systems 时间线</h3><p>在隔离项目副本中运行已配置的基线命令，采集 CUDA、NVTX 和操作系统运行时事件。</p></div><span className={`skill-badge ${available.profile_system ? 'ready' : ''}`}>{available.profile_system ? 'NSYS READY' : '未检测到 nsys'}</span></div><div className="tool-availability"><span className={configSaved ? 'available' : 'missing'}/>{configSaved ? '基线命令已保存' : '请先保存运行配置'}<span className={executionApproved ? 'available' : 'missing'}/>{executionApproved ? '本次会话已批准执行' : '需要勾选本机执行批准'}</div><button className="primary" onClick={() => void runSystemProfile()} disabled={!task || !configSaved || !executionApproved || !available.profile_system || runnerBusy}><Activity size={14}/>{runnerBusy ? '正在采集系统时间线…' : '采集基线时间线'}</button>{systemProfile && <div className={`cuda-result ${systemProfile.status === 'PROFILED' ? 'success' : 'failure'}`}><b>Nsight Systems：{systemProfile.status}</b><small>{systemProfile.note || systemProfile.profile?.stderr || systemProfile.stage_failure?.stderr || '查看报告状态和采集输出。'}</small>{systemProfile.artifact && <button className="quiet-button" onClick={() => void downloadSystemProfile()}><ArrowDownToLine size={13}/>下载 .nsys-rep 时间线</button>}<pre>{systemProfile.profile?.stdout || systemProfile.profile?.stderr || systemProfile.stage_failure?.stdout || systemProfile.stage_failure?.stderr || ''}</pre></div>}</div></>}
          {activeRail === '全面优化' && optimizationTab === 'CUDA 工具' && <div className="module-card"><h3>CUDA 正确性与 Kernel 分析</h3><p>主文件与附加 .cu 文件会在临时项目副本中一起编译，再运行 Sanitizer 或 Nsight Compute。项目自定义构建可配置在工作区的构建命令中。</p><label className="module-field">主 CUDA 源文件<input value={cudaSource} onChange={e => { setCudaSource(e.target.value); setBuildApproved(false); setExecutionApproved(false) }} placeholder="例如 cuda/main.cu"/></label><label className="module-field">附加 CUDA 源文件（每行一个，可留空）<textarea value={cudaExtraSources} onChange={e => { setCudaExtraSources(e.target.value); setBuildApproved(false); setExecutionApproved(false) }} rows={3} placeholder={'例如：\ncuda/kernels.cu\ncuda/reduction.cu'}/></label><label className="module-field">检查类型<select value={cudaSanitizer} onChange={e => setCudaSanitizer(e.target.value as typeof cudaSanitizer)}><option value="memcheck">memcheck · 越界与非法访问</option><option value="racecheck">racecheck · shared memory 竞争</option><option value="initcheck">initcheck · 未初始化内存</option><option value="synccheck">synccheck · 同步原语使用</option></select></label><label className="module-field">Kernel 名称筛选（可选）<input value={cudaKernelFilter} onChange={e => setCudaKernelFilter(e.target.value)} placeholder="例如 vector_add"/></label><div className="tool-availability"><span className={environment?.cuda_host_compiler ? 'available' : 'missing'}/>{environment?.cuda_host_compiler ? 'MSVC 主机编译器可用' : '未检测到 C++ 主机编译器'}<span className={available.cuda_sanitize ? 'available' : 'missing'}/>{available.cuda_sanitize ? 'Compute Sanitizer 可用' : 'CUDA 检查链未就绪'}<span className={available.profile_kernel ? 'available' : 'missing'}/>{available.profile_kernel ? 'Nsight Compute 可用' : 'Nsight Compute 未安装'}</div><div className="module-actions"><button className="primary" onClick={() => void runCudaProfile()} disabled={!task || !available.profile_kernel || !environment?.cuda_compiler || !executionApproved || !cudaSource.trim() || runnerBusy}><Gauge size={14}/>{runnerBusy ? '正在采集…' : '采集 Kernel 指标'}</button><button className="quiet-button" onClick={() => void runCudaCheck()} disabled={!task || !available.cuda_sanitize || !environment?.cuda_compiler || !executionApproved || !cudaSource.trim() || runnerBusy}><TerminalSquare size={14}/>{runnerBusy ? '正在编译并检查…' : `编译并运行 ${cudaSanitizer}`}</button></div>{cudaRun && <div className={`cuda-result ${cudaRun.status === 'PASSED' ? 'success' : 'failure'}`}><b>{cudaRun.status === 'PASSED' ? `${cudaRun.tool || 'memcheck'} 通过` : `检查结果：${cudaRun.status}`}</b><small>{cudaRun.note || [cudaRun.compile?.stdout, cudaRun.compile?.stderr, (cudaRun.check || cudaRun.memcheck)?.stdout, (cudaRun.check || cudaRun.memcheck)?.stderr].filter(Boolean).join('\n') || '查看报告获取完整运行输出。'}</small></div>}{cudaProfile && <div className={`cuda-result ${cudaProfile.status === 'PROFILED' ? 'success' : 'failure'}`}><b>Nsight Compute：{cudaProfile.status}</b><small>{cudaProfile.note || cudaProfile.compile?.stderr || '查看下方原始 CSV 输出。'} · 指标状态 {cudaProfile.metric_status || '不可用'}</small>{cudaProfile.metrics?.length ? <div className="cuda-metric-list">{cudaProfile.metrics.slice(0, 30).map((metric: any, index: number) => <div key={`${metric.name}-${metric.kernel}-${index}`}><span>{metric.name}{metric.kernel ? ` · ${metric.kernel}` : ''}</span><b>{metric.value} {metric.unit || ''}</b></div>)}</div> : <small>没有可验证的结构化 Kernel 指标；原始输出仅供检查。</small>}{cudaProfile.strategy_hypotheses?.length > 0 && <div className="cuda-strategy-list"><h4>计数器提示 <small>推断 · 待验证</small></h4>{cudaProfile.strategy_hypotheses.map((item: any) => <article key={item.category}><b>{item.title}</b><small>{(item.evidence || []).map((metric: any) => `${metric.name}: ${metric.value} ${metric.unit || ''}`).join(' · ')}</small><p>{item.validation}</p><em>反证：{item.falsifier}</em></article>)}</div>}{cudaProfile.profile?.stdout && <pre>{cudaProfile.profile.stdout}</pre>}{cudaProfile.profile?.stderr && <pre>{cudaProfile.profile.stderr}</pre>}</div>}</div>}
          {activeRail === '实验中心' && <div className="module-card"><h3>可复现实验</h3><p>基线与候选从干净项目副本启动，记录耗时分布和输出一致性。</p><button className="primary" onClick={() => void runComparison()} disabled={!task || !configSaved || !executionApproved || runnerBusy}><Workflow size={14}/>{patchStatus === 'applied' ? '运行候选对照' : '自动采集基线与热点'}</button>{runResult && <div className="diagnosis-card"><b>{runResult.comparison?.decision === 'HARD_CONSTRAINT_FAILED' ? '候选违反硬约束' : runResult.comparison?.constraint_status === 'inconclusive' ? '约束无法验证' : '相对改善'}：{runResult.comparison?.relative_improvement_percent == null ? '暂无结论' : `${runResult.comparison.relative_improvement_percent}%`}</b><p>{runResult.comparison?.note || runResult.status}</p></div>}</div>}
          {activeRail === '全面优化' && optimizationTab === 'Agent 技能' && <SkillHubPanel skills={skills} query={skillQuery} onQueryChange={setSkillQuery} onActivate={activateSkill} onInstall={installSkill} onConfigure={() => void openSettings()}/>}
        </section>}
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/>PERFORMANCE ENGINEERING AGENT</div><h1>让性能优化，有据可循<span className="green">.</span></h1><p>从真实瓶颈出发，用可复现的实验验证每一次改进。</p></div><button className="quiet-button" onClick={() => setShowImport(true)}><CirclePlus size={16}/>导入项目</button></section>

        <section className="hero-card"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-content"><div className="hero-tag"><Sparkles size={13}/> NEW OPTIMIZATION TASK</div><h2>从一个性能目标开始</h2><p>描述你想优化什么，PerfPilot 会先检查工程与验证条件，再规划一条可审查的实验路径。</p><div className="goal-composer">{renderSlashSkillMenu('goal')}<div className="composer-icon"><Activity size={17}/></div><textarea value={goal} onChange={event => updateSlashDraft(event.target.value, 'goal')} onKeyDown={onGoalComposerKeyDown} rows={2} placeholder="目标或输入 / 选择 Skill" aria-label="性能优化目标"/><button onClick={() => void createTask()} disabled={busy || !goal.trim()}>{busy ? '创建中…' : '创建优化任务'}<ArrowRight size={16}/></button></div><div className="hero-hints"><span><ShieldCheck size={13}/>正确性优先</span><i/><span><GitBranch size={13}/>隔离候选 Patch</span><i/><span><Timer size={13}/>可复现实验</span></div></div><div className="hero-graphic"><div className="graphic-ring ring-a"/><div className="graphic-ring ring-b"/><div className="graphic-core"><Activity size={23}/></div><div className="graphic-label label-top">BASELINE <b>—</b></div><div className="graphic-label label-right">VERIFY <b>✓</b></div><div className="graphic-label label-bottom">OPTIMIZE <b>↗</b></div><div className="graphic-cross cross-a"/><div className="graphic-cross cross-b"/></div><div className="hero-index">01 <span>/ 04</span></div></section>

        {task && (activeRail === '全面优化' || (activeRail === 'CUDA 优化台' && hasCudaProjectFiles)) && <OptimizationWorkbench
          taskId={task.id} projectName={projects.find(project => project.id === projectId)?.name || '当前项目'} onOpenProject={() => setActiveRail('项目中心')} goal={progress?.optimization_spec.user_goal || goal} projectType={progress?.analysis_summary.diagnostics?.project_type || '项目画像分析中'} primaryMetricLabel={runMetricLabel} objectiveDirection={runObjective} hardConstraints={progress?.optimization_spec.hard_constraints || { preserve_functional_output: true, max_memory_mb: null, max_runtime_ms: null, accuracy_tolerance: null }} diagnostics={progress?.analysis_summary.diagnostics || null} experimentBudget={progress?.optimization_spec.experiment_budget} secondaryObjectives={progress?.optimization_spec.secondary_objectives} objectiveWeights={progress?.optimization_spec.objective_weights} patchProposal={patchProposal} patchStatus={patchStatus}
          patchBusy={patchBusy} optimization={optimization} agentPlan={agentPlan} onViewAgentPlan={() => { setToolsExpanded(true); setActiveRail('全面优化'); setOptimizationTab('计划') }} cpuProfile={cpuProfile}
          experimentHistory={experimentHistory} events={events}
          executionTargetInfo={executionTargetInfo} selectedExecutionTarget={activeRail === 'CUDA 优化台' ? 'gpu' : selectedExecutionTarget} fixedExecutionTarget={activeRail === 'CUDA 优化台' ? 'gpu' : undefined}
          onSelectExecutionTarget={target => void selectExecutionTarget(target)}
          knowledgeSources={knowledgeSources} knowledgeQuery={knowledgeQuery} setKnowledgeQuery={setKnowledgeQuery}
          knowledgeBusy={knowledgeBusy} knowledgeMessage={knowledgeMessage} onSearchKnowledge={() => void searchProjectKnowledge()}
          runMetric={runMetric} setRunMetric={value => { setRunMetric(value); setRunMetricLabel(value === 'startup_time_ms' ? '启动至就绪时间（ms）' : value === 'latency_ms' ? '请求级 P95 延迟（ms）' : value === 'total_runtime_ms' ? '端到端运行时间' : value === 'throughput' ? '吞吐量（items/s）' : value === 'io_requests_per_second' ? 'I/O 请求吞吐（requests/s）' : value === 'read_bytes' ? '进程读取字节' : value === 'write_bytes' ? '进程写入字节' : value === 'peak_memory_mb' ? '进程峰值 RSS' : value === 'peak_vram_gb' ? '进程峰值显存（GiB）' : value === 'vision_fps' ? '视觉项目 FPS' : '程序输出指标'); setConfigSaved(false) }} runMetricLabel={runMetricLabel} setRunMetricLabel={value => { setRunMetricLabel(value); setConfigSaved(false) }} readinessMarker={readinessMarker} setReadinessMarker={value => { setReadinessMarker(value); setConfigSaved(false); setExecutionApproved(false) }} runObjective={runObjective} setRunObjective={value => { setRunObjective(value); setConfigSaved(false) }}
          runTimeoutSeconds={runTimeoutSeconds} setRunTimeoutSeconds={value => { setRunTimeoutSeconds(value); setConfigSaved(false) }}
          isolationBackend={isolationBackend} setIsolationBackend={value => { setIsolationBackend(value); setConfigSaved(false); setExecutionApproved(false); if (value === 'wsl_bubblewrap') { setMaxCpuSeconds(0); setMaxProcessRssMb(0); setMaxProcessTreeCpuSeconds(0); setMaxProcessTreeRssMb(0); setMaxProcessCount(0); if (runMetric === 'peak_memory_mb' || runMetric === 'peak_vram_gb') { setRunMetric('total_runtime_ms'); setRunMetricLabel('端到端运行时间') } } }} isolationBackends={isolationBackends}
          maxOutputMb={maxOutputMb} setMaxOutputMb={value => { setMaxOutputMb(value); setConfigSaved(false); setExecutionApproved(false) }}
          maxCpuSeconds={maxCpuSeconds} setMaxCpuSeconds={value => { setMaxCpuSeconds(value); setConfigSaved(false) }}
          maxProcessRssMb={maxProcessRssMb} setMaxProcessRssMb={value => { setMaxProcessRssMb(value); setConfigSaved(false) }}
          maxProcessTreeCpuSeconds={maxProcessTreeCpuSeconds} setMaxProcessTreeCpuSeconds={value => { setMaxProcessTreeCpuSeconds(value); setConfigSaved(false) }}
          maxProcessTreeRssMb={maxProcessTreeRssMb} setMaxProcessTreeRssMb={value => { setMaxProcessTreeRssMb(value); setConfigSaved(false) }}
          maxWorkingTreeMb={maxWorkingTreeMb} setMaxWorkingTreeMb={value => { setMaxWorkingTreeMb(value); setConfigSaved(false) }}
          maxProcessCount={maxProcessCount} setMaxProcessCount={value => { setMaxProcessCount(value); setConfigSaved(false) }}
          verificationType={verificationType} setVerificationType={value => { setVerificationType(value); setConfigSaved(false) }}
          baselineCommand={baselineCommand} setBaselineCommand={value => { setBaselineCommand(value); setConfigSaved(false); setExecutionApproved(false) }}
          candidateCommand={candidateCommand} setCandidateCommand={value => { setCandidateCommand(value); setConfigSaved(false); setExecutionApproved(false) }}
          buildCommand={buildCommand} setBuildCommand={value => { setBuildCommand(value); setConfigSaved(false); setBuildApproved(false); setExecutionApproved(false) }}
          testCommand={testCommand} setTestCommand={value => { setTestCommand(value); setConfigSaved(false); setBuildApproved(false); setExecutionApproved(false) }}
          configSaved={configSaved} projectContextShareAllowed={Boolean(settingsDraft?.privacy.share_project_context)}
          buildApprovalRequired={Boolean(buildCommand.trim() || testCommand.trim() || activeRail === 'CUDA 优化台' || optimizationTab === 'CUDA 工具' || (selectedExecutionTarget === 'gpu' && containsCudaSource(projectTrees[projectId] || [])))}
          buildApproved={buildApproved} setBuildApproved={setBuildApproved}
          executionApproved={executionApproved} setExecutionApproved={setExecutionApproved}
          runnerBusy={runnerBusy} onStartOptimization={() => void startAutonomousOptimization(activeRail === 'CUDA 优化台' ? 'gpu' : undefined)} onCancelOptimization={() => void cancelAutonomousOptimization()}
          onPauseOptimization={() => void controlAutonomousOptimization('pause')} onResumeOptimization={() => void controlAutonomousOptimization('resume')}
          onSaveConfig={() => void saveRunConfig()} onGeneratePatch={() => void generateCandidatePatch()}
          onRollback={() => void rollbackCandidatePatch()} onSelectCandidateVersion={versionId => void selectCandidateVersion(versionId)} onExport={() => void downloadTaskReport()}
          onExportProject={() => void downloadOptimizedProject()} exportProjectBusy={projectExportBusy} exportProjectMessage={projectExportMessage}
          visionPreviewAvailable={containsOnnxVideoProject(projectTrees[projectId] || [])} visionMetricsAvailable={containsOnnxVideoProject(projectTrees[projectId] || [])} visionPreviewUrl={visionPreviewUrl}
          visionPreviewBusy={visionPreviewBusy} visionPreviewMessage={visionPreviewMessage} onRunVisionPreview={() => void runVisionPreview()}
        />}

        <section className="section-heading overview-heading"><div><div className="eyebrow">SYSTEM OVERVIEW</div><h3>优化工作区</h3></div><button className="text-button">查看全部 <ArrowRight size={14}/></button></section>
        <section className="stats-grid"><article className="stat-card"><div className="stat-top"><span>已导入项目</span><FileCode2 size={16}/></div><div className="stat-value">{projects.length.toString().padStart(2, '0')}<small>个项目</small></div><div className="stat-foot"><span className="stat-dot green-dot"/>本地工程空间</div></article><article className="stat-card"><div className="stat-top"><span>运行环境</span><HardDrive size={16}/></div><div className="stat-value stat-word">{environment ? '已连接' : '检测中'}</div><div className="stat-foot"><span className="stat-dot green-dot"/>API · SQLite Runner</div></article><article className="stat-card"><div className="stat-top"><span>CUDA 工具链</span><MemoryStick size={16}/></div><div className="stat-value stat-word">{available.cuda_sanitize ? (available.profile_kernel && available.profile_system ? '完整就绪' : '部分就绪') : '待检查'}</div><div className="stat-foot"><span className={`stat-dot ${available.cuda_sanitize && available.profile_kernel ? 'green-dot' : 'amber-dot'}`}/>{available.cuda_sanitize ? `Sanitizer · NCU ${available.profile_kernel ? '就绪' : '缺失'} · NSYS ${available.profile_system ? '就绪' : '缺失'}` : '需检查驱动与工具'}</div></article><article className="stat-card accent-stat"><div className="stat-top"><span>实验可信度</span><ShieldCheck size={16}/></div><div className="stat-value stat-word">证据优先</div><div className="stat-foot"><span className="stat-dot green-dot"/>无基线不报告优化成功</div></article></section>

        <section className="lower-grid"><article className="panel recent-panel"><div className="panel-heading"><div><h3>最近的优化任务</h3><p>任务进度与实验结论</p></div><button className="more-button">···</button></div>{task ? <div className="recent-task"><div className="recent-icon"><Activity size={17}/></div><div className="recent-copy"><b>{goal}</b><small>PerfPilot · {task.status}</small></div><span className="status-pill"><i/>需求确认</span><ArrowRight size={16}/></div> : <div className="empty-state"><div className="empty-icon"><Workflow size={22}/></div><b>还没有优化任务</b><span>创建一个任务，开始收集真实的性能证据。</span><button onClick={() => document.querySelector('textarea')?.focus()}>开始一个任务 <ArrowRight size={14}/></button></div>}</article><article className="panel activity-panel"><div className="panel-heading"><div><h3>Runner 能力</h3><p>当前设备可用工具</p></div><button className="more-button"><ArrowDownToLine size={15}/></button></div><div className="tool-list">{Object.entries(available).map(([name, value]) => <div className="tool-item" key={name}><span className={`tool-indicator ${value ? 'on' : ''}`}/><span>{name}</span><small>{value ? 'AVAILABLE' : 'NOT FOUND'}</small></div>)}</div><div className="runner-footnote"><TriangleAlert size={14}/>未检测到的 Profiling 工具不会产生模拟结果。</div></article></section>
        <footer>PERFPILOT <span>·</span> LOCAL-FIRST PERFORMANCE ENGINEERING <span className="footer-right">MVP 0.1.0</span></footer>
      </div>
      {fileEditorOpen && <section className="file-editor-overlay" aria-label="项目文件预览"><header className="file-editor-toolbar"><button className="editor-back-agent" onClick={() => setFileEditorOpen(false)}><ArrowLeft size={16}/><span>返回 Agent</span></button><div className="editor-file-tab">{filePreview ? <ProjectFileIcon name={filePreview.path}/> : <FileCode2 size={14}/>}<span>{filePreview?.path || selectedFilePath.split(':').slice(1).join(':')}</span></div><span className="editor-readonly"><ShieldCheck size={13}/>只读快照</span></header><div className="file-editor-body">{filePreviewBusy ? <div className="file-editor-empty">正在读取文件…</div> : filePreviewError ? <div className="file-editor-empty error">{filePreviewError}</div> : filePreview ? <div className="file-code-view"><div className="file-line-numbers" aria-hidden="true">{filePreview.content.split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}</div><pre><Suspense fallback={<code>{filePreview.content}</code>}><HighlightedCode content={filePreview.content} language={filePreview.language}/></Suspense></pre></div> : <div className="file-editor-empty">选择一个项目文件以查看内容。</div>}</div><footer className="file-editor-status"><span>{filePreview?.language || 'TEXT'}</span><span>{filePreview ? `${filePreview.content.split('\n').length.toLocaleString()} 行 · ${filePreview.bytes.toLocaleString()} 字节` : 'PerfPilot 项目快照'}</span></footer></section>}
    </main>
    <Dialog.Root open={showImport} onOpenChange={nextOpen => { if (nextOpen || !importBusy) setShowImport(nextOpen) }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-backdrop" />
        <Dialog.Content className="modal import-modal import-dialog-content" onEscapeKeyDown={event => { if (importBusy) event.preventDefault() }} onInteractOutside={event => { if (importBusy) event.preventDefault() }}>
          <Dialog.Close asChild><button className="modal-close" aria-label="关闭导入窗口" disabled={importBusy}><X size={16}/></button></Dialog.Close>
          <div className="modal-icon"><FolderOpen size={20}/></div>
          <Dialog.Title asChild><h2>导入本地项目</h2></Dialog.Title>
          <Dialog.Description asChild><p>从资源管理器选择项目文件夹。PerfPilot 会复制文件到本地快照，并排除密钥文件和常见生成目录；导入时不会执行代码。</p></Dialog.Description>
          <input ref={el => { folderInputRef.current = el; el?.setAttribute('webkitdirectory', '') }} className="folder-picker-input" type="file" multiple onChange={e => { const files = Array.from(e.currentTarget.files || []); setFolderFiles(files); const firstPath = files[0]?.webkitRelativePath || ''; if (firstPath) setFolderName(firstPath.split('/')[0]); e.currentTarget.value = '' }} />
          <button className="folder-picker-button" onClick={() => folderInputRef.current?.click()} disabled={importBusy}><FolderOpen size={16}/><span>{folderFiles.length ? '重新选择文件夹' : '在资源管理器中选择文件夹'}</span><ArrowRight size={14}/></button>
          {folderFiles.length > 0 && <div className="folder-selection"><span className="folder-selection-dot"/><b>{folderFiles.length.toLocaleString()} 个文件已选择</b><small>{folderFiles.reduce((total, file) => total + file.size, 0) > 1024 * 1024 ? `${(folderFiles.reduce((total, file) => total + file.size, 0) / (1024 * 1024)).toFixed(1)} MiB` : `${Math.ceil(folderFiles.reduce((total, file) => total + file.size, 0) / 1024)} KiB`}</small></div>}
          <label>项目显示名称<input value={folderName} onChange={e => setFolderName(e.target.value)} placeholder="默认使用所选文件夹名称"/></label>
          <button className="primary wide" onClick={() => void importFolderProject()} disabled={!folderFiles.length || importBusy}><FolderOpen size={15}/>{importBusy ? '正在导入文件夹…' : '导入所选文件夹'}</button>
          <div className="import-divider"><span>或上传 ZIP 压缩包</span></div>
          <label>项目 ZIP<input type="file" accept=".zip,application/zip" onChange={e => setZipFile(e.target.files?.[0] || null)}/></label>
          <button className="quiet-button wide" onClick={() => void importZipProject()} disabled={!zipFile || importBusy}>{importBusy ? '正在安全解压…' : '上传 ZIP 并导入'}<ArrowRight size={14}/></button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <DestructiveConfirmationDialog open={Boolean(pendingConfirmation)} title={pendingConfirmation?.title || ''} description={pendingConfirmation?.description || ''} confirmLabel={pendingConfirmation?.confirmLabel || '确认'} returnFocusRef={confirmationReturnFocusRef} fallbackFocusSelector=".tree-heading button" onCancel={() => setPendingConfirmation(null)} onConfirm={() => {
      const action = pendingConfirmation
      if (!action || confirmationBusyRef.current) return
      confirmationBusyRef.current = true
      setPendingConfirmation(null)
      void Promise.resolve().then(() => action.onConfirm()).catch(cause => setError(String(cause))).finally(() => { confirmationBusyRef.current = false })
    }}/>
    <GlobalSearch open={globalSearchOpen} projects={projects} tasks={taskRecords} onClose={() => setGlobalSearchOpen(false)} onSelectProject={project => { selectProject(project.id); setActiveRail('项目中心') }} onSelectTask={record => { void openTask(record) }}/>
    {showSettings && <SettingsCenter config={settingsDraft} apiKeyDraft={apiKeyDraft} setApiKeyDraft={setApiKeyDraft} settingsBusy={settingsBusy} settingsMessage={settingsMessage} modelProbe={modelProbe} onUpdate={setSettingsDraft} onSave={() => void saveAgentSettings()} onTest={() => void testAgentConnection()} onRunShadow={() => void runModelShadowEvaluation()} shadowBusy={shadowEvalBusy} memories={agentMemories} projectId={projectId} projectName={projects.find(project => project.id === projectId)?.name || ''} onCreateMemory={createAgentMemory} onUpdateMemory={updateAgentMemory} onDeleteMemory={deleteAgentMemory} onClose={() => setShowSettings(false)}/>}
  </div>
}
