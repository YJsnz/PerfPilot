import { useRef, useState } from 'react'
import { Activity, ArrowLeft, Check, CircleHelp, LoaderCircle, Plus, Search, TriangleAlert, X } from 'lucide-react'
import Button, { IconButton } from './primitives/Button'
import DestructiveConfirmationDialog from './primitives/DestructiveConfirmationDialog'
import GlobalSearch from './GlobalSearch'

const variants = ['primary', 'secondary', 'quiet', 'danger'] as const

export default function ComponentGallery() {
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [confirmationOpen, setConfirmationOpen] = useState(false)
  const confirmationTriggerRef = useRef<HTMLElement | null>(null)

  return <main className="component-gallery">
    <header className="component-gallery-header">
      <Button variant="quiet" leadingIcon={<ArrowLeft size={16}/>} onClick={() => { window.location.href = '/' }}>返回 PerfPilot</Button>
      <div><span className="component-gallery-kicker">PERFPILOT · UI INVENTORY</span><h1>组件与状态预览</h1><p>共享设计 Token 和基础控件的交互样例。通过这些状态检查视觉与可访问性行为。</p></div>
      <span className="component-gallery-version">FOUNDATION · 01</span>
    </header>

    <section className="component-gallery-section">
      <div className="component-gallery-title"><div><span>01 · ACTIONS</span><h2>按钮</h2></div><p>支持焦点、悬停、按下、禁用和忙碌状态；图标按钮必须提供可读名称。</p></div>
      <div className="component-gallery-card">
        <div className="component-gallery-row component-gallery-button-row">
          {variants.map(variant => <Button key={variant} variant={variant} leadingIcon={variant === 'primary' ? <Plus size={15}/> : undefined} onClick={() => setNotice(`${variant} 按钮已触发`)}>{variant}</Button>)}
        </div>
        <div className="component-gallery-row">
          <Button size="compact" leadingIcon={<Check size={14}/>}>紧凑操作</Button>
          <Button size="regular" leadingIcon={<Check size={14}/>}>标准操作</Button>
          <Button disabled>不可用</Button>
          <Button loading>正在保存</Button>
          <IconButton label="搜索项目" icon={<Search size={15}/>}/>
          <IconButton label="帮助说明" icon={<CircleHelp size={15}/>}/>
          <IconButton label="关闭预览" icon={<X size={15}/>} variant="danger"/>
        </div>
        {notice && <div className="component-gallery-notice" role="status"><Check size={14}/>{notice}<button onClick={() => setNotice('')} aria-label="关闭提示"><X size={13}/></button></div>}
      </div>
    </section>

    <section className="component-gallery-section">
      <div className="component-gallery-title"><div><span>02 · FORM CONTROLS</span><h2>输入与反馈</h2></div><p>展示可用、聚焦、错误和禁用状态；错误说明通过关联文本呈现。</p></div>
      <div className="component-gallery-grid">
        <article className="component-gallery-card"><label className="component-gallery-label" htmlFor="gallery-search">搜索字段</label><div className="component-gallery-input-wrap"><Search size={15}/><input id="gallery-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索项目、任务或技能"/></div><small>输入内容：{query || '空'}</small></article>
        <article className="component-gallery-card"><label className="component-gallery-label" htmlFor="gallery-error">错误状态</label><input id="gallery-error" className="component-gallery-input-error" aria-invalid="true" aria-describedby="gallery-error-message" defaultValue="unknown-device"/><small id="gallery-error-message" className="component-gallery-error-copy"><TriangleAlert size={13}/>未识别该设备，请选择可用目标。</small></article>
        <article className="component-gallery-card"><label className="component-gallery-label" htmlFor="gallery-disabled">禁用状态</label><input id="gallery-disabled" disabled value="等待项目分析完成"/><small>字段禁用时仍保持可读对比度。</small></article>
      </div>
    </section>

    <section className="component-gallery-section">
      <div className="component-gallery-title"><div><span>03 · FEEDBACK</span><h2>状态、空态与加载</h2></div><p>状态组件必须表达明确结果；操作控件在加载期间保持状态和反馈。</p></div>
      <div className="component-gallery-grid component-gallery-feedback-grid">
        <article className="component-gallery-card"><span className="component-gallery-status is-success"><Check size={14}/>验证通过</span><p>正确性校验与性能门槛都已满足。</p></article>
        <article className="component-gallery-card"><span className="component-gallery-status is-warning"><TriangleAlert size={14}/>需要检查</span><p>缺少 GPU 计数器证据，暂不判断设备收益。</p></article>
        <article className="component-gallery-card"><span className="component-gallery-status is-running"><Activity size={14}/>运行中</span><p>正在测量候选版本，保留当前进度。</p><div className="component-gallery-progress"><i/></div></article>
        <article className="component-gallery-card component-gallery-empty"><Search size={21}/><b>没有匹配结果</b><span>调整筛选条件后再试。</span></article>
      </div>
      <div className="component-gallery-card component-gallery-loading"><LoaderCircle size={17} className="component-gallery-spin"/><span>加载预览状态</span><Button size="compact" loading={busy} onClick={() => { setBusy(true); window.setTimeout(() => setBusy(false), 900) }}>{busy ? '正在加载…' : '演示加载状态'}</Button></div>
    </section>

    <section className="component-gallery-section">
      <div className="component-gallery-title"><div><span>04 · COMMAND PALETTE</span><h2>项目与任务搜索</h2></div><p>复用应用内命令面板，预览输入筛选、键盘选中、焦点管理与无结果状态。以下均为演示记录。</p></div>
      <div className="component-gallery-card component-gallery-loading"><Search size={17}/><span>示例数据：两个本地项目与两个任务</span><Button size="compact" leadingIcon={<Search size={14}/>} onClick={() => setSearchOpen(true)}>打开搜索面板</Button></div>
    </section>

    <section className="component-gallery-section">
      <div className="component-gallery-title"><div><span>05 · DESTRUCTIVE ACTION</span><h2>危险操作确认</h2></div><p>通过共享 Radix Dialog 呈现操作影响、取消与危险确认；支持 Escape 关闭和关闭后的焦点恢复。</p></div>
      <div className="component-gallery-card component-gallery-loading"><TriangleAlert size={17}/><span>确认操作不会删除组件预览中的真实数据。</span><Button size="compact" variant="danger" onClick={event => { confirmationTriggerRef.current = event.currentTarget; setConfirmationOpen(true) }}>预览删除确认</Button></div>
    </section>

    <footer className="component-gallery-footer">预览路由 <code>/component-preview</code> · 设计 Token 来源 <code>design-tokens.css</code></footer>
    <GlobalSearch open={searchOpen} projects={[{ id: 'demo-sobel', name: 'vision-sobel' }, { id: 'demo-armor', name: 'vision-armor' }]} tasks={[{ id: 'demo-task-1', project_id: 'demo-sobel', status: 'FINAL_REVIEW', created_at: '', goal_json: JSON.stringify({ user_goal: '优化 Sobel 边缘检测的端到端耗时' }) }, { id: 'demo-task-2', project_id: 'demo-armor', status: 'PLAN_REVIEW', created_at: '', goal_json: JSON.stringify({ user_goal: '比较 ONNX 视觉推理的 CPU 与 CUDA 路线' }) }]} onClose={() => setSearchOpen(false)} onSelectProject={project => setNotice(`示例选择项目：${project.name}`)} onSelectTask={task => setNotice(`示例打开任务：${task.id}`)}/>
    <DestructiveConfirmationDialog open={confirmationOpen} title="删除此示例？" description="这只会重置组件预览中的演示状态，不会删除项目或修改真实文件。" confirmLabel="确认演示" returnFocusRef={confirmationTriggerRef} onCancel={() => setConfirmationOpen(false)} onConfirm={() => { setConfirmationOpen(false); setNotice('已完成确认弹窗交互演示，未修改任何项目数据。') }}/>
  </main>
}
