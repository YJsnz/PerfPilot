type Report = {
  status?: string
  total_ns?: number
  row_count?: number
  groups_ns?: Record<string, number>
  top?: { name: string; total_ns: number; count: number }[]
}

type Summary = { status?: string; reports?: Record<string, Report> }

const labels: Record<string, string> = {
  cuda_gpu_kern_sum: 'GPU Kernel 累计时间',
  cuda_gpu_mem_time_sum: 'GPU 显存操作累计时间',
  cuda_api_sum: 'CUDA API 累计时间',
}
const directions: Record<string, string> = {
  host_to_device: '主机到设备', device_to_host: '设备到主机',
  device_to_device: '设备内复制', peer_to_peer: '设备间复制',
  synchronization_api: '已识别同步 API', other: '其他',
}

export default function NsysCudaSummary({ summary }: { summary?: Summary | null }) {
  if (!summary) return null
  const ms = (ns?: number) => typeof ns === 'number' && Number.isFinite(ns) ? `${(ns / 1_000_000).toFixed(3)} ms` : '—'
  return <section className="cuda-result" aria-label="CUDA 时间线汇总">
    <b>CUDA 时间线汇总 · {summary.status === 'measured' ? '已采集' : summary.status === 'partial' ? '部分可用' : '不可用'}</b>
    {Object.entries(labels).map(([key, label]) => {
      const report = summary.reports?.[key]
      return <div key={key}>
        <small>{label} · {report?.status === 'measured' ? ms(report.total_ns) : '不可用'}</small>
        {report?.status === 'measured' && Object.entries(report.groups_ns || {}).map(([group, value]) =>
          <small key={group}>{directions[group] || group} · {ms(value)}</small>)}
        {report?.status === 'measured' && report.top?.slice(0, 3).map((row, index) =>
          <small key={index}>{row.name} · {ms(row.total_ns)} · {row.count} 次</small>)}
      </div>
    })}
    <small>累计时间可能跨流或与 API 调用重叠，无法直接相加为端到端耗时。</small>
  </section>
}
