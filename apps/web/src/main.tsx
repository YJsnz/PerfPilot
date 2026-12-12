import React, { Component, ErrorInfo, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import perfpilotLogo from './assets/perfpilot-logo.png'
import './ui/style.css'
import './ui/runner.css'
import './ui/workbench.css'
import './ui/chat-home.css'
import './ui/agent-chat.css'
import './ui/single-sidebar.css'
import './ui/patch-review.css'
import './ui/settings.css'
import './ui/modules.css'
import './ui/workbench-redesign.css'
import './ui/codex-theme.css'
import './ui/settings-center.css'
import './ui/cuda-lab.css'
import './ui/design-tokens.css'
import './ui/component-gallery.css'
import './ui/workbench-container.css'
import './ui/global-search.css'
import './ui/readability.css'
import './ui/frontend-foundation.css'
import './ui/agent-redesign.css'
import './ui/workbench-polish.css'
import './ui/cuda-lab-polish.css'
import './ui/skillhub-polish.css'
import './ui/settings-polish.css'
import './ui/explorer-polish.css'
import './ui/interaction-system.css'
import './ui/workspace.css'
import '@fontsource-variable/space-grotesk/index.css'
import '@fontsource-variable/noto-sans-sc/index.css'
import '@fontsource/noto-serif-sc/700.css'
import '@fontsource-variable/jetbrains-mono/index.css'
import './ui/light.css'
import './ui/experiment-desk.css'

type GuardState = { error: Error | null }

class AppCrashBoundary extends Component<{ children: ReactNode }, GuardState> {
  state: GuardState = { error: null }

  static getDerivedStateFromError(error: Error): GuardState { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PerfPilot render failed', error, info.componentStack)
  }

  render() {
    if (this.state.error) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#1c1d1e', color: '#eceeed', fontFamily: 'system-ui, sans-serif' }}>
      <section style={{ width: 'min(720px, 100%)', padding: 24, border: '1px solid #514442', borderRadius: 12, background: '#252627' }}>
        <p style={{ color: '#f0b5a6', marginBottom: 10 }}>PerfPilot 页面渲染失败</p>
        <h1 style={{ fontSize: 20, marginBottom: 12 }}>错误信息</h1>
        <pre style={{ overflow: 'auto', whiteSpace: 'pre-wrap', color: '#c8cdca', fontSize: 13 }}>{this.state.error.stack || this.state.error.message}</pre>
        <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: '9px 13px', border: 0, borderRadius: 7, background: '#9bdabc', color: '#17221c' }}>重新加载</button>
      </section>
    </main>
    return this.props.children
  }
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('PerfPilot mount element #root was not found')
const favicon = document.createElement('link')
favicon.rel = 'icon'
favicon.type = 'image/png'
favicon.href = perfpilotLogo
document.head.append(favicon)
const root = createRoot(rootElement)
const route = window.location.pathname.replace(/\/$/, '')
const entry = route === '/component-preview'
  ? import('./ui/ComponentGallery').then(({ default: Gallery }) => <Gallery />)
  : import('./ui/App').then(({ default: App }) => <AppCrashBoundary><App /></AppCrashBoundary>)
entry.then(content => {
  root.render(<React.StrictMode>{content}</React.StrictMode>)
}).catch(error => {
  console.error('PerfPilot failed to load application modules', error)
  root.render(<main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#1c1d1e', color: '#eceeed', fontFamily: 'system-ui, sans-serif' }}><section style={{ width: 'min(720px, 100%)', padding: 24, border: '1px solid #514442', borderRadius: 12, background: '#252627' }}><p style={{ color: '#f0b5a6', marginBottom: 10 }}>PerfPilot 模块加载失败</p><pre style={{ overflow: 'auto', whiteSpace: 'pre-wrap', color: '#c8cdca', fontSize: 13 }}>{String(error?.stack || error)}</pre><button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: '9px 13px', border: 0, borderRadius: 7, background: '#9bdabc', color: '#17221c' }}>重新加载</button></section></main>)
})
