import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { Activity, ArrowDownToLine, ArrowRight, BookOpen, Check, Circle, Clock3, Cpu, ExternalLink, FileCode2, GitBranch, Globe2, LoaderCircle, Package, Pause, Play, RotateCcw, ShieldCheck, Sparkles, Square, Trophy, Video } from 'lucide-react'
import Button from './primitives/Button'

const API = 'http://127.0.0.1:8765/api'

type PatchProposal = { title: string; summary: string; unified_diff: string; changed_files: string[]; technique?: string | null; knowledge_sources?: { title: string; url: string; source_kind?: string; path?: string | null; line_start?: number | null; line_end?: number | null }[] }
type CpuProfile = { hotspots?: { function: string; calls: number; self_seconds: number; file?: string; line?: number }[]; tottime_hotspots?: { function: string; calls: number; self_seconds: number; file?: string; line?: number }[] }
type IterationMetric = { label: string; median: number | null; unit: string; status: string; sample_count?: number }
type PatchIntegrity = { status: 'verified'; source_manifest_sha256: string; candidate_manifest_sha256: string; unchanged_file_count: number; changed_files: string[] }
type Iteration = { iteration: number; title: string; summary: string; hypothesis?: string; technique?: string | null; execution_trace?: { step: string; tool: string; tool_id?: string; operation_id?: string; status: string; detail?: string }[]; status: string; median: number | null; improvement_percent: number | null; correctness_status: string; constraint_status?: string; accuracy_constraint?: { status: string; actual_drop?: number }; pareto_status?: string; metric_results?: Record<string, IterationMetric>; changed_files: string[]; unified_diff?: string; candidate_version_id?: string; patch_integrity?: PatchIntegrity }
type DiagnosticHypothesis = { category: string; title: string; confidence: string; evidence: string[]; validation: string[]; prerequisites: string[]; falsifiers: string[]; expected_benefit: string; engineering_cost: string; risks: string[]; evidence_level: string; tool_readiness?: DiagnosticToolReadiness }
type DiagnosticToolReadiness = { status: 'ready' | 'partial' | 'unavailable'; available_count: number; required_count: number; evidence_level: string; note: string; tools: { id: string; available: boolean; unavailable_reason?: string | null }[] }
type ParetoPoint = { source: string; iteration?: number | null; title: string; experiment_id: string; metrics: Record<string, { value: number; direction: 'minimize' | 'maximize'; unit: string }>; changed_files: string[]; weighted_score?: number | null }
type AgentPlan = { iteration: number; action_id: string; tool_call?: { arguments?: { action_id?: string } }; hypothesis?: string; rationale: string; expected_signal: string; confidence: string; model_source?: string; created_at?: string }
type MeasurementProgress = {
  kind: 'baseline' | 'candidate'
  iteration: number
  phase: 'queued' | 'warmup' | 'sampling' | 'verifying'
  completed: number
  total: number
}
type OptimizationState = { status: 'queued' | 'running' | 'pausing' | 'paused' | 'complete' | 'failed' | 'cancelled'; stage: string; resume_stage?: string; pause_requested?: boolean; iteration: number; max_iterations: number; samples_per_candidate?: number; warmup_runs?: number; no_improvement: number; baseline_median?: number | null; best_median: number | null; best_improvement_percent?: number; current_best_selection?: { source: string; experiment_id: string; reason: string; changed_files?: string[]; iteration?: number; improvement_percent?: number | null; correctness_status: string; constraint_status: string; comparison_status: string }; candidate_versions?: { version_id: string }[]; pareto_frontier?: ParetoPoint[]; pareto_recommendation?: { experiment_id: string; title: string; weighted_score: number | null; weights: Record<string, number>; explanation: string }; pareto_status?: string; metric?: string; metric_label?: string; objective?: string; stop_reason?: string | null; cancel_requested?: boolean; error?: string | null; iterations: Iteration[]; measurement_progress?: MeasurementProgress }
type ExecutionTargetInfo = { selected: string; recommended: string; rationale: string; confidence: string; evidence: string[]; capabilities: { gpu_available: boolean; cuda_compiler: boolean; cuda_kernels: number; gpu_framework: boolean; gpu_backends?: string[]; languages: string[] }; options: { id: string; label: string; description: string }[] }
type KnowledgeSource = { id: string; query: string; title: string; url: string; domain: string; snippet: string; fetched_at: string; source_kind?: string; path?: string; line_start?: number; line_end?: number; matched_terms?: string[]; score?: number; metadata?: { published_at?: string; modified_at?: string; version_hint?: string; license_hint?: string; technology_versions?: string[]; verification?: string; applicability?: { technology: string; page_version: string; status: string; detail: string }[] } }
type EvidenceRecord = { id: string; evidence_type: string; source: string; status: string; summary: string; observed_at: string; data?: Record<string, unknown> }

type Props = {
  taskId: string
  projectName: string
  onOpenResults: () => void
  goal: string
  experimentBudget?: { candidate_iterations: number; samples_per_candidate: number; warmup_runs: number; adaptive_extra_samples?: number; adaptive_cv_threshold_percent?: number }
  secondaryObjectives?: string[]
  objectiveWeights?: Record<string, number>
  patchProposal: PatchProposal | null
  patchStatus: string
  patchBusy: boolean
  optimization: OptimizationState | null
  agentPlan?: AgentPlan | null
  onViewAgentPlan?: () => void
  cpuProfile: CpuProfile | null
  experimentHistory: any[]
  events: { type: string; payload: any; created_at: string }[]
  executionTargetInfo: ExecutionTargetInfo | null
  selectedExecutionTarget: string
  fixedExecutionTarget?: string
  projectType: string
  primaryMetricLabel: string
  objectiveDirection: 'minimize' | 'maximize'
  hardConstraints: { preserve_functional_output: boolean; max_memory_mb: number | null; max_runtime_ms: number | null; accuracy_tolerance: number | null }
  diagnostics?: { primary_hypothesis: DiagnosticHypothesis; hypotheses: DiagnosticHypothesis[]; project_type_confidence: string; recommended_next_step: string; measured: boolean; tool_readiness?: DiagnosticToolReadiness } | null
  onSelectExecutionTarget: (target: string) => void
  knowledgeSources: KnowledgeSource[]
  knowledgeQuery: string
  setKnowledgeQuery: Dispatch<SetStateAction<string>>
  knowledgeBusy: boolean
  knowledgeMessage: string
  onSearchKnowledge: () => void
  runMetric: 'total_runtime_ms' | 'startup_time_ms' | 'latency_ms' | 'throughput' | 'io_requests_per_second' | 'read_bytes' | 'write_bytes' | 'stdout_numeric' | 'peak_memory_mb' | 'peak_vram_gb' | 'vision_fps'
  setRunMetric: Dispatch<SetStateAction<'total_runtime_ms' | 'startup_time_ms' | 'latency_ms' | 'throughput' | 'io_requests_per_second' | 'read_bytes' | 'write_bytes' | 'stdout_numeric' | 'peak_memory_mb' | 'peak_vram_gb' | 'vision_fps'>>
  runMetricLabel: string
  setRunMetricLabel: Dispatch<SetStateAction<string>>
  readinessMarker: string
  setReadinessMarker: Dispatch<SetStateAction<string>>
  runObjective: 'minimize' | 'maximize'
  setRunObjective: Dispatch<SetStateAction<'minimize' | 'maximize'>>
  runTimeoutSeconds: number
  setRunTimeoutSeconds: Dispatch<SetStateAction<number>>
  isolationBackend: 'process_copy' | 'wsl_bubblewrap'
  setIsolationBackend: Dispatch<SetStateAction<'process_copy' | 'wsl_bubblewrap'>>
  isolationBackends: { id: string; label: string; available: boolean; reason?: string }[]
  maxOutputMb: number
  setMaxOutputMb: Dispatch<SetStateAction<number>>
  maxCpuSeconds: number
  setMaxCpuSeconds: Dispatch<SetStateAction<number>>
  maxProcessRssMb: number
  setMaxProcessRssMb: Dispatch<SetStateAction<number>>
  maxProcessTreeCpuSeconds: number
  setMaxProcessTreeCpuSeconds: Dispatch<SetStateAction<number>>
  maxProcessTreeRssMb: number
  setMaxProcessTreeRssMb: Dispatch<SetStateAction<number>>
  maxWorkingTreeMb: number
  setMaxWorkingTreeMb: Dispatch<SetStateAction<number>>
  maxProcessCount: number
  setMaxProcessCount: Dispatch<SetStateAction<number>>
  verificationType: 'match_baseline_output' | 'exit_code'
  setVerificationType: Dispatch<SetStateAction<'match_baseline_output' | 'exit_code'>>
  baselineCommand: string
  setBaselineCommand: Dispatch<SetStateAction<string>>
  candidateCommand: string
  setCandidateCommand: Dispatch<SetStateAction<string>>
  buildCommand: string
  setBuildCommand: Dispatch<SetStateAction<string>>
  testCommand: string
  setTestCommand: Dispatch<SetStateAction<string>>
  configSaved: boolean
  projectContextShareAllowed: boolean
  buildApprovalRequired: boolean
  buildApproved: boolean
  setBuildApproved: Dispatch<SetStateAction<boolean>>
  executionApproved: boolean
  setExecutionApproved: Dispatch<SetStateAction<boolean>>
  runnerBusy: boolean
  onStartOptimization: () => void
  onCancelOptimization: () => void
  onPauseOptimization: () => void
  onResumeOptimization: () => void
  onSaveConfig: () => void
  onGeneratePatch: () => void
  onRollback: () => void
  onSelectCandidateVersion: (versionId: string) => void
  onExport: () => void
  onExportAgentTrace: () => void
  onExportProject: () => void
  exportProjectBusy: boolean
  exportProjectMessage: string
  visionPreviewAvailable?: boolean
  visionMetricsAvailable?: boolean
  visionPreviewUrl?: string
  visionPreviewBusy?: boolean
  visionPreviewMessage?: string
  onRunVisionPreview?: () => void
}

const stages: Record<string, string> = {
  queued: '准备 Runner', knowledge_search: '检索项目资料', baseline: '采集基线', profiling: '分析热点',
  generating_candidate: '生成候选', applying_candidate: '应用候选代码', measuring_candidate: '验证与测量', paused: '已在安全检查点暂停',
  complete: '迭代完成', failed: '需要处理'
}

function metric(value?: number | null, kind = 'total_runtime_ms', label?: string, unit?: string) { return value == null ? '—' : `${value.toFixed(3)}${kind === 'total_runtime_ms' || kind === 'startup_time_ms' || kind === 'latency_ms' ? ' ms' : kind === 'peak_vram_gb' ? ' GiB' : kind === 'accuracy' ? ' ratio' : kind === 'gpu_throughput' ? ' items/s' : kind === 'io_requests_per_second' ? ' requests/s' : unit ? ` ${unit}` : kind === 'throughput' ? ' items/s' : label ? ` ${label}` : ''}` }
function metricStatus(status?: string) { return status === 'measured' ? '已测量' : status === 'inferred' ? '推断' : status === 'unavailable' ? '不可用' : status === 'inconclusive' ? '指标语义未验证' : status || '状态未知' }
function diffCounts(diff = '') {
  const lines = diff.split('\n')
  return { added: lines.filter(line => line.startsWith('+') && !line.startsWith('+++')).length, removed: lines.filter(line => line.startsWith('-') && !line.startsWith('---')).length }
}
function medianNumber(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  if (!sorted.length) return null
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
function iterationDiff(item: Iteration, proposal: PatchProposal | null) {
  return item.unified_diff || (item.status === 'best' && item.title === proposal?.title ? proposal.unified_diff : '')
}
function iterationMetricResults(item: Iteration, experiments: any[], secondaryObjectives: string[]) {
  if (item.metric_results) return Object.entries(item.metric_results).map(([key, value]) => ({ key, ...value }))
  const experiment = experiments.find(candidate => candidate.experiment_id === (item as any).experiment_id)
  if (!experiment) return []
  const metrics: IterationMetric[] = [{ label: experiment.metric_label || experiment.metric || '主指标', median: experiment.median ?? null, unit: experiment.metric_unit || '', status: experiment.metric_status || experiment.performance_status || 'unavailable', sample_count: experiment.samples?.length || 0 }]
  const names: Record<string, string> = { cpu_time_seconds: 'CPU 时间', peak_memory_mb: '峰值 RSS', peak_vram_gb: '峰值显存', io_requests_per_second: 'I/O 请求吞吐（目标自报）', read_bytes: '读取字节', write_bytes: '写入字节', latency_ms: '请求 P95 延迟（目标自报）', throughput: '吞吐量（目标自报）', accuracy: '分类准确率（目标自报）', gpu_throughput: 'GPU 设备端吞吐（CUDA Event 自报）' }
  secondaryObjectives.forEach(key => {
    const sourceKey = key === 'peak_memory_mb' ? 'peak_rss_mb' : key
    const value = experiment.secondary_metrics?.[sourceKey]
    metrics.push({ label: names[key] || key, median: value?.median ?? null, unit: value?.unit || '', status: value?.status || 'unavailable', sample_count: value?.samples?.length || 0 })
  })
  return metrics.map((value, index) => ({ key: index === 0 ? experiment.metric || 'primary_metric' : secondaryObjectives[index - 1], ...value }))
}
const techniqueLabels: Record<string, string> = { algorithm_change: '算法与复杂度', cpu_optimization: 'CPU 与并行', gpu_offloading: 'GPU 迁移', cuda_kernel: 'CUDA Kernel', memory_optimization: '内存与布局', io_optimization: 'I/O 与流水线' }
const agentActionLabels: Record<string, string> = { configure_run: '配置运行入口', run_comparison: '运行基线与候选', profile_cpu: '采集 CPU 热点', profile_memory: '采集内存快照', gpu_migration_assessment: '评估 GPU 迁移', cuda_correctness_debug: '运行 CUDA 正确性检查', cuda_kernel_profiling: '采集 Kernel 指标', pipeline_profiling: '采集系统时间线', generate_candidate_patch: '生成候选 Patch', review_results: '复核实验结果', request_more_evidence: '补充需求证据' }
const taskActivityLabels: Record<string, string> = {
  project_analysis_started: 'Agent 开始分析项目', project_read: '项目内容已读取', requirement_received: '已进入需求分析', environment_probed: '本机环境探测完成',
  agent_response_started: 'Agent 开始生成回复', agent_response_completed: 'Agent 回复已生成', agent_response_failed: 'Agent 回复生成失败',
  skills_routed: 'Skill 路由已完成', requirements_updated: '需求确认进度已更新', optimization_spec_confirmed: '优化目标与约束已确认', execution_target_selected: '本轮目标设备已选择',
  workspace_started: '已进入优化工作区', run_config_saved: '运行配置已保存', agent_plan_created: 'Agent 计划已生成',
  optimization_started: '自动优化已启动', optimization_queued: '自动优化已排队', optimization_pause_requested: '已请求在安全点暂停', optimization_paused: '自动优化已暂停',
  benchmark_queued: '等待其他基准实验完成',
  optimization_resume_requested: '已请求恢复优化', optimization_resumed: '自动优化已恢复', optimization_interrupted: '优化因 API 重启而中断', optimization_iteration_completed: '候选迭代已完成',
  optimization_completed: '自动优化已结束', optimization_failed: '自动优化失败', optimization_cancelled: '自动优化已取消', optimization_cancel_requested: '已请求取消优化',
  experiment_completed: '实验运行完成', experiment_cancelled: '实验已取消', cpu_profile_completed: 'CPU 热点采集完成', cpu_profile_skipped: 'CPU 热点采集跳过',
  cpu_profile_failed: 'CPU 热点采集失败', cpu_profile_cancelled: 'CPU 热点采集已取消', memory_profile_completed: '内存快照采集完成', memory_profile_failed: '内存快照采集失败',
  gpu_migration_assessed: 'GPU 路线评估完成', cuda_profile_completed: 'CUDA Kernel 采集完成', cuda_sanitizer_completed: 'CUDA 正确性检查完成', system_profile_completed: '系统时间线采集完成',
  knowledge_search_completed: '知识检索完成', knowledge_search_failed: '知识检索失败', knowledge_search_skipped: '知识检索已跳过', patch_proposed: '候选 Patch 已生成',
  patch_applied: '候选 Patch 已应用', patch_rolled_back: '候选 Patch 已回滚', patch_generation_failed: 'Patch 生成失败', preflight_completed: '构建/测试预检完成',
  preflight_failed: '构建/测试预检失败', runner_failed: 'Runner 执行失败', comparison_ready: '实验对照结果已就绪', execution_approved: '项目执行已批准', build_approved: '构建/测试已批准',
  tool_operation_started: '工具操作开始', tool_operation_completed: '工具操作完成', tool_operation_failed: '工具操作失败',
}
const approvalLabels: Record<string, string> = {
  execution_approved: '项目运行', build_approved: '构建/测试', network_approved: '公网检索',
  patch_approved: '应用 Patch', rollback_confirmed: '回滚候选',
}
const diagnosticToolLabels: Record<string, string> = {
  run_comparison: '隔离对照 Runner', project_scan: '项目扫描', profile_cpu: 'CPU 热点分析',
  profile_memory: 'Python 内存分析', profile_system: 'Nsight Systems', cuda_sanitize: 'CUDA Sanitizer',
  profile_kernel: 'Nsight Compute',
}
const registeredToolLabels: Record<string, string> = {
  run_comparison: '基线与候选 Runner', profile_cpu: 'CPU 热点分析', profile_memory: 'Python 内存分析', deepseek_gpu_advice: 'GPU 迁移评估',
  project_knowledge_search: '项目知识检索', cuda_sanitize: 'CUDA Sanitizer', profile_kernel: 'Nsight Compute', profile_system: 'Nsight Systems',
  generate_patch_proposal: '生成 Patch 提案', apply_candidate_patch: '应用候选 Patch', rollback_candidate_patch: '回滚候选 Patch',
  vision_preview: 'ONNX 视觉预览', apply_trial_patch: '临时候选 Patch 应用', optimization_measurement: '优化实验测量',
}

export default function OptimizationWorkbench(props: Props) {
  const [view, setView] = useState('实验进度')
  const [focusedOperationId, setFocusedOperationId] = useState('')
  const [evidenceRecords, setEvidenceRecords] = useState<EvidenceRecord[]>([])
  const [evidenceError, setEvidenceError] = useState('')
  const { optimization, patchProposal, patchStatus } = props
  const active = ['queued', 'running', 'pausing', 'paused'].includes(optimization?.status || '')
  useEffect(() => {
    let mounted = true
    const loadEvidence = async () => {
      try {
        const response = await fetch(`${API}/tasks/${props.taskId}/evidence`)
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`)
        if (mounted) { setEvidenceRecords(Array.isArray(result.evidence) ? result.evidence : []); setEvidenceError('') }
      } catch (error) {
        if (mounted) setEvidenceError(String(error))
      }
    }
    void loadEvidence()
    if (!active) return () => { mounted = false }
    const timer = window.setInterval(() => void loadEvidence(), 5000)
    return () => { mounted = false; window.clearInterval(timer) }
  }, [props.taskId, active, props.events.length])
  const terminal = optimization?.status === 'complete' || optimization?.status === 'failed' || optimization?.status === 'cancelled'
  const generationFailedTwice = optimization?.iterations?.slice(-2).length === 2 && optimization.iterations.slice(-2).every(item => item.status === 'generation_failed')
  const best = optimization?.best_median
  const baseline = optimization?.baseline_median
  const patchTitle = patchProposal?.title || '等待 Agent 生成首个候选'
  const iterationBudget = optimization?.max_iterations ?? props.experimentBudget?.candidate_iterations ?? 5
  const sampleBudget = optimization?.samples_per_candidate ?? props.experimentBudget?.samples_per_candidate ?? 5
  const insufficientPromotionSamples = (props.experimentBudget?.samples_per_candidate ?? 5) < 5
  const warmupBudget = optimization?.warmup_runs ?? props.experimentBudget?.warmup_runs ?? 1
  const adaptiveExtraBudget = props.experimentBudget?.adaptive_extra_samples ?? 0
  const recentActivities = props.events
    .filter(event => taskActivityLabels[event.type])
    .filter((event, index, events) => index >= events.length - 5 || event.payload?.operation_id === focusedOperationId)
    .reverse()
  useEffect(() => {
    if (!focusedOperationId || view !== '诊断与证据') return
    document.getElementById(`tool-operation-${focusedOperationId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focusedOperationId, recentActivities.length, view])
  const routeLabel = props.executionTargetInfo?.options.find(item => item.id === props.selectedExecutionTarget)?.label || 'CPU'
  function showView(name: string) {
    setView(name)
    document.getElementById('desk-views')?.scrollIntoView({block: 'start'})
  }
  const rounds = optimization?.iterations ?? []
  const frameRate = /^fps/i.test(optimization?.metric_label || props.primaryMetricLabel)
  const formatValue = (v?: number | null) => frameRate && v != null
    ? v.toFixed(3) + ' FPS' : metric(v, optimization?.metric, optimization?.metric_label)
  const scale = Math.max(0, baseline ?? 0, ...rounds.map(r => r.median ?? 0))
  const chartRows = [
    ...(baseline != null ? [{ name: '基线', value: baseline, status: 'baseline' }] : []),
    ...rounds.map(round => ({ name: '第 ' + round.iteration + ' 轮', value: round.median, status: round.status })),
  ]
  const measurement = optimization?.measurement_progress
  const measuringBaseline = active && optimization?.stage === 'baseline' && baseline == null
  const stage = optimization?.stage
  const iteration = optimization?.iteration ?? 0
  const preparingCandidate = stage === 'generating_candidate' || stage === 'applying_candidate'
  const hasActiveCandidate = active && iteration > 0 && (preparingCandidate || stage === 'measuring_candidate') &&
    !rounds.some(round => round.iteration === iteration)
  if (measuringBaseline) chartRows.push({ name: '基线', value: null, status: 'measuring' })
  if (hasActiveCandidate) chartRows.push({
    name: '第 ' + iteration + ' 轮', value: null, status: preparingCandidate ? 'preparing' : 'measuring',
  })
  const preparationText = stage === 'applying_candidate' ? '正在应用候选代码' : 'Agent 正在思考并生成方案'
  const progressText = measurement?.phase === 'verifying' ? '核验结果中'
    : measurement?.phase === 'warmup' ? '预热 ' + measurement.completed + '/' + measurement.total
    : measurement?.phase === 'sampling' ? '采样 ' + measurement.completed + '/' + measurement.total
    : '等待采样'
  const progressPercent = measurement?.total ? measurement.completed / measurement.total * 100 : 0
  const activeConstraints = [
    props.hardConstraints.preserve_functional_output ? '保持功能正确性' : '按退出码检查正确性',
    props.hardConstraints.max_runtime_ms != null ? `运行时 ≤ ${props.hardConstraints.max_runtime_ms} ms` : '',
    props.hardConstraints.max_memory_mb != null ? `内存 ≤ ${props.hardConstraints.max_memory_mb} MiB` : '',
    props.hardConstraints.accuracy_tolerance != null ? `精度容差 ${props.hardConstraints.accuracy_tolerance}` : '',
  ].filter(Boolean)
  const samplesByMetric = new Map<string, number[]>()
  props.experimentHistory.forEach(item => {
    if (item.metric_status !== 'measured' || !Array.isArray(item.samples)) return
    const metricKey = String(item.metric || '')
    const values = item.samples.filter((value: unknown): value is number => typeof value === 'number' && Number.isFinite(value))
    if (!values.length) return
    samplesByMetric.set(metricKey, [...(samplesByMetric.get(metricKey) || []), ...values])
  })
  const latestBackendRecord = props.experimentHistory.at(-1)
  const backendEvidence = latestBackendRecord?.execution_backend_evidence
  const backendStatus = backendEvidence?.status
  const backendLabel = backendStatus === 'cuda_provider_configured' && backendEvidence?.samples?.every((sample: any) => sample.cpu_ep_fallback === 'disabled') ? 'CUDA Session 严格模式 · CPU EP 回退禁用'
    : backendStatus === 'cuda_provider_configured' ? 'CUDA Provider 已配置 · 算子落点未验证'
    : backendStatus === 'cpu_provider_configured' ? 'CPU Provider 已配置'
      : backendStatus === 'provider_configuration_mismatch' ? '设备与 Provider 信息不一致'
        : backendStatus === 'mixed' ? '样本间 Provider 配置不一致'
          : backendStatus === 'partial' ? '仅部分样本有 Provider 记录'
            : '未报告运行时 Provider'
  const backendProviders = Array.isArray(backendEvidence?.samples)
    ? [...new Set(backendEvidence.samples.flatMap((sample: any) => Array.isArray(sample.session_providers) ? sample.session_providers : []))].join(', ')
    : ''
  const renderToolReadiness = (readiness?: DiagnosticToolReadiness) => readiness && <div className="optimizer-diagnosis-tools"><div><small>本机工具探测</small><span className={`readiness-${readiness.status}`}>{readiness.status === 'ready' ? '候选工具齐备' : readiness.status === 'partial' ? '部分工具可用' : '工具尚不可用'} · {readiness.available_count}/{readiness.required_count}</span></div><ul>{readiness.tools.map(tool => <li key={tool.id} className={tool.available ? 'available' : 'unavailable'}><b>{diagnosticToolLabels[tool.id] || tool.id}</b><span>{tool.available ? '本机已检测到' : tool.unavailable_reason || '本机未检测到'}</span></li>)}</ul><p>{readiness.note}</p></div>
  const renderToolReadinessSummary = (readiness?: DiagnosticToolReadiness) => readiness && <div className={`optimizer-alternative-readiness readiness-${readiness.status}`} aria-label="该诊断方向的本机工具探测">
    <b>本机工具 {readiness.available_count}/{readiness.required_count}</b>
    <span>{readiness.status === 'ready' ? '候选工具齐备' : readiness.status === 'partial' ? '部分可用' : '不可用'}</span>
    {readiness.tools.some(tool => !tool.available) && <small>缺少：{readiness.tools.filter(tool => !tool.available).map(tool => `${diagnosticToolLabels[tool.id] || tool.id}（${tool.unavailable_reason || '未检测到'}）`).join(' · ')}</small>}
    <small>仅代表主机探测状态</small>
  </div>
  const sampleDomains = new Map<string, { min: number; max: number; span: number }>()
  samplesByMetric.forEach((values, metricKey) => {
    const rawMin = Math.min(...values)
    const rawMax = Math.max(...values)
    const padding = rawMax === rawMin ? Math.abs(rawMin) * 0.05 || 1 : 0
    const min = rawMin - padding
    const max = rawMax + padding
    sampleDomains.set(metricKey, { min, max, span: max - min || 1 })
  })

  const controls = (
        <section className="optimizer-control-card" id="run-controls" tabIndex={-1}>
          <span className="optimizer-kicker">RUN CONTROL</span><h3>{active ? '运行中' : '实验控制'}</h3>
          <p>基线与最多 {iterationBudget} 轮候选各预热 {warmupBudget} 次，至少测量 {sampleBudget} 次。
            {adaptiveExtraBudget > 0 ? `不足 3 次、首样本偏慢或 CV 超过 ${props.experimentBudget?.adaptive_cv_threshold_percent ?? 5}% 时最多追加 ${adaptiveExtraBudget} 次。每组追加进程时间按单次超时值估算控制。` : '未启用追加采样。'}</p>
          <small className="optimizer-hint">候选晋级还需当前对照版本和候选各至少 5 个有效样本，并通过 2% 改善的单侧秩置换门槛。证据不足时保留当前最佳版本。</small>
          {insufficientPromotionSamples && !active && <small className="optimizer-hint" role="status">当前正式测量次数不足 5 次。请在目标配置中提高每候选测量次数后启动自动优化。</small>}
          {props.buildApprovalRequired && <label className="optimizer-approval"><input type="checkbox" checked={props.buildApproved} onChange={e => props.setBuildApproved(e.target.checked)} disabled={active}/><span><ShieldCheck size={16}/><b>批准本机构建与测试</b><small>允许执行配置的构建/测试命令；GPU/CUDA 路线还会编译候选并运行 Compute Sanitizer。</small></span></label>}
          <label className="optimizer-approval"><input type="checkbox" checked={props.executionApproved} onChange={e => props.setExecutionApproved(e.target.checked)} disabled={active}/><span><ShieldCheck size={16}/><b>批准运行项目代码</b><small>允许本轮在临时项目副本中执行基线、候选或分析命令；这不是操作系统安全沙箱。</small></span></label>
          {active ? <div className="optimizer-control-actions">{optimization?.status === 'paused' || optimization?.status === 'pausing' ? <Button variant="secondary" className="optimizer-resume" leadingIcon={<Play size={14}/>} onClick={props.onResumeOptimization} disabled={props.runnerBusy}>{optimization?.status === 'pausing' ? '撤销暂停' : '继续优化'}</Button> : <Button variant="secondary" className="optimizer-pause" leadingIcon={<Pause size={14}/>} onClick={props.onPauseOptimization} disabled={props.runnerBusy || optimization?.pause_requested}>暂停</Button>}<Button variant="danger" className="optimizer-cancel" leadingIcon={<Square size={14}/>} onClick={props.onCancelOptimization} disabled={props.runnerBusy || optimization?.cancel_requested}>{optimization?.cancel_requested ? '正在停止…' : '停止'}</Button></div> : <Button variant="primary" className="optimizer-start" leadingIcon={terminal ? <RotateCcw size={16}/> : <Play size={16}/>} onClick={props.onStartOptimization} loading={props.runnerBusy} disabled={!props.configSaved || !props.executionApproved || insufficientPromotionSamples || (props.buildApprovalRequired && !props.buildApproved) || !props.projectContextShareAllowed}>
            {props.runnerBusy ? '正在启动…' : <>{terminal ? '重新开始自动优化' : '批准并开始自动优化'}<ArrowRight size={16}/></>}
          </Button>}
          {!props.configSaved && <small className="optimizer-hint">等待 Agent 推断运行命令</small>}
          {props.buildApprovalRequired && !props.buildApproved && <small className="optimizer-hint">此任务会执行构建或测试；请单独批准后继续。</small>}
          {!props.projectContextShareAllowed && <small className="optimizer-hint">自动候选生成需要发送项目上下文；请先在设置 → 模型与 API 中授权。</small>}
        </section>
  )
  if (props.fixedExecutionTarget) return <section className="optimizer-workbench cuda-run">
        {controls}

    <button className="quiet-button" onClick={props.onOpenResults}>查看实验结果与候选差异 <ArrowRight size={15}/></button>
  </section>

  return <section className="optimizer-workbench experiment-desk">
    <header className="optimizer-header" id="optimization-export">
      <div>
        <div className="optimizer-eyebrow"><span/> {props.projectName} · {routeLabel}</div>
        <h2>自动优化工作台</h2>
      </div>
      <div className="optimizer-header-actions">
        <span className={`optimizer-status ${active ? 'is-running' : terminal ? optimization?.status : ''}`}>
          <i/>{optimization?.status === 'paused' ? '已暂停' : optimization?.status === 'pausing' ? '暂停请求中' : active ? '自动迭代中' : terminal ? optimization?.status === 'complete' ? '已完成' : '已停止' : '等待开始'}
        </span>
        <button className="optimizer-icon-button jump-run" onClick={() => {
          const controls = document.getElementById('run-controls')
          controls?.focus({preventScroll: true})
          controls?.scrollIntoView({block: 'center'})
        }}><Play size={15}/>实验控制</button>
        <button className="optimizer-icon-button optimizer-project-export" onClick={props.onExportProject} disabled={active || props.exportProjectBusy} title={active ? '自动迭代结束后可导出当前最佳项目' : '打包完整项目源码、目录结构和配置'}><Package size={16}/><span>{props.exportProjectBusy ? '正在打包…' : '导出项目'}</span></button>
        <button className="optimizer-icon-button" onClick={props.onExport} title="导出任务报告"><ArrowDownToLine size={17}/><span>导出报告</span></button>
        <button className="optimizer-icon-button" onClick={props.onExportAgentTrace} disabled={!props.agentPlan} title="导出结构化 Agent 规划轨迹"><FileCode2 size={16}/><span>规划轨迹</span></button>
      </div>
    </header>
    {props.exportProjectMessage && <div className="optimizer-export-message">{props.exportProjectMessage}</div>}

    <section className="run-summary" aria-label="实验对照">
      <div><span>当前最佳</span><strong>{formatValue(best ?? baseline)}</strong></div>
      <div><span>原始基线</span><strong>{formatValue(baseline)}</strong></div>
      <div><span>较基线改善</span><strong>{optimization?.best_improvement_percent != null && baseline != null ? optimization.best_improvement_percent.toFixed(2) + '%' : '—'}</strong></div>
      <div><span>迭代进度</span><strong>{optimization?.iteration ?? 0} / {iterationBudget}</strong></div>
    </section>
    <div className="desk-columns">
      <main className="desk-content">
        <nav id="desk-views" className="desk-nav" aria-label="实验视图">
          {['实验进度','候选对比','诊断与证据','实验条件'].map(name =>
            <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>{name}</button>)}
        </nav>
        {view === '实验进度' && <>
        <section className="optimizer-loop-card" id="optimization-experiments">
          <div className="optimizer-section-heading">
            <div><span className="optimizer-kicker">AUTONOMOUS LOOP</span><h3>{active ? (stages[optimization?.stage || ''] || '正在运行') : terminal ? optimization?.status === 'cancelled' ? '优化已取消' : optimization?.status === 'failed' ? '优化未完成' : optimization?.stop_reason === 'iteration_limit' ? '已达到迭代上限' : '本次实验已结束' : '等待运行授权'}</h3></div>
            {active && <span className="optimizer-live"><i/>{stages[optimization?.stage || ''] || '运行中'}</span>}
          </div>
          {!terminal && <><div className={`optimizer-pipeline ${active ? 'is-active' : ''}`}>
            {[
              ['knowledge_search', '检索资料', '联网 RAG'], ['baseline', '基线', `至少 ${sampleBudget} 次`], ['profiling', '定位热点', 'cProfile'],
              ['generating_candidate', '生成候选', '按证据改代码'], ['measuring_candidate', '验证并比较', `正确性 + 至多 ${sampleBudget + adaptiveExtraBudget} 次`]
            ].map(([key, title, subtitle], index) => {
              const pipelineStage = stage === 'applying_candidate' ? 'generating_candidate' : stage
              const currentIndex = active ? ['knowledge_search', 'baseline', 'profiling', 'generating_candidate', 'measuring_candidate'].indexOf(pipelineStage || '') : -1
              const done = index < currentIndex
              const current = active && index === currentIndex
              return <div className={`optimizer-stage ${done ? 'done' : ''} ${current ? 'current' : ''}`} key={key}>
                <span className="optimizer-stage-mark">{done ? <Check size={15}/> : <b>0{index + 1}</b>}</span>
                <span><b>{title}</b><small>{subtitle}</small></span>
                {index < 4 && <i className="optimizer-stage-line"/>}
              </div>
            })}
          </div>
          {active && <div className="optimizer-progress-track"><i style={{ width: `${Math.max(8, Math.min(100, ((optimization?.iteration || 0) / (optimization?.max_iterations || 5)) * 100))}%` }}/></div>}
          <p className="optimizer-loop-note">每个候选都要通过输出一致性校验，并比当前最佳快至少 2%。连续两轮没有验证出更快且正确的候选、违反硬约束、关键证据不足或完成 {iterationBudget} 轮后自动停止；最佳版本保留在隔离副本中。</p></>}
          {optimization?.stop_reason && <div className="optimizer-stop-reason"><Clock3 size={15}/>{optimization.stop_reason === 'iteration_limit' ? '已完成全部候选搜索轮数。' : optimization.stop_reason === 'api_restarted' ? 'API 服务重启导致本轮中断；已保留实验和候选记录，没有自动重跑项目命令。检查后可重新启动优化。' : optimization.stop_reason === 'user_cancelled' ? '自动优化已按请求停止；当前最佳版本已保留，未验证候选已丢弃。' : optimization.stop_reason === 'hard_constraint_violation' ? '候选违反已确认的硬约束，后续搜索已立即停止并保留当前最佳版本。' : optimization.stop_reason === 'environment_drift' ? '基线或候选测量期间的环境标识发生变化，结果不可比较；搜索已停止。' : optimization.stop_reason === 'insufficient_evidence' ? '指标、正确性或约束证据不足，已停止自动搜索并保留当前最佳版本；请补充可验证的测量配置后重试。' : optimization.stop_reason === 'tool_unavailable' ? '候选生成工具不可用，优化已停止且保留当前最佳版本；请在设置中启用候选生成并配置 DeepSeek API 后重试。' : optimization.stop_reason === 'two_rounds_without_improvement' && generationFailedTwice ? 'Agent 连续两轮未能生成有效候选，已保留当前最佳版本。' : optimization.stop_reason === 'two_rounds_without_improvement' ? '连续两轮没有验证出更快且正确的方案，已保留当前最佳版本。' : optimization.stop_reason === 'no_safe_candidate' ? 'Agent 未找到更多安全、可验证的优化改动。' : optimization.stop_reason}</div>}
          {optimization?.error && <div className="optimizer-error">{optimization.error}</div>}
        </section>

          <section className="run-chart">
            <h3>各轮实测中位数</h3>
            <p>{optimization?.metric_label || props.primaryMetricLabel} · {props.objectiveDirection === 'maximize' ? '越高越好' : '越低越好'}</p>
            {chartRows.length === 0 && <p>完成基线采样后，在这里对照每轮结果。</p>}
            {chartRows.map(row => <div key={row.name} className="run-bar" data-result={row.status}>
              <span>{row.name}</span>
              {row.status === 'preparing' ? <span className="run-bar-preparing" role="status">
                <LoaderCircle size={15} aria-hidden="true"/>
                {preparationText}
              </span> : row.status === 'measuring' ? <>
                <i role="progressbar" aria-label={row.name + '测量进度'}
                  aria-valuenow={measurement?.total ? progressPercent : undefined} aria-valuetext={progressText}>
                  <span style={{ width: progressPercent + '%' }}/>
                </i>
                <b>{progressText}</b>
              </> : <>
                <i><span style={{width: scale > 0 && row.value != null ? Math.max(0, row.value / scale * 100) + '%' : '0%'}}/></i>
                <b>{row.value == null ? '无测量' : formatValue(row.value)}</b>
              </>}
            </div>)}
            <small>灰色为基线，蓝色为当前最佳候选。其他测量仅供对照。</small>
            <button onClick={() => showView('候选对比')}>查看验证状态与代码差异 <ArrowRight size={14}/></button>
          </section>
        {props.visionPreviewAvailable && <section className="optimizer-vision-card">
          <div className="optimizer-vision-heading"><div className="optimizer-vision-icon"><Video size={16}/></div><div><span className="optimizer-kicker">VISION PREVIEW</span><h3>实验视觉窗口</h3></div><span className="optimizer-vision-device">{props.selectedExecutionTarget === 'gpu' ? 'GPU / CUDA' : 'CPU'}</span></div>
          {props.visionPreviewUrl ? <video className="optimizer-vision-video" src={props.visionPreviewUrl} controls playsInline preload="metadata"/> : <div className="optimizer-vision-empty"><Video size={22}/><b>生成当前代码的检测预览</b><span>处理视频前 20 秒并叠加目标框；代码与运行设备未变化时会复用已生成的视频。</span></div>}
          <div className="optimizer-vision-footer"><small>{props.visionPreviewMessage || '预览在隔离副本中运行，完整视频基准由下方实验命令单独测量。'}</small><button onClick={props.onRunVisionPreview} disabled={props.visionPreviewBusy || props.runnerBusy || !props.executionApproved}>{props.visionPreviewBusy ? '正在推理…' : props.visionPreviewUrl ? '刷新预览' : '运行快速预览'}<ArrowRight size={13}/></button></div>
          {!props.executionApproved && <small className="optimizer-vision-approval">先勾选“批准本机执行”，再启动本地推理。</small>}
        </section>}

        </>}
        {view === '候选对比' && <>
        <section className="optimizer-best-card">
          <div className="optimizer-best-icon"><Trophy size={18}/></div>
          <span className="optimizer-kicker">BEST VERIFIED VERSION</span>
          <h3>{patchStatus === 'applied' ? patchTitle : '原始版本'}</h3>
          <p>{patchStatus === 'applied' ? '候选已保留在隔离工作区。原始项目不会被覆盖。' : '迭代找到通过正确性检查且更快的方案后，会保留在这里。'}</p>
          {patchProposal?.technique && <span className="optimizer-technique-tag">候选方向 · {techniqueLabels[patchProposal.technique] || patchProposal.technique}</span>}
          {patchProposal?.changed_files?.length ? <div className="optimizer-file-list">{patchProposal.changed_files.map(file => <span key={file}><FileCode2 size={14}/>{file}</span>)}</div> : <div className="optimizer-no-candidate">尚无胜过基线的候选版本</div>}
          {patchProposal?.knowledge_sources?.length ? <div className="optimizer-patch-sources"><b>方案参考资料</b>{patchProposal.knowledge_sources.slice(0, 4).map((source,index) => source.source_kind === 'project_file' ? <span key={`${source.path}-${source.line_start}-${index}`}><FileCode2 size={13}/>{source.path || source.title}:{source.line_start || '?'}–{source.line_end || '?'}</span> : <a key={source.url || `${source.title}-${index}`} href={source.url} target="_blank" rel="noreferrer">{source.title}<ExternalLink size={12}/></a>)}</div> : null}
          {patchStatus === 'applied' && patchProposal?.summary && <details className="optimizer-best-summary"><summary>查看最佳方案说明</summary><p>{patchProposal.summary}</p><pre>{patchProposal.unified_diff}</pre></details>}
          {patchStatus === 'applied' && !active && <button className="optimizer-secondary" onClick={props.onRollback} disabled={props.patchBusy}><RotateCcw size={15}/>{props.patchBusy ? '正在回滚…' : '丢弃最佳候选'}</button>}
        </section>

            {optimization?.current_best_selection && <small className="optimizer-best-reason">依据：{optimization.current_best_selection.reason} · {optimization.current_best_selection.source === 'baseline' ? '基线版本' : `第 ${optimization.current_best_selection.iteration || '—'} 轮候选`}</small>}
        {!!props.secondaryObjectives?.length && <section className="optimizer-pareto-card">
          <div className="optimizer-section-heading"><div><span className="optimizer-kicker">PARETO TRADE-OFF</span><h3>候选多目标权衡</h3></div><span>{optimization?.pareto_frontier?.length || 0} 个非支配点</span></div>
          <p>完整前沿保留所有互有取舍的候选；“权重推荐”根据主目标权重 1 和你设置的次目标权重归一化排序，仅帮助挑选偏好的已验证版本，不改变候选的正确性门槛或主目标接受条件。</p>
          {optimization?.pareto_recommendation && <div className="optimizer-preference-callout"><b>当前权重推荐</b><span>{optimization.pareto_recommendation.title}</span><small>偏好得分 {optimization.pareto_recommendation.weighted_score == null ? '—' : `${Math.round(optimization.pareto_recommendation.weighted_score * 100)} / 100`} · 主目标 1{Object.entries(props.objectiveWeights || {}).map(([key,weight]) => ` · ${key} ${weight}`).join('')}</small></div>}
          {optimization?.pareto_status === 'incomplete_secondary_metrics' && <small className="optimizer-pareto-note">最近候选缺少所选辅助指标的实测数据，未加入前沿。</small>}
          {optimization?.pareto_frontier?.length ? <div className="optimizer-pareto-list">{optimization.pareto_frontier.map(point => <article className={point.experiment_id === optimization.pareto_recommendation?.experiment_id ? 'preferred' : ''} key={point.experiment_id}>
            <div><b>{point.title}{point.experiment_id === optimization.pareto_recommendation?.experiment_id && <i className="optimizer-preference-badge">权重推荐</i>}</b><small>{point.source === 'baseline' ? '基线' : `第 ${point.iteration || '—'} 轮候选`} · {point.changed_files.join(', ') || '无代码改动'} · 偏好 {point.weighted_score == null ? '—' : `${Math.round(point.weighted_score * 100)} 分`}</small></div>
            <div className="optimizer-pareto-metrics">{Object.entries(point.metrics).map(([key,value]) => <span key={key}><small>{key === 'total_runtime_ms' ? '端到端' : key === 'fps' ? 'FPS' : key === 'cpu_time_seconds' ? 'CPU 时间' : key === 'peak_memory_mb' ? '峰值内存' : key === 'peak_vram_gb' ? '峰值显存' : key === 'io_requests_per_second' ? 'I/O 请求吞吐（自报）' : key === 'read_bytes' ? '读取' : key === 'write_bytes' ? '写入' : key === 'latency_ms' ? '请求 P95 延迟（目标自报）' : key === 'throughput' ? '吞吐量（目标自报）' : key}</small><b>{value.value.toLocaleString(undefined,{maximumFractionDigits:3})} {value.unit}</b></span>)}</div>
          </article>)}</div> : <div className="optimizer-pareto-empty">基线和候选通过验证后，非支配方案会显示在这里。</div>}
        </section>}

        <section className="optimizer-history-card" id="optimization-review">
          <div className="optimizer-section-heading"><div><span className="optimizer-kicker">CANDIDATE HISTORY</span><h3>候选迭代</h3></div><span className="optimizer-history-count">{optimization?.iterations?.length || 0} 轮记录</span></div>
          {optimization?.iterations?.length ? <div className="optimizer-iterations">
            {optimization.iterations.map((item, index) => <article className={`optimizer-iteration ${item.status}`} key={`${item.iteration}-${index}`}>
              <div className="optimizer-iteration-marker">{item.status === 'best' ? <Trophy size={15}/> : item.correctness_status === 'PASS' ? <Check size={15}/> : <Circle size={13}/>}</div>
              <div className="optimizer-iteration-body">
                <div className="optimizer-iteration-heading"><div><span>第 {item.iteration} 轮{item.technique && <i className="optimizer-technique-tag">{techniqueLabels[item.technique] || item.technique}</i>}</span><h4>{item.title}</h4></div><span className={`optimizer-iteration-badge ${item.status}`}>{item.status === 'best' ? '当前最佳' : item.status === 'rejected' ? '未胜出' : item.status === 'constraint_violation' ? '违反硬约束' : item.status === 'environment_drift' ? '环境漂移' : item.status === 'insufficient_evidence' ? '证据不足' : item.status === 'no_safe_change' ? '无安全改动' : item.status === 'generation_failed' ? '生成失败' : item.status}</span></div>
                <p>{item.summary}</p>
                {(item.hypothesis || item.execution_trace?.length) && <div className="optimizer-iteration-trace">
                  {item.hypothesis && <p><b>待验证假设</b>{item.hypothesis}</p>}
                  {item.execution_trace?.length ? <div><b>本轮执行记录</b>{item.execution_trace.map((step, stepIndex) => <span key={`${step.operation_id || step.tool}-${stepIndex}`}><i className={step.status === 'completed' || step.status === 'PASS' ? 'complete' : ['inconclusive', 'cancelled', 'skipped', 'unavailable', 'NOT_RUN'].includes(step.status) ? 'pending' : 'failed'}/><strong>{step.step}</strong><small>{step.detail || step.status}{step.tool_id ? ` · ${registeredToolLabels[step.tool_id] || step.tool_id}` : ''}{step.operation_id && <a className="optimizer-operation-link" href={`#tool-operation-${step.operation_id}`} onClick={() => { setView('诊断与证据'); setFocusedOperationId(step.operation_id!) }}>查看事件 {step.operation_id}</a>}</small></span>)}</div> : null}
                </div>}
                <div className="optimizer-iteration-meta"><span>{item.median == null ? '未运行' : `中位数 ${metric(item.median, optimization?.metric, optimization?.metric_label)}`}</span><span>{item.improvement_percent == null ? '—' : `${item.improvement_percent > 0 ? '+' : ''}${item.improvement_percent.toFixed(2)}%`}</span><span>正确性 {item.correctness_status}</span>{item.constraint_status && item.constraint_status !== 'not_configured' && <span>{item.constraint_status === 'passed' ? '硬约束 PASS' : item.constraint_status === 'violated' ? '违反硬约束' : '约束无法验证'}</span>}{item.accuracy_constraint && <span>准确率约束 {item.accuracy_constraint.status} · 下降 {item.accuracy_constraint.actual_drop ?? "—"}</span>}{item.pareto_status && <span>{item.pareto_status === 'nondominated' ? 'Pareto 非支配' : item.pareto_status === 'dominated' ? 'Pareto 被支配' : item.pareto_status === 'incomplete_secondary_metrics' ? '辅助指标缺失' : item.pareto_status === 'ineligible' ? '未达到前沿门槛' : ''}</span>}<span>{item.changed_files.join(', ') || '无文件改动'}</span></div>
                {item.candidate_version_id && optimization?.candidate_versions?.some((version: any) => version.version_id === item.candidate_version_id) && <button className="optimizer-version-select" onClick={() => props.onSelectCandidateVersion(item.candidate_version_id!)} disabled={props.patchBusy || active}><RotateCcw size={13}/>{props.patchBusy ? '正在切换…' : '切换到此版本'}</button>}
                {item.patch_integrity?.status === 'verified' && <details className="optimizer-patch-integrity"><summary><ShieldCheck size={14}/>整项目完整性已验证 · {item.patch_integrity.unchanged_file_count} 个未修改文件 SHA-256 一致</summary><div><span>源清单 SHA-256 <code>{item.patch_integrity.source_manifest_sha256}</code></span><span>候选清单 SHA-256 <code>{item.patch_integrity.candidate_manifest_sha256}</code></span></div></details>}
                {iterationMetricResults(item, props.experimentHistory, props.secondaryObjectives || []).length > 0 && <div className="optimizer-iteration-metrics"><b>本轮实测指标</b><div>{iterationMetricResults(item, props.experimentHistory, props.secondaryObjectives || []).map((value, metricIndex) => <span key={`${value.key}:${metricIndex}`}><small>{value.label} · {metricStatus(value.status)}{value.sample_count ? ` · ${value.sample_count} 样本` : ''}</small><strong>{value.median == null ? '—' : `${value.median.toLocaleString(undefined, { maximumFractionDigits: 3 })} ${value.unit}`}</strong></span>)}</div></div>}
                {iterationDiff(item, patchProposal) && <details className="optimizer-iteration-diff"><summary><span>{item.changed_files.map(file => <b key={file}><FileCode2 size={13}/>{file}</b>)}</span><span className="optimizer-diff-count"><i>+{diffCounts(iterationDiff(item, patchProposal)).added}</i><em>−{diffCounts(iterationDiff(item, patchProposal)).removed}</em><small>查看差异</small></span></summary><pre>{iterationDiff(item, patchProposal).split('\n').map((line, lineIndex) => <span className={line.startsWith('+') && !line.startsWith('+++') ? 'added' : line.startsWith('-') && !line.startsWith('---') ? 'removed' : ''} key={`${lineIndex}-${line}`}>{line || ' '}{'\n'}</span>)}</pre></details>}
              </div>
            </article>)}
          </div> : <div className="optimizer-empty"><Activity size={23}/><b>迭代记录会显示在这里</b><span>Agent 会逐轮记录方案、正确性结果和实际耗时。</span></div>}
        </section>

        {props.patchProposal?.changed_files?.length === 0 && props.patchProposal && <button className="optimizer-secondary" onClick={props.onGeneratePatch} disabled={props.patchBusy}><Sparkles size={15}/>{props.patchBusy ? '正在生成…' : '重新生成候选'}</button>}
        </>}
        {view === '诊断与证据' && <>
        <section className="optimizer-agent-activity" id="optimization-agent-activity">
          <div className="optimizer-section-heading"><div><span className="optimizer-kicker">AGENT PLAN · TASK ACTIVITY</span><h3>当前计划与最近活动</h3></div><span>{recentActivities.length} 条记录</span></div>
          <div className="optimizer-agent-activity-grid">
            <article className="optimizer-agent-plan-summary">
              <div className="optimizer-agent-activity-title"><Sparkles size={15}/><b>Agent 下一步计划</b></div>
              {props.agentPlan ? <>
                <div className="optimizer-agent-plan-meta"><span>第 {props.agentPlan.iteration} 轮规划</span><span>{props.agentPlan.model_source?.startsWith('local_evidence_router') ? '本地证据路由' : props.agentPlan.model_source || 'Agent'}</span><span>{props.agentPlan.confidence} 置信度</span></div>
                <b className="optimizer-agent-action">{agentActionLabels[props.agentPlan.action_id] || props.agentPlan.action_id}</b>
                {props.agentPlan.hypothesis && <p><strong>待验证假设：</strong>{props.agentPlan.hypothesis}</p>}
                <p>{props.agentPlan.rationale}</p>
                <small>预期信号：{props.agentPlan.expected_signal}</small>
                <button className="optimizer-agent-plan-link" onClick={props.onViewAgentPlan}>查看计划与审批 <ArrowRight size={13}/></button>
              </> : <div className="optimizer-agent-activity-empty">完成至少一次分析或实验后，Agent 计划会显示在这里。</div>}
            </article>
            <div className="optimizer-recent-activity">
              <div className="optimizer-agent-activity-title"><Activity size={15}/><b>最近工具与任务活动</b></div>
              {recentActivities.length ? <ol>{recentActivities.map((event, index) => {
                const detail = event.payload?.summary || event.payload?.reason || event.payload?.note || event.payload?.action_id || event.payload?.status || ''
                const toolId = typeof event.payload?.tool_id === 'string' ? event.payload.tool_id : ''
                const operationId = typeof event.payload?.operation_id === 'string' ? event.payload.operation_id : ''
                const duration = event.payload?.duration_ms
                const approvalState = event.payload?.approvals || {}
                const approvals = Object.entries(approvalState).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean' && !(entry[0] === 'build_approved' && approvalState.build_approval_required === false)).map(([key, allowed]) => key === 'build_approval_required' ? (allowed ? '需要构建授权' : '无需构建授权') : `${approvalLabels[key] || key}${allowed ? '已授权' : '未授权'}`).join(' · ')
                return <li id={operationId && event.type !== 'tool_operation_started' ? `tool-operation-${operationId}` : undefined} key={`${event.type}:${event.created_at}:${index}`}><i className={/failed|skipped|cancelled|interrupted/.test(event.type) ? 'attention' : ''}/><div><b>{taskActivityLabels[event.type]}{toolId && <code className="optimizer-activity-tool-id" title={`注册 Tool ID: ${toolId}`}>{registeredToolLabels[toolId] || toolId}</code>}</b>{(detail || approvals) && <small>{String(detail).slice(0, 220)}{typeof duration === 'number' ? ` · ${duration} ms` : ''}{approvals ? ` · ${approvals}` : ''}</small>}</div><time>{new Date(event.created_at).toLocaleTimeString()}</time></li>
              })}</ol> : <div className="optimizer-agent-activity-empty">项目分析、工具调用、候选与实验状态会按实际事件记录在这里。</div>}
            </div>
          </div>
        </section>
        <details className="optimizer-evidence-audit">
          <summary><span><span className="optimizer-kicker">PROVENANCE</span><b>Agent 证据记录</b></span><small>{evidenceError ? '暂时无法读取' : `${evidenceRecords.length} 条记录`}</small></summary>
          {evidenceError ? <p className="optimizer-evidence-audit-empty">证据接口暂时不可用：{evidenceError}</p> : evidenceRecords.length ? <ol>{[...evidenceRecords].reverse().slice(0, 30).map(record => {
            const data = record.data || {}
            const refs = Array.isArray(data.sources) ? data.sources : Array.isArray(data.cited_sources) ? data.cited_sources : Array.isArray(data.evidence_refs) ? data.evidence_refs : []
            const provider = typeof data.provider === 'string' ? data.provider : typeof data.model === 'string' ? data.model : ''
            const duration = typeof data.duration_ms === 'number' ? `${data.duration_ms} ms` : ''
            return <li key={record.id}><div><b>{record.evidence_type.replaceAll('_', ' ')}</b><span>{record.status}</span></div><p>{record.summary}</p><small>{record.source}{provider ? ` · ${provider}` : ''}{duration ? ` · ${duration}` : ''} · {new Date(record.observed_at).toLocaleString()}</small>{refs.length > 0 && <ul>{refs.slice(0, 5).map((ref: any, index: number) => <li key={`${record.id}:${index}`}>{typeof ref === 'string' ? ref : [ref.title, ref.url, ref.path, ref.line_start ? `${ref.line_start}${ref.line_end ? `-${ref.line_end}` : ''}` : ''].filter(Boolean).join(' · ')}</li>)}</ul>}</li>
          })}</ol> : <p className="optimizer-evidence-audit-empty">完成项目分析、检索或工具调用后，来源与实测记录会显示在这里。</p>}
        </details>
        {props.diagnostics?.primary_hypothesis && <section className="optimizer-diagnosis-card" id="optimization-diagnosis">
          <div className="optimizer-section-heading"><div><span className="optimizer-kicker">DIAGNOSIS &amp; RECOMMENDATION</span><h3>诊断与推荐方向</h3></div><span className="optimizer-diagnosis-confidence">{props.diagnostics.measured ? '包含实测证据' : '静态推断'} · {props.diagnostics.project_type_confidence} 置信度</span></div>
          <article className="optimizer-diagnosis-primary">
            <div className="optimizer-diagnosis-title"><h4>{props.diagnostics.primary_hypothesis.title}</h4><span>{props.diagnostics.primary_hypothesis.evidence_level || '待评估证据级别'}</span></div>
            <p>{props.diagnostics.recommended_next_step}</p>
            {renderToolReadiness(props.diagnostics.primary_hypothesis.tool_readiness || props.diagnostics.tool_readiness)}
            <div className="optimizer-diagnosis-facts">
              <div><small>证据</small><ul>{props.diagnostics.primary_hypothesis.evidence.slice(0, 4).map((item, index) => <li key={`e-${index}`}>{item}</li>)}</ul></div>
              <div><small>预期收益 · 待验证</small><p>{props.diagnostics.primary_hypothesis.expected_benefit}</p></div>
              <div><small>工程成本</small><p>{props.diagnostics.primary_hypothesis.engineering_cost}</p></div>
              <div><small>验证与前置条件</small><ul>{[...props.diagnostics.primary_hypothesis.validation, ...props.diagnostics.primary_hypothesis.prerequisites].slice(0, 4).map((item, index) => <li key={`v-${index}`}>{item}</li>)}</ul></div>
              <div><small>风险与反证信号</small><ul>{[...props.diagnostics.primary_hypothesis.risks, ...props.diagnostics.primary_hypothesis.falsifiers].slice(0, 4).map((item, index) => <li key={`r-${index}`}>{item}</li>)}</ul></div>
            </div>
          </article>
          {props.diagnostics.hypotheses.length > 1 && <details className="optimizer-diagnosis-alternatives"><summary>查看其他待验证方向（{props.diagnostics.hypotheses.length - 1}）</summary><div>{props.diagnostics.hypotheses.slice(1).map(item => <article key={item.category}>
            <b>{item.title}</b><span>{item.confidence} 置信度 · {item.evidence_level}</span><p>{item.evidence.slice(0, 2).join(' · ')}</p>
            {renderToolReadinessSummary(item.tool_readiness)}
            <details><summary>方向详情、验证与工具</summary><div className="optimizer-alternative-facts"><section><small>预期收益 · 待验证</small><p>{item.expected_benefit}</p></section><section><small>工程成本</small><p>{item.engineering_cost}</p></section><section><small>验证与前置条件</small><ul>{[...item.validation, ...item.prerequisites].slice(0, 5).map((value, index) => <li key={`alt-v-${index}`}>{value}</li>)}</ul></section><section><small>风险与反证</small><ul>{[...item.risks, ...item.falsifiers].slice(0, 5).map((value, index) => <li key={`alt-r-${index}`}>{value}</li>)}</ul></section></div>{renderToolReadiness(item.tool_readiness)}</details>
          </article>)}</div></details>}
        </section>}
        <details className="optimizer-evidence-details">
          <summary>查看实验与 CPU 热点原始记录 <span>{props.experimentHistory.length} 次实验</span></summary>
          <div className="optimizer-evidence-grid">
            <div><h4>实验记录</h4>{props.experimentHistory.slice().reverse().map((item, index) => {
              const spread = item.sample_summary
              const cv = spread?.coefficient_variation_percent
              const samplingLabels: Record<string, string> = {
                noise_within_threshold: '波动已达标', extra_sample_budget_exhausted: '追加次数已用尽',
                extra_time_budget: '预计超出追加时间预算', timing_unavailable: '缺少计时，停止追加',
                sample_failed: '采样失败', cancelled: '已取消',
              }
              const cpu = item.secondary_metrics?.cpu_time_seconds?.median
              const rss = item.secondary_metrics?.peak_rss_mb
              const treeCpu = item.secondary_metrics?.process_tree_cpu_time_seconds
              const treeRss = item.secondary_metrics?.process_tree_peak_rss_mb
              const treeRead = item.secondary_metrics?.process_tree_read_bytes
              const treeWrite = item.secondary_metrics?.process_tree_write_bytes
              const workingTree = item.secondary_metrics?.working_tree_mb
              const stages = item.vision_stage_metrics?.stages
              const latencyRuns = (item.output_metric_evidence || []).filter((entry: any) => typeof entry.p50_ms === 'number' && typeof entry.p95_ms === 'number')
              const ioEvidence = (item.output_metric_evidence || []).filter((entry: any) => entry.scope === 'target_reported_io_workload_interval')
              const ioRuns = ioEvidence.filter((entry: any) => entry.status === 'measured')
              const requestP50 = medianNumber(latencyRuns.map((entry: any) => entry.p50_ms))
              const requestP95 = medianNumber(latencyRuns.map((entry: any) => entry.p95_ms))
              const ioRequestRate = medianNumber(ioRuns.map((entry: any) => entry.requests_per_second))
              const samples: number[] = item.metric_status === 'measured' && Array.isArray(item.samples) ? item.samples.filter((value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)) : []
              const runFailures = item.sample_plan?.failures || []
              const domain = sampleDomains.get(String(item.metric || '')) || { min: 0, span: 1 }
              const stageLabels: Record<string,string> = {session_init_ms:'初始化',video_read_ms:'读取/解码',preprocess_ms:'预处理',inference_ms:'推理',postprocess_ms:'后处理',preview_render_ms:'预览绘制',verification_ms:'正确性校验'}
              return <div className="optimizer-evidence-row" key={item.experiment_id || index}>
                {item.benchmark_scheduling?.queued && <small>本批次排队 {(item.benchmark_scheduling.wait_ms / 1000).toFixed(1)} 秒 · API 内串行测量</small>}
                {item.benchmark_environment_evidence && <small>
                  {item.benchmark_environment_evidence.status === 'changed_at_boundaries' ? '环境标识在测量前后发生变化，本轮不可比较'
                    : item.benchmark_environment_evidence.status === 'unchanged_at_boundaries' ? '测量前后环境标识一致 · 未监测瞬时负载'
                    : '未完成环境边界检查'}
                </small>}
                <span>{item.kind === 'baseline' ? '基线' : '候选'}</span><b>{metric(item.median, item.metric, item.metric_label, item.metric_unit)}</b>
                {spread?.extra_time_budget_ms != null && <small>
                  追加 {spread.adaptive_extra_samples_used} 次 · {samplingLabels[spread.adaptive_status] || spread.adaptive_status}
                  {spread.slow_first_observed && ' · 首次正式采样偏慢，已保留'}
                  {' · 追加进程时间软预算 '}{spread.extra_time_budget_ms / 1000} 秒
                </small>}
                <small>{spread?.count || item.samples?.length || 0} 次 · P95 {metric(item.p95, item.metric, item.metric_label, item.metric_unit)} · CV {typeof cv === 'number' ? `${cv.toFixed(2)}%` : '—'} · 直接进程 CPU {typeof cpu === 'number' ? `${cpu.toFixed(3)} s` : '—'} · 进程树 CPU {typeof treeCpu?.median === 'number' ? `${treeCpu.median.toFixed(3)} s` : '—'} · 直接进程峰值 RSS {typeof rss?.peak === 'number' ? `${rss.peak.toFixed(1)} MiB` : '—'} · 进程树聚合 RSS {typeof treeRss?.median === 'number' ? `${treeRss.median.toFixed(1)} MiB` : '—'} / 最大 {typeof treeRss?.peak === 'number' ? `${treeRss.peak.toFixed(1)} MiB` : '—'} · 树读写字节 {typeof treeRead?.median === 'number' ? `${treeRead.median.toLocaleString()} / ` : '— / '}{typeof treeWrite?.median === 'number' ? treeWrite.median.toLocaleString() : '—'} · 工作副本 {typeof workingTree?.peak === 'number' ? `${workingTree.peak.toFixed(1)} MiB` : '—'} · {metricStatus(item.metric_status || item.performance_status)} · 正确性 {item.correctness_status}</small>
                {runFailures.map((failure: any, failureIndex: number) => <div className="optimizer-run-failure" key={`${failure.run ?? failureIndex}-${failureIndex}`}><b>{failure.phase === 'warmup' ? '预热' : '测量'}失败 · 第 {Number(failure.run ?? failureIndex) + 1} 次</b><span>{failure.output_limit_exceeded && typeof failure.captured_output_bytes === 'number' && typeof failure.output_limit_bytes === 'number' ? `stdout/stderr 输出达到 ${failure.captured_output_bytes.toLocaleString()} B，超过上限 ${failure.output_limit_bytes.toLocaleString()} B；Runner 已终止命令。` : failure.reason || 'Runner 未能完成此样本。'}</span></div>)}
                {latencyRuns.length > 0 && <small>目标程序自报请求延迟 · {latencyRuns.reduce((sum: number, entry: any) => sum + entry.sample_count, 0).toLocaleString()} 个请求 · 各轮 P50 中位数 {requestP50?.toFixed(3)} ms · 各轮 P95 中位数 {requestP95?.toFixed(3)} ms · 未独立验证计时语义</small>}
                {ioRuns.length > 0 && <small>目标程序自报 I/O · {ioRuns.length} 次有效报告 · 请求率中位数 {ioRequestRate?.toFixed(2) ?? '—'} req/s · 缓存状态 {[...new Set(ioRuns.map((entry: any) => entry.cache_state))].join(' / ')} · 未独立验证计时和字节语义</small>}
                {ioEvidence.some((entry: any) => entry.status === 'unavailable') && <small>目标程序 I/O 报告格式无效或重复；该记录未作为证据使用，也未从正确性指纹中排除。</small>}
                {ioRuns.length > 0 && <div className="optimizer-stage-metrics"><b>I/O 阶段耗时中位数 <span>目标程序自计时 · ms</span></b><div>{Object.entries(item.secondary_metrics?.io_report?.phase_ms_median || {}).map(([key,value]) => <span key={key}><small>{key}</small><strong>{typeof value === 'number' ? value.toFixed(2) : '—'}</strong></span>)}</div></div>}
                {samples.length > 0 && <div className="optimizer-sample-distribution">
                  <svg viewBox="0 0 240 32" role="img" aria-label={`${item.kind === 'baseline' ? '基线' : '候选'} ${samples.length} 次实测样本分布`}>
                    <line x1="8" y1="16" x2="232" y2="16"/>
                    {samples.map((value, sampleIndex) => <circle key={sampleIndex} cx={8 + ((value - domain.min) / domain.span) * 224} cy={7 + (sampleIndex % 5) * 4.5} r="2.7"/>)}
                  </svg>
                  <div><span>{metric(Math.min(...samples), item.metric, item.metric_label, item.metric_unit)} — {metric(Math.max(...samples), item.metric, item.metric_label, item.metric_unit)}</span><small>实测样本 · 同指标共享横轴范围</small>{spread?.median_bootstrap_95 ? <small className="optimizer-bootstrap-note">中位数 95% Bootstrap 参考区间：{metric(spread.median_bootstrap_95.lower, item.metric, item.metric_label, item.metric_unit)} — {metric(spread.median_bootstrap_95.upper, item.metric, item.metric_label, item.metric_unit)} · 小样本探索值，不作为候选放行依据</small> : <small className="optimizer-bootstrap-note">样本少于 5 次，未估算中位数区间。</small>}</div>
                </div>}
                {stages && item.vision_stage_metrics?.status === 'measured' && <div className="optimizer-stage-metrics"><b>视觉阶段中位数 <span>程序自计时 · ms</span></b><div>{Object.entries(stageLabels).map(([key,label]) => <span key={key}><small>{label}</small><strong>{typeof stages[key]?.median === 'number' ? stages[key].median.toFixed(2) : '—'}</strong></span>)}</div></div>}
                {item.execution_backend_evidence && <small>运行时 Provider：{item.execution_backend_evidence.status === 'cuda_provider_configured' && item.execution_backend_evidence.samples?.every((sample: any) => sample.cpu_ep_fallback === 'disabled') ? 'CUDA Session 严格模式（CPU EP 回退禁用；未采集节点级 Profile）' : item.execution_backend_evidence.status === 'cuda_provider_configured' ? 'CUDA Provider 已配置（算子落点未验证）' : item.execution_backend_evidence.status === 'cpu_provider_configured' ? 'CPU Provider 已配置' : item.execution_backend_evidence.status === 'mixed' ? '样本间配置不一致' : item.execution_backend_evidence.status === 'partial' ? '部分样本有回执' : item.execution_backend_evidence.status === 'provider_configuration_mismatch' ? '设备与 Provider 不一致' : '未报告'}{Array.isArray(item.execution_backend_evidence.samples) && item.execution_backend_evidence.samples.length > 0 ? ` · ${[...new Set(item.execution_backend_evidence.samples.flatMap((sample: any) => sample.session_providers || []))].join(', ')}` : ''}</small>}
              </div>
            })}</div>
            <div><h4>CPU 热点（自身耗时）</h4>{(props.cpuProfile?.tottime_hotspots || props.cpuProfile?.hotspots || []).slice(0, 6).map((row, index) => <div className="optimizer-evidence-row" key={`${row.file}-${row.line}-${index}`}><span>{row.function}</span><b>{row.self_seconds.toFixed(6)} s</b><small>{row.calls.toLocaleString()} 次</small></div>)}</div>
          </div>
        </details>
        <section className="optimizer-knowledge-card">
          <div className="optimizer-knowledge-heading"><div className="optimizer-knowledge-icon"><Globe2 size={17}/></div><div><span className="optimizer-kicker">PROJECT RAG</span><h3>项目技术知识库</h3></div><span className="optimizer-knowledge-count">{props.knowledgeSources.length}</span></div>
          <p>优化开始时自动搜索公开技术文档，也可以按主题检索。结果按本次查询相关度排序；命中词只说明词项重合，不代表内容已核实。</p>
          <div className="optimizer-knowledge-search"><input value={props.knowledgeQuery} onChange={event => props.setKnowledgeQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') props.onSearchKnowledge() }} placeholder="例如：Python cProfile 优化" aria-label="知识库检索主题"/><button onClick={props.onSearchKnowledge} disabled={props.knowledgeBusy || active}><Globe2 size={14}/>{props.knowledgeBusy ? '检索中…' : '联网检索'}</button></div>
          {props.knowledgeMessage && <small className="optimizer-knowledge-message">{props.knowledgeMessage}</small>}
          {props.knowledgeSources.length ? <div className="optimizer-knowledge-list">{props.knowledgeSources.slice(0, 6).map(source => source.source_kind === 'project_file' ? <div className="optimizer-knowledge-local" key={source.id}><FileCode2 size={14}/><span><b>{source.path || source.title}:{source.line_start || '?'}–{source.line_end || '?'}</b><small>项目源码 · {source.query}</small>{source.matched_terms?.length ? <small>命中词：{source.matched_terms.slice(0, 8).join(' · ')}</small> : null}</span></div> : <a href={source.url} target="_blank" rel="noreferrer" key={source.id}><BookOpen size={14}/><span><b>{source.title}</b><small>{source.domain} · {source.query}</small>{source.matched_terms?.length ? <small>命中词：{source.matched_terms.slice(0, 8).join(' · ')}</small> : null}{source.metadata && <small>{[source.metadata.published_at && `页面日期（自报） ${source.metadata.published_at}`, source.metadata.modified_at && `修改 ${source.metadata.modified_at}`, source.metadata.version_hint && `页面版本（自报） ${source.metadata.version_hint}`, source.metadata.technology_versions?.length && `正文版本线索（推断） ${source.metadata.technology_versions.join(', ')}`, source.metadata.license_hint && `许可线索（未核验） ${source.metadata.license_hint}`].filter(Boolean).join(' · ') || `抓取于 ${source.fetched_at} · 元数据未核验`}</small>}{source.metadata?.applicability?.map((item, index) => <small key={`${item.technology}-${index}`}>版本适用性线索：{item.technology} {item.page_version} · {item.detail}</small>)}</span><ExternalLink size={13}/></a>)}</div> : <div className="optimizer-knowledge-empty">尚未收录资料。开始优化后 Agent 会自动搜索并保存。</div>}
        </section>

        </>}
        {view === '实验条件' && <>
    <div className="optimizer-context-strip" aria-label="固定任务上下文">
      <div className="optimizer-context-field optimizer-context-goal"><span>当前目标</span><b title={props.goal}>{props.goal}</b></div>
      <div className="optimizer-context-field"><span>项目类型</span><b title={props.projectType}>{props.projectType || '分析中'}</b></div>
      <div className="optimizer-context-field"><span>主要指标</span><b>{props.primaryMetricLabel} · {props.objectiveDirection === 'maximize' ? '越高越好' : '越低越好'}</b></div>
      <div className="optimizer-context-field optimizer-context-constraints"><span>硬约束</span><b>{activeConstraints.filter(Boolean).join(' · ')}</b></div>
      <div className="optimizer-context-field"><span>目标设备</span><b>{routeLabel}</b></div>
      <div className="optimizer-context-field optimizer-context-runtime"><span>运行时 Provider · {latestBackendRecord ? '最近实验' : '等待实测'}</span><b title={backendProviders ? `${backendLabel}（${backendProviders}）` : backendLabel}>{backendLabel}</b></div>
    </div>

    <section className="optimizer-target-card" id="optimization-environment">
      <div className="optimizer-target-main">
        <span className="optimizer-kicker"><Activity size={13}/> EXECUTION ENVIRONMENT · {props.executionTargetInfo?.confidence === 'high' ? 'HIGH CONFIDENCE' : 'PROJECT ANALYSIS'}</span>
        <div className="optimizer-target-title"><h3>本轮推理与优化环境</h3><span className="optimizer-current-target">当前：{props.executionTargetInfo?.options.find(item => item.id === props.selectedExecutionTarget)?.label || 'CPU'}</span><span className="optimizer-recommended">Agent 建议：{props.executionTargetInfo?.options.find(item => item.id === props.executionTargetInfo?.recommended)?.label || 'CPU'}</span></div>
        <p className="optimizer-target-direction"><b>实验方向</b><span>{props.selectedExecutionTarget === 'gpu' ? 'GPU 候选必须实际调用 Kernel，并通过当前入口做正确性和端到端验证。' : props.selectedExecutionTarget === 'cpu' ? '只搜索 CPU 路径候选，并按当前指标与正确性标准验证。' : '聚焦 I/O、内存、算法与流水线，并按当前指标与正确性标准验证。'}</span></p>
        <p className="optimizer-target-rationale"><b>Agent 判断</b><span>{props.executionTargetInfo?.rationale || '正在结合项目语言、依赖、热点和本机设备分析适合的优化环境。'}</span></p>
        {props.selectedExecutionTarget === 'gpu' && props.executionTargetInfo && (!props.executionTargetInfo.capabilities.gpu_available || (!props.executionTargetInfo.capabilities.gpu_framework && !props.executionTargetInfo.capabilities.cuda_compiler)) && <div className="optimizer-target-warning">当前 Runner 没有检测到可运行的 GPU 后端。GPU 实验不会退化成 CPU 修改；请先安装或配置 GPU 框架 / CUDA 工具链。</div>}
        <div className="optimizer-target-evidence">{(props.executionTargetInfo?.evidence || []).slice(1).map(item => <span key={item}>{item}</span>)}</div>
      </div>
      {props.fixedExecutionTarget ? <div className="optimizer-fixed-target"><Cpu size={15}/><span>CUDA 专项工作流已锁定目标环境</span><b>GPU / CUDA</b></div> : <div className="optimizer-target-choices" role="group" aria-label="选择本轮优化环境">
        {(props.executionTargetInfo?.options || [{ id: 'cpu', label: 'CPU', description: 'CPU 路径' }, { id: 'gpu', label: 'GPU / CUDA', description: 'GPU 路径' }, { id: 'other', label: '其他路线', description: 'I/O、内存或算法' }]).map(option => <button key={option.id} className={props.selectedExecutionTarget === option.id ? 'selected' : ''} onClick={() => props.onSelectExecutionTarget(option.id)} disabled={active}><b>{option.label}</b><small>{option.description}</small></button>)}
      </div>}
    </section>

        </>}
      </main>
      <aside className="desk-controls">
        <div className="desk-policy"><b>{routeLabel}</b><span>{props.primaryMetricLabel}</span><small>{activeConstraints.join(' · ')}</small>
          <button onClick={() => showView('实验条件')}>查看实验条件 <ArrowRight size={14}/></button>
        </div>
        {controls}

        <details id="optimizer-run-config" className="optimizer-config-card">
          <summary><span><GitBranch size={15}/>运行配置</span><small>Agent 自动推断 · 可调整</small></summary>
          <div className="optimizer-config-row"><label>优化指标<select value={props.runMetric} onChange={event => { const next = event.target.value as typeof props.runMetric; props.setRunMetric(next); if (['throughput', 'io_requests_per_second', 'vision_fps'].includes(next)) props.setRunObjective('maximize'); else if (next !== 'stdout_numeric') props.setRunObjective('minimize'); props.setRunMetricLabel(next === 'total_runtime_ms' ? '端到端运行时间' : next === 'startup_time_ms' ? '启动至就绪时间（ms）' : next === 'latency_ms' ? '请求级 P95 延迟（ms）' : next === 'throughput' ? '吞吐量（items/s）' : next === 'io_requests_per_second' ? 'I/O 请求吞吐（requests/s）' : next === 'read_bytes' ? '进程读取字节' : next === 'write_bytes' ? '进程写入字节' : next === 'peak_memory_mb' ? '进程峰值 RSS' : next === 'peak_vram_gb' ? '进程峰值显存（GiB）' : next === 'vision_fps' ? '视觉项目 FPS' : 'FPS / 自定义数值') }}><option value="total_runtime_ms">端到端运行时间（毫秒）</option><option value="startup_time_ms">启动到就绪时间（毫秒）</option><option value="latency_ms">请求级 P95 延迟（程序报告）</option><option value="throughput">通用吞吐量（items/s）</option><option value="io_requests_per_second">I/O 请求吞吐（PERFPILOT_IO v1）</option><option value="read_bytes">进程读取字节（OS 计数器）</option><option value="write_bytes">进程写入字节（OS 计数器）</option><option value="peak_memory_mb">进程峰值 RSS（MiB）</option><option value="peak_vram_gb">进程峰值显存（NVIDIA / nvidia-smi）</option><option value="stdout_numeric">程序输出的数值指标（语义未验证）</option>{props.visionMetricsAvailable && <option value="vision_fps">内置视觉项目 FPS（需验证帧数标记）</option>}</select></label><label>优化方向<select value={props.runObjective} onChange={event => props.setRunObjective(event.target.value as typeof props.runObjective)}><option value="minimize">越低越好（延迟、内存等）</option><option value="maximize">越高越好（吞吐、FPS 等）</option></select></label></div>
          {props.runMetric === 'peak_vram_gb' && <small className="optimizer-hint">Runner 以约 500 ms 间隔通过 nvidia-smi 采样当前命令进程的 CUDA 显存，记录峰值。短时尖峰可能漏采；驱动未提供进程级数据时样本不可用。WSL 隔离运行不支持该指标。</small>}
          {props.runMetric === 'io_requests_per_second' && <small className="optimizer-hint">每次基线和候选都必须在 stdout 输出唯一的 PERFPILOT_IO v1 记录。Runner 以 requests ÷ elapsed_ms 换算 requests/s；该值是目标程序自报，格式通过校验不代表请求量、计时区间或缓存状态已被独立验证。</small>}
          {(props.runMetric === 'read_bytes' || props.runMetric === 'write_bytes') && <small className="optimizer-hint">Runner 比较直接启动进程的操作系统 I/O 传输字节计数差值。Linux/Windows 计数定义不同，且不包含子进程；缺少系统计数时样本失败关闭。该值不保证等同于物理磁盘访问量。</small>}
          {props.runMetric === 'startup_time_ms' && <><label>程序就绪标记<input value={props.readinessMarker} maxLength={256} onChange={event => props.setReadinessMarker(event.target.value)} placeholder="例如 READY" aria-describedby="startup-marker-help"/></label><small id="startup-marker-help" className="optimizer-hint">程序启动完成时需将该固定文本写入标准输出并及时 flush。Runner 从启动进程计时，到首次读到标记为止；未出现标记的样本不计入结果。</small></>}
          {props.runMetric === 'throughput' && <><label>指标名称<input value={props.runMetricLabel} onChange={event => props.setRunMetricLabel(event.target.value)} placeholder="例如 frames/s、requests/s"/></label><small className="optimizer-hint">每次基线和候选运行都必须向标准输出写出且只写一行：PERFPILOT_THROUGHPUT={'{"schema_version":1,"items":N,"elapsed_ms":T}'}。items 为完成的工作量，elapsed_ms 为完成这批工作所用的正数毫秒；Runner 按 items ÷ 秒换算。该值由目标程序自报，Runner 校验格式和范围，但不能独立证明其计时范围真实、两版本工作量等价。</small></>}
          {props.runMetric === 'latency_ms' && <><small className="optimizer-hint">每次基线和候选运行都必须向标准输出写出且只写一行：PERFPILOT_LATENCY={'{"schema_version":1,"samples_ms":[1.2,2.4,3.1]}'}。数组为该次运行内的请求延迟（毫秒）；Runner 取该数组的最近秩 P95 作为本次主指标，并展示请求样本数与 P50/P95 范围。样本由目标程序自报，Runner 无法独立验证请求是否等价或计时边界。</small></>}
          {props.runMetric === 'stdout_numeric' && <label>指标名称与单位<input value={props.runMetricLabel} onChange={event => props.setRunMetricLabel(event.target.value)} placeholder="例如 FPS、内存峰值 MB、吞吐量"/></label>}
          {props.runMetric === 'stdout_numeric' && <small className="optimizer-hint">Runner 会把程序标准输出最后一行解析为数字，并按上方方向比较。请确保两种命令输出同一指标。</small>}
          {props.runMetric === 'vision_fps' && <small className="optimizer-hint">仅内置 ONNX 视频视觉项目支持；Runner 会校验 PASS 帧数标记和正 FPS 输出，并按 FPS 比较。</small>}
          <label>正确性校验<select value={props.verificationType} onChange={event => props.setVerificationType(event.target.value as typeof props.verificationType)}><option value="match_baseline_output">与基线稳定输出一致（推荐）</option><option value="exit_code">仅要求进程成功退出</option></select></label>
          {props.runMetric === 'stdout_numeric' && props.verificationType === 'match_baseline_output' && <small className="optimizer-hint">数值指标行会从正确性摘要中排除；程序需另外输出稳定的校验信息，否则基线会标记为“无法判定”。</small>}
          <label>基线命令<input value={props.baselineCommand} onChange={e => props.setBaselineCommand(e.target.value)}/></label>
          <label>候选命令<input value={props.candidateCommand} onChange={e => props.setCandidateCommand(e.target.value)}/></label>
          <div className="optimizer-config-row"><label>构建命令<input value={props.buildCommand} onChange={e => props.setBuildCommand(e.target.value)}/></label><label>测试命令<input value={props.testCommand} onChange={e => props.setTestCommand(e.target.value)}/></label></div>
          <div className="optimizer-config-row"><label>单次运行时限（秒）<input type="number" min={1} max={300} value={props.runTimeoutSeconds} onChange={e => props.setRunTimeoutSeconds(Number(e.target.value))}/></label><label>直接进程 CPU 时间上限（秒，0 不限）<input type="number" min={0} max={3600} step={1} value={props.maxCpuSeconds} onChange={e => props.setMaxCpuSeconds(Number(e.target.value))}/></label></div>
          <label>命令输出上限（MiB，0 使用 2 MiB 系统上限）<input type="number" min={0} max={2} step={0.0625} value={props.maxOutputMb} onChange={e => props.setMaxOutputMb(Number(e.target.value))}/></label>
          <div className="optimizer-config-row"><label>进程树 CPU 时间上限（秒，0 不限）<input type="number" min={0} max={3600} step={1} value={props.maxProcessTreeCpuSeconds} onChange={e => props.setMaxProcessTreeCpuSeconds(Number(e.target.value))}/></label><label>进程树 RSS 上限（MiB，0 不限）<input type="number" min={0} max={65536} step={128} value={props.maxProcessTreeRssMb} onChange={e => props.setMaxProcessTreeRssMb(Number(e.target.value))}/></label></div>
          <label>执行隔离方式<select value={props.isolationBackend} onChange={event => props.setIsolationBackend(event.target.value as typeof props.isolationBackend)}><option value="process_copy">项目副本（当前用户权限）</option><option value="wsl_bubblewrap" disabled={!props.isolationBackends.find(item => item.id === 'wsl_bubblewrap')?.available}>WSL2 bubblewrap（无网络，项目副本可写）</option></select></label>
          <small className="optimizer-hint">{props.isolationBackend === 'wsl_bubblewrap' ? '应用于基线、候选及其构建/测试命令。禁用网络；只有项目副本可持久写入，临时目录使用隔离的内存盘；CUDA Lab、CPU/System Profile 与视觉预览暂不经过此后端。' : '项目副本只隔离工作目录，批准后的程序仍以当前用户权限运行。'} {props.isolationBackends.find(item => item.id === 'wsl_bubblewrap')?.available ? 'WSL bubblewrap 已检测到；命名空间权限仍会在运行时校验。' : props.isolationBackends.find(item => item.id === 'wsl_bubblewrap')?.reason || '正在检查 WSL 隔离能力。'}</small>
          <label>直接进程峰值 RSS 上限（MiB，0 不限）<input type="number" min={0} max={65536} step={128} value={props.maxProcessRssMb} onChange={e => props.setMaxProcessRssMb(Number(e.target.value))}/></label>
          <label>工作副本文件总大小上限（MiB，0 不限）<input type="number" min={0} max={262144} step={64} value={props.maxWorkingTreeMb} onChange={e => props.setMaxWorkingTreeMb(Number(e.target.value))}/></label>
          <label>进程树数量上限（0 不限，最多 512）<input type="number" min={0} max={512} step={1} value={props.maxProcessCount} onChange={e => props.setMaxProcessCount(Math.floor(Number(e.target.value) || 0))}/></label>
          <small className="optimizer-hint">命令 stdout/stderr 合计输出上限可在 64 KiB–2 MiB 范围内收紧，监控每 50 ms 检查一次，可能有少量越界；0 表示使用 2 MiB 系统上限。直接进程限制与进程树限制分开计算；树级 CPU/RSS/I/O 约每 250 ms 采样，进程数每 50 ms 扫描可见父子关系。树级 CPU、RSS 限制会在遥测不可用或不完整时停止并标记证据不足。工作副本大小每 0.5 秒扫描逻辑文件长度（含项目原文件、不跟随符号链接）。这些都是采样软限制，不是内核配额；短命子进程和采样间隔内的峰值可能漏过，开销也会影响本轮墙钟时间；WSL 沙箱暂不支持进程树遥测。</small>
          <label>每轮测量次数<input type="number" value={5} readOnly/></label>
          <button className="optimizer-secondary" onClick={props.onSaveConfig} disabled={props.runnerBusy}>{props.runnerBusy ? '保存中…' : '保存运行配置'}</button>
        </details>

      </aside>
    </div>
  </section>
}
