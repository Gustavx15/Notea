import { AlertTriangle, CheckCircle2, FolderKanban, Layers, Users } from 'lucide-react'

export interface WorkspaceAnalytics {
  total_projects: number
  total_tasks: number
  completed_tasks: number
  overdue_tasks: number
  completion_rate: number
  by_priority: {
    urgent: number
    high: number
    medium: number
    low: number
  }
  by_status: {
    name: string
    color: string
    count: number
  }[]
  workload: {
    user_id: number
    name: string
    total: number
    done: number
  }[]
}

const PRIORITY_META = [
  { key: 'urgent', label: 'Urgent', color: '#f43f5e' },
  { key: 'high', label: 'High', color: '#f59e0b' },
  { key: 'medium', label: 'Medium', color: '#38bdf8' },
  { key: 'low', label: 'Low', color: '#64748b' },
] as const

export function AnalyticsPanel({
  analytics,
}: {
  analytics: WorkspaceAnalytics
}) {
  const maxStatus = Math.max(1, ...analytics.by_status.map((s) => s.count))
  const maxPriority = Math.max(1, ...Object.values(analytics.by_priority))
  const maxWorkload = Math.max(1, ...analytics.workload.map((w) => w.total))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total Project',
            value: String(analytics.total_projects),
            hint: 'Aktif di workspace',
            icon: FolderKanban,
            color: 'text-indigo-400',
          },
          {
            label: 'Total Task',
            value: String(analytics.total_tasks),
            hint: `${analytics.completion_rate}% selesai`,
            icon: Layers,
            color: 'text-sky-400',
          },
          {
            label: 'Task Selesai',
            value: String(analytics.completed_tasks),
            hint: 'Kolom Done',
            icon: CheckCircle2,
            color: 'text-emerald-400',
          },
          {
            label: 'Task Terlambat',
            value: String(analytics.overdue_tasks),
            hint: 'Melewati deadline',
            icon: AlertTriangle,
            color: analytics.overdue_tasks > 0 ? 'text-rose-400' : 'text-slate-400',
          },
        ].map((stat) => {
          const Icon = stat.icon
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{stat.label}</span>
                <Icon className={`h-4 w-4 ${stat.color}`} />
              </div>
              <p className="mt-2 text-2xl font-semibold text-white">{stat.value}</p>
              <p className="mt-0.5 text-xs text-slate-500">{stat.hint}</p>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="text-sm font-semibold text-white">Distribusi Status</h3>
          <div className="mt-4 space-y-3">
            {analytics.by_status.length === 0 && (
              <p className="text-xs text-slate-500">Belum ada task di workspace ini.</p>
            )}
            {analytics.by_status.map((item) => {
              const pct = Math.round((item.count / maxStatus) * 100)
              return (
                <div key={item.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{item.name}</span>
                    <span className="font-medium text-slate-200">{item.count}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="text-sm font-semibold text-white">Distribusi Priority</h3>
          <div className="mt-4 space-y-3">
            {PRIORITY_META.map((p) => {
              const count = analytics.by_priority[p.key]
              const pct = Math.round((count / maxPriority) * 100)
              return (
                <div key={p.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{p.label}</span>
                    <span className="font-medium text-slate-200">{count}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: p.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
          <Users className="h-4 w-4 text-sky-400" />
          Beban Kerja per Anggota
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {analytics.workload.map((item) => {
            const pct = Math.round((item.total / maxWorkload) * 100)
            const donePct = item.total > 0 ? Math.round((item.done / item.total) * 100) : 0
            return (
              <div
                key={item.user_id}
                className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-100">{item.name}</span>
                  <span className="text-slate-400">
                    {item.done}/{item.total} selesai ({donePct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
