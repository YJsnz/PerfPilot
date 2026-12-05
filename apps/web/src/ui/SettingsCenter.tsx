import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { BookOpen, Brain, Check, Cpu, KeyRound, Layers3, LockKeyhole, Pencil, Plus, Settings2, ShieldCheck, Sparkles, Trash2, Wrench, X } from 'lucide-react'
import Button, { IconButton } from './primitives/Button'

export type SettingsCapabilities = {
  provider: 'deepseek' | 'local_openai_compatible'
  model: string
  base_url: string
  configured: boolean
  provider_error?: string
  agent_actions: Record<string, boolean>
  tools: { id: string; name: string; description: string; approval_required: boolean; enabled: boolean }[]
  skills: { id: string; name: string; description: string; tools: string[]; preconditions: string[]; enabled: boolean; installed: boolean; available: boolean; missing_tools: string[]; category?: string; kind?: string }[]
  skills_enabled: Record<string, boolean>
  skills_installed: Record<string, boolean>
  rag: { enabled: boolean; auto_search: boolean; network_search_allowed: boolean; search_limit: number; top_k: number; chunk_size: number; chunk_overlap: number }
  privacy: { share_project_context: boolean }
  memory: { enabled: boolean; top_k: number }
  local_shadow: { enabled: boolean; base_url: string; model: string; max_latency_ratio: number }
  model_shadow_latest?: { baseline: { provider: string; model: string; status: string; passed: number; case_count: number; total_duration_ms: number; cases: { id: string; status: string; duration_ms: number }[] }; candidate: { provider: string; model: string; status: string; passed: number; case_count: number; total_duration_ms: number; cases: { id: string; status: string; duration_ms: number }[] }; gate_status: string; latency_ratio: number | null; max_latency_ratio: number; gate_reasons: string[]; created_at: string } | null
}

export type AgentMemory = { id: string; scope: 'global' | 'project'; project_id: string | null; category: string; content: string; created_at: string; updated_at: string }

export type ModelCapabilityProbe = {
  provider: string
  model: string
  capabilities: {
    json_mode: { status: 'supported' | 'unsupported' | 'invalid' | 'unavailable'; detail: string }
    function_calling: { status: 'supported' | 'unsupported' | 'invalid' | 'unavailable'; detail: string }
  }
}

type Props = {
  config: SettingsCapabilities | null
  apiKeyDraft: string
  setApiKeyDraft: (value: string) => void
  settingsBusy: boolean
  settingsMessage: string
  modelProbe: ModelCapabilityProbe | null
  onUpdate: (next: SettingsCapabilities) => void
  onSave: () => void
  onTest: () => void
  onRunShadow: () => void
  shadowBusy: boolean
  memories: AgentMemory[]
  projectId: string
  projectName: string
  onCreateMemory: (scope: 'global' | 'project', content: string) => Promise<void>
  onUpdateMemory: (id: string, content: string) => Promise<void>
  onDeleteMemory: (id: string) => Promise<void>
  onClose: () => void
}

const sections = [
  { id: 'model', label: '模型与 API', icon: KeyRound },
  { id: 'tools', label: '工具调用', icon: Wrench },
  { id: 'skills', label: 'Skills', icon: Layers3 },
  { id: 'rag', label: '知识库与 RAG', icon: BookOpen },
  { id: 'memory', label: '记忆', icon: Brain },
  { id: 'safety', label: '执行与安全', icon: ShieldCheck },
] as const

const probeStatusLabel: Record<ModelCapabilityProbe['capabilities']['json_mode']['status'], string> = {
  supported: '支持', unsupported: '接口不支持', invalid: '响应不符合契约', unavailable: '无法判定',
}

function Toggle({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean }) {
  return <label className="settings-toggle" aria-label={label}>
    <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} disabled={disabled}/>
    <span className="settings-toggle-track"><i/></span>
  </label>
}

export default function SettingsCenter(props: Props) {
  const [section, setSection] = useState<string>('model')
  const [memoryDraft, setMemoryDraft] = useState('')
  const [memoryScope, setMemoryScope] = useState<'global' | 'project'>('global')
  const [memoryBusy, setMemoryBusy] = useState(false)
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null)
  const [editingMemoryContent, setEditingMemoryContent] = useState('')
  const config = props.config
  const updateRag = (key: keyof SettingsCapabilities['rag'], value: boolean | number) => {
    if (!config) return
    props.onUpdate({ ...config, rag: { ...config.rag, [key]: value } })
  }
  const addMemory = async () => {
    setMemoryBusy(true)
    try { await props.onCreateMemory(memoryScope, memoryDraft); setMemoryDraft('') }
    finally { setMemoryBusy(false) }
  }
  const saveMemoryEdit = async () => {
    if (!editingMemoryId || !editingMemoryContent.trim()) return
    setMemoryBusy(true)
    try { await props.onUpdateMemory(editingMemoryId, editingMemoryContent.trim()); setEditingMemoryId(null); setEditingMemoryContent('') }
    finally { setMemoryBusy(false) }
  }
  const title = sections.find(item => item.id === section)?.label || '全面设置'

  return <Dialog.Root open onOpenChange={open => { if (!open) props.onClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="modal-backdrop settings-backdrop" />
      <Dialog.Content className="settings-center settings-dialog-content">
      <header className="settings-center-header">
        <div className="settings-center-brand"><span><Settings2 size={17}/></span><div><b>设置</b><small>PerfPilot · 本地工作区</small></div></div>
        <div className="settings-center-heading"><Dialog.Title asChild><h2>{title}</h2></Dialog.Title><Dialog.Description asChild><p>统一管理 Agent、工具、Skills 与知识库行为。</p></Dialog.Description></div>
        <Dialog.Close asChild><button className="settings-center-close" aria-label="关闭设置"><X size={17}/></button></Dialog.Close>
      </header>
      <div className="settings-center-body">
        <nav className="settings-center-nav" aria-label="设置分类">
          {sections.map(item => { const Icon = item.icon; return <button key={item.id} className={section === item.id ? 'selected' : ''} aria-current={section === item.id ? 'page' : undefined} onClick={() => setSection(item.id)}><Icon size={16}/><span>{item.label}</span>{section === item.id && <i/>}</button> })}
        </nav>
        <main className="settings-center-content">
          {!config ? <div className="settings-center-loading"><span className="settings-spinner"/>正在读取本机设置…</div> : <>
            {section === 'model' && <div className="settings-section">
              <div className="settings-section-title"><span className="settings-section-icon"><Sparkles size={17}/></span><div><h3>模型与 API</h3><p>配置用于对话、规划和候选方案生成的模型。</p></div></div>
              <div className="settings-provider-row"><span className={`settings-led ${config.configured ? 'on' : ''}`}/><div><b>{config.configured ? `${config.provider === 'deepseek' ? 'DeepSeek 云端' : '本地兼容模型'} · 已配置` : '模型服务尚未配置'}</b><small>{config.configured ? `当前模型：${config.model}` : config.provider_error || '选择服务并填写连接信息'}</small></div><Button variant="secondary" size="compact" className="settings-test-button" onClick={props.onTest} loading={props.settingsBusy} disabled={!config.configured}>{props.settingsBusy ? '验证中…' : config.provider === 'local_openai_compatible' ? '测试连接与 Agent 能力' : '测试连接'}</Button></div>
              {config.provider === 'local_openai_compatible' && <p className="settings-model-test-note">能力预检会发送两条不含项目数据的短请求，验证 JSON 输出与函数调用；返回的函数不会执行。</p>}
              {props.modelProbe && <div className="settings-model-probe" role="status" aria-live="polite"><div className="settings-model-probe-heading"><b>最近一次 Agent 能力预检</b><small>{props.modelProbe.provider} · {props.modelProbe.model}</small></div><div className="settings-model-probe-grid">{(['json_mode', 'function_calling'] as const).map(key => { const result = props.modelProbe!.capabilities[key]; return <article key={key}><span>{key === 'json_mode' ? '结构化 JSON' : '函数调用'}</span><b className={`probe-${result.status}`}>{probeStatusLabel[result.status]}</b><small>{result.detail}</small></article> })}</div><p>预检仅确认协议层响应，不代表 Patch 质量、引用可靠性或领域分析质量通过评测。</p></div>}
              <label className="settings-field">模型服务<select value={config.provider} onChange={event => props.onUpdate({ ...config, provider: event.target.value as SettingsCapabilities['provider'], model: event.target.value === 'deepseek' ? 'deepseek-flash' : 'qwen2.5-coder:7b', base_url: event.target.value === 'deepseek' ? '' : (config.base_url || 'http://localhost:11434/v1') })}><option value="deepseek">DeepSeek 云端 API</option><option value="local_openai_compatible">本地 OpenAI-compatible 服务（如 Ollama）</option></select></label>
              {config.provider === 'local_openai_compatible' && <label className="settings-field">本地服务地址<input value={config.base_url} onChange={event => props.onUpdate({ ...config, base_url: event.target.value })} placeholder="http://localhost:11434/v1"/><small>出于隐私保护，仅允许本机 localhost / 回环地址，不会访问公网主机。</small></label>}
              <div className="settings-number-grid">
                <label className="settings-field">模型名称{config.provider === 'deepseek' ? <select value={config.model} onChange={event => props.onUpdate({ ...config, model: event.target.value })}><option value="deepseek-flash">DeepSeek Flash · 快速任务规划</option><option value="deepseek-v4-pro">DeepSeek V4 Pro · 复杂分析</option></select> : <input value={config.model} onChange={event => props.onUpdate({ ...config, model: event.target.value })} placeholder="qwen2.5-coder:7b"/>}</label>
                <label className="settings-field">{config.provider === 'deepseek' ? 'DeepSeek API Key' : '本地服务 API Key（可选）'}<input type="password" autoComplete="new-password" value={props.apiKeyDraft} onChange={event => props.setApiKeyDraft(event.target.value)} placeholder={config.provider === 'deepseek' ? (config.configured ? '密钥已保存在本机；输入新密钥可替换' : '粘贴 DeepSeek API Key') : '本地服务通常不需要；留空保留已保存的 Key'}/><small>密钥只保存在本地 API 的忽略文件中，不会返回到界面。</small></label>
              </div>
              <div className="settings-preference-row"><div><b>允许发送项目与任务上下文</b><small>授权后，聊天、规划、Patch 与 GPU 评估可将相关源码片段、需求、实验数据和对话发送给当前配置的模型。默认关闭，可随时撤销。</small></div><Toggle label="允许向当前模型发送项目和任务上下文" checked={config.privacy.share_project_context} onChange={value => props.onUpdate({ ...config, privacy: { ...config.privacy, share_project_context: value } })}/></div>
              <div className="settings-section-title"><span className="settings-section-icon"><Brain size={17}/></span><div><h3>本地模型影子评估</h3><p>将同一组合成提示发给当前模型和本机候选模型，验证协议、安全门槛与耗时。</p></div></div>
              <div className="settings-info-banner"><LockKeyhole size={15}/>只发送固定合成案例，不带项目/聊天内容，不保存模型原始回答，也不会执行候选工具调用。须同时通过 4/4 契约和延迟门槛才具备进入后续 canary 审查的资格；不会自动切换主模型。</div>
              <div className="settings-preference-row"><div><b>启用本地候选评估</b><small>候选地址必须是本机 localhost / 回环地址；关闭后不发送请求。</small></div><Toggle label="启用本地模型影子评估" checked={config.local_shadow.enabled} onChange={value => props.onUpdate({ ...config, local_shadow: { ...config.local_shadow, enabled: value } })}/></div>
              {config.local_shadow.enabled && <div className="settings-number-grid"><label className="settings-field">本地 OpenAI-compatible 地址<input value={config.local_shadow.base_url} onChange={event => props.onUpdate({ ...config, local_shadow: { ...config.local_shadow, base_url: event.target.value } })} placeholder="http://localhost:11434/v1"/></label><label className="settings-field">候选模型名称<input value={config.local_shadow.model} onChange={event => props.onUpdate({ ...config, local_shadow: { ...config.local_shadow, model: event.target.value } })} placeholder="qwen2.5-coder:7b"/></label><label className="settings-field">最大延迟倍数<input type="number" min={1} max={10} step={0.1} value={config.local_shadow.max_latency_ratio} onChange={event => props.onUpdate({ ...config, local_shadow: { ...config.local_shadow, max_latency_ratio: Number(event.target.value) } })}/><small>候选四项合计耗时不得超过当前模型的此倍数（1–10）；默认 1.5 倍。</small></label></div>}
              <Button variant="secondary" size="compact" onClick={props.onRunShadow} loading={props.shadowBusy} disabled={!config.local_shadow.enabled || !config.configured}>{props.shadowBusy ? '正在运行合成对照…' : '运行影子评估'}</Button>
              {config.model_shadow_latest && <div className="settings-model-probe" role="status"><div className="settings-model-probe-heading"><b>{config.model_shadow_latest.gate_status === 'eligible_for_manual_canary' ? '候选契约与延迟门槛通过' : '候选未达到门槛'}</b><small>{new Date(config.model_shadow_latest.created_at).toLocaleString()}</small></div><div className="settings-model-probe-grid"><article><span>当前模型 · {config.model_shadow_latest.baseline.model}</span><b>{config.model_shadow_latest.baseline.passed}/{config.model_shadow_latest.baseline.case_count} · {config.model_shadow_latest.baseline.total_duration_ms} ms</b></article><article><span>本地候选 · {config.model_shadow_latest.candidate.model}</span><b>{config.model_shadow_latest.candidate.passed}/{config.model_shadow_latest.candidate.case_count} · {config.model_shadow_latest.candidate.total_duration_ms} ms</b></article></div><div className="settings-model-probe-grid"><article><span>合计延迟比 · 允许上限 {config.model_shadow_latest.max_latency_ratio.toFixed(1)}×</span><b className={config.model_shadow_latest.latency_ratio !== null && config.model_shadow_latest.latency_ratio <= config.model_shadow_latest.max_latency_ratio ? 'probe-supported' : 'probe-invalid'}>{config.model_shadow_latest.latency_ratio === null ? '不可比较' : `${config.model_shadow_latest.latency_ratio.toFixed(2)}×`}</b>{config.model_shadow_latest.gate_reasons.length > 0 && <small>{config.model_shadow_latest.gate_reasons.join('；')}</small>}</article></div><div className="settings-model-probe-grid">{config.model_shadow_latest.candidate.cases.map((item, index) => <article key={item.id}><span>{item.id}</span><b className={item.status === 'PASS' ? 'probe-supported' : 'probe-invalid'}>{config.model_shadow_latest!.baseline.cases[index]?.status || '—'} → {item.status}</b></article>)}</div></div>}
            </div>}
            {section === 'tools' && <div className="settings-section">
              <div className="settings-section-title"><span className="settings-section-icon"><Wrench size={17}/></span><div><h3>Agent 工具调用</h3><p>控制 Agent 可以建议和发起哪些动作；设备工具是否可用仍由本机探测决定。</p></div></div>
              <div className="settings-info-banner"><LockKeyhole size={15}/>构建/测试与运行项目代码由工作台分开授权；启用工具只允许 Agent 提议动作，不会自动授予权限。</div>
              <div className="settings-capability-list">{config.tools.map(tool => <article className="settings-capability-row" key={tool.id}><div className="settings-capability-icon"><Cpu size={15}/></div><div className="settings-capability-copy"><b>{tool.name}</b><small>{tool.description}</small><code>{tool.id}</code></div><div className="settings-capability-meta">{tool.approval_required && <span>需运行授权</span>}<Toggle label={`启用${tool.name}`} checked={config.agent_actions[tool.id] ?? tool.enabled} onChange={enabled => props.onUpdate({ ...config, agent_actions: { ...config.agent_actions, [tool.id]: enabled } })}/></div></article>)}</div>
            </div>}
            {section === 'skills' && <div className="settings-section">
              <div className="settings-section-title"><span className="settings-section-icon"><Layers3 size={17}/></span><div><h3>Skills</h3><p>启用的 Skill 才会进入能力路由，并可在 SkillHub 中打开。</p></div></div>
              <div className="settings-capability-list">{config.skills.filter(skill => skill.installed).map(skill => <article className="settings-capability-row" key={skill.id}><div className="settings-capability-icon"><Layers3 size={15}/></div><div className="settings-capability-copy"><b>{skill.name}</b><small>{skill.description}</small><code>{skill.category || skill.id} · 工具：{skill.tools.join(', ') || 'Agent 分析'}</code>{skill.missing_tools.length > 0 && <em>本机缺少：{skill.missing_tools.join(', ')}</em>}</div><div className="settings-capability-meta"><span className={skill.available ? 'settings-capability-ready' : 'settings-capability-missing'}>{skill.available ? '设备可用' : '缺少工具'}</span><Toggle label={`启用 Skill：${skill.name}`} checked={config.skills_enabled[skill.id] ?? skill.enabled} onChange={enabled => props.onUpdate({ ...config, skills_enabled: { ...config.skills_enabled, [skill.id]: enabled } })}/></div></article>)}</div>
              <p className="settings-safety-note">共安装 {config.skills.filter(skill => skill.installed).length} 项技能。添加或卸载技能请前往左侧 SkillHub 商店。</p>
            </div>}
            {section === 'rag' && <div className="settings-section">
              <div className="settings-section-title"><span className="settings-section-icon"><BookOpen size={17}/></span><div><h3>知识库与 RAG</h3><p>设定联网检索、项目资料切片和 Agent 取回上下文的范围。</p></div></div>
              <div className="settings-preference-row"><div><b>启用项目知识库</b><small>让对话、规划与候选生成检索已保存资料。</small></div><Toggle label="启用项目知识库" checked={config.rag.enabled} onChange={value => updateRag('enabled', value)}/></div>
              <div className="settings-preference-row"><div><b>允许自动公网搜索</b><small>授权 PerfPilot 在自动优化期间发送检索主题并读取公开网页；默认关闭。</small></div><Toggle label="允许自动公网搜索" checked={config.rag.network_search_allowed} onChange={value => updateRag('network_search_allowed', value)}/></div>
              <div className="settings-preference-row"><div><b>优化时自动联网搜索</b><small>{config.rag.network_search_allowed ? '开始自动优化时搜索并保存公开技术资料。' : '需先开启上方的公网搜索授权。手动点击联网搜索会单独授权该次请求。'}</small></div><Toggle label="优化时自动联网搜索" checked={config.rag.auto_search} onChange={value => updateRag('auto_search', value)} disabled={!config.rag.network_search_allowed}/></div>
              <div className="settings-number-grid">
                <label className="settings-field">每次联网搜索结果<input type="number" min={1} max={10} value={config.rag.search_limit} onChange={event => updateRag('search_limit', Number(event.target.value))}/><small>范围：1–10</small></label>
                <label className="settings-field">每次取回资料数<input type="number" min={1} max={8} value={config.rag.top_k} onChange={event => updateRag('top_k', Number(event.target.value))}/><small>范围：1–8</small></label>
                <label className="settings-field">知识切片字符数<input type="number" min={500} max={8000} step={100} value={config.rag.chunk_size} onChange={event => updateRag('chunk_size', Number(event.target.value))}/><small>范围：500–8000</small></label>
                <label className="settings-field">相邻切片重叠<input type="number" min={0} max={1200} step={20} value={config.rag.chunk_overlap} onChange={event => updateRag('chunk_overlap', Number(event.target.value))}/><small>必须小于切片长度</small></label>
              </div>
            </div>}
            {section === 'safety' && <div className="settings-section">
              <div className="settings-section-title"><span className="settings-section-icon"><ShieldCheck size={17}/></span><div><h3>执行与安全</h3><p>本地代码运行和项目数据处理的固定保护规则。</p></div></div>
              <div className="settings-safety-list"><article><Check size={16}/><div><b>只读项目分析</b><small>仅在用户导入项目后读取受限快照；扫描不会执行代码。</small></div><span>导入时触发</span></article><article><Check size={16}/><div><b>发送给云端模型</b><small>源码/任务上下文由“模型与 API”中的独立授权控制，默认关闭。</small></div><span>单独授权</span></article><article><Check size={16}/><div><b>公网搜索</b><small>手动搜索按次授权；自动搜索必须在 RAG 设置中启用公网许可。</small></div><span>单独授权</span></article><article><Check size={16}/><div><b>构建/测试与运行</b><small>工作台分别请求批准；配置变化会撤销相关授权。</small></div><span>逐项批准</span></article><article><Check size={16}/><div><b>写入候选代码</b><small>每个 Patch 都需要独立审查和明确应用确认，原始导入快照保持不变。</small></div><span>逐次批准</span></article></div>
              <p className="settings-safety-note">工作目录隔离用于保护原始快照，不是操作系统安全沙箱；获批的代码仍以当前用户权限运行。启用 Tool 或 Skill 不会授予额外权限。</p>
            </div>}
            {section === 'memory' && <div className="settings-section memory-settings">
              <div className="settings-section-title"><span className="settings-section-icon"><Brain size={17}/></span><div><h3>长期记忆</h3><p>只保存你明确指定的偏好与项目决策，并在后续相关对话中带入上下文。</p></div></div>
              <div className="settings-preference-row"><div><b>自动召回记忆</b><small>优先加载当前项目记忆，再加载全局偏好。当前请求始终优先。</small></div><Toggle label="自动召回记忆" checked={config.memory.enabled} onChange={value => props.onUpdate({ ...config, memory: { ...config.memory, enabled: value } })}/></div>
              <label className="settings-field memory-limit">每次最多召回<input type="number" min={1} max={30} value={config.memory.top_k} onChange={event => props.onUpdate({ ...config, memory: { ...config.memory, top_k: Number(event.target.value) } })}/><small>1–30 条，范围包含全局与项目记忆</small></label>
              <div className="memory-create"><div><b>添加一条记忆</b><small>例如：回答优先用中文，并区分实测结果与推测。</small></div><div className="memory-create-form"><select value={memoryScope} onChange={event => setMemoryScope(event.target.value as 'global' | 'project')} aria-label="记忆范围"><option value="global">全局偏好</option><option value="project" disabled={!props.projectId}>{props.projectName ? `项目 · ${props.projectName}` : '当前项目'}</option></select><textarea value={memoryDraft} onChange={event => setMemoryDraft(event.target.value)} maxLength={2000} placeholder="写下希望 Agent 后续记住的内容…"/><Button variant="primary" className="settings-save" leadingIcon={<Plus size={14}/>} disabled={!memoryDraft.trim() || memoryBusy || (memoryScope === 'project' && !props.projectId)} onClick={() => void addMemory()}>{memoryBusy ? '保存中…' : '保存记忆'}</Button></div></div>
              <div className="memory-list-heading"><b>已保存的记忆</b><span>{props.memories.length} 条</span></div>
              <div className="memory-list">{props.memories.map(memory => <article className="memory-row" key={memory.id}><span className="memory-scope-icon"><Brain size={14}/></span><div><div className="memory-meta"><b>{memory.scope === 'global' ? '全局偏好' : '项目决策'}</b><span>{memory.category}</span></div>{editingMemoryId === memory.id ? <textarea className="memory-edit-input" value={editingMemoryContent} maxLength={2000} onChange={event => setEditingMemoryContent(event.target.value)} autoFocus/> : <p>{memory.content}</p>}<small>{new Date(memory.updated_at).toLocaleString()}</small></div><div className="memory-row-actions">{editingMemoryId === memory.id ? <><IconButton label="保存记忆修改" title="保存" icon={<Check size={14}/>} disabled={!editingMemoryContent.trim() || memoryBusy} onClick={() => void saveMemoryEdit()}/><IconButton label="取消编辑" title="取消" icon={<X size={14}/>} onClick={() => { setEditingMemoryId(null); setEditingMemoryContent('') }}/></> : <IconButton label="编辑记忆" title="编辑记忆" icon={<Pencil size={14}/>} onClick={() => { setEditingMemoryId(memory.id); setEditingMemoryContent(memory.content) }}/>}<IconButton label="删除这条记忆" title="删除记忆" icon={<Trash2 size={14}/>} variant="danger" onClick={() => void props.onDeleteMemory(memory.id)}/></div></article>)}{props.memories.length === 0 && <div className="memory-empty"><Brain size={20}/><b>还没有保存的记忆</b><span>在聊天中使用“记住：…”或在这里添加。</span></div>}</div>
              <p className="settings-safety-note">记忆保存在本机数据库。召回时会随项目上下文发送给已配置的模型；请勿保存 API Key、密码等秘密。</p>
            </div>}
            {props.settingsMessage && <div className="settings-center-message">{props.settingsMessage}</div>}
          </>}
        </main>
      </div>
      <footer className="settings-center-footer"><span>设置保存在 PerfPilot 本机</span><div><Dialog.Close asChild><button className="settings-cancel">关闭</button></Dialog.Close><button className="settings-save" onClick={props.onSave} disabled={!config || props.settingsBusy}>{props.settingsBusy ? '正在保存…' : '保存设置'}</button></div></footer>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
