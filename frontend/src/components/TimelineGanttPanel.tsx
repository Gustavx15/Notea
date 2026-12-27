import { useState, type FormEvent } from 'react'
import { Flag, Plus, Trash2 } from 'lucide-react'
import type { Column, Milestone, Task } from '../types'

interface TimelineGanttPanelProps {
  tasks: Task[]
  columns: Column[]
  milestones: Milestone[]
  canManage: boolean
  onSelectTask: (task: Task) => void
  onCreateMilestone: (payload: { title: string; due_date: string }) => Promise<void>
  onToggleMilestone: (milestone: Milestone) => Promise<void>
  onDeleteMilestone: (id: number) => Promise<void>
}

export function TimelineGanttPanel({
  tasks,
  columns,
  milestones,
  canManage,
  onSelectTask,
  onCreateMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}: TimelineGanttPanelProps) {
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')

  const timestamps = tasks.flatMap((t) => [
    new Date(t.startDate).getTime(),
    new Date(t.dueDate).getTime(),
  ]).filter((n) => Number.isFinite(n))

  const minTs = timestamps.length ? Math.min(...timestamps) : Date.now()
  const maxTs = timestamps.length ? Math.max(...timestamps) : Date.now() + 86400000 * 7
  const span = Math.max(86400000, maxTs - minTs)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await onCreateMilestone({ title: title.trim(), due_date: dueDate })
    setTitle('')
    setDueDate('')
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
            <Flag className="h-4 w-4 text-amber-400" /> Milestones ({milestones.length})
          </h2>
        </div>
        {canManage && (
          <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nama milestone (mis: Beta Release)"
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah
            </button>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          {milestones.map((m) => (
            <div key={m.id} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs">
              <button
                type="button"
                onClick={() => canManage && onToggleMilestone(m)}
                className={m.status === 'reached' ? 'font-medium text-emerald-300 line-through' : 'font-medium text-slate-200'}
              >
                {m.title}
              </button>
              {m.due_date && <span className="text-[11px] text-slate-500">{m.due_date.slice(0, 10)}</span>}
              {canManage && (
                <button type="button" onClick={() => onDeleteMilestone(m.id)} className="text-slate-500 hover:text-rose-400">
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
          {milestones.length === 0 && <p className="text-xs text-slate-500">Belum ada milestone.</p>}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
        <h2 className="text-sm font-semibold text-white">Gantt Timeline</h2>
        <div className="space-y-2.5">
          {tasks.map((t) => {
            const col = columns.find((c) => c.id === t.columnId)
            const s = new Date(t.startDate).getTime()
            const e = new Date(t.dueDate).getTime()
            const start = Number.isFinite(s) ? s : minTs
            const end = Number.isFinite(e) ? Math.max(start + 86400000, e) : start + 86400000
            const leftPct = Math.max(0, Math.min(92, ((start - minTs) / span) * 100))
            const widthPct = Math.max(8, Math.min(100 - leftPct, ((end - start) / span) * 100))

            return (
              <div key={t.id} onClick={() => onSelectTask(t)} className="cursor-pointer space-y-1 rounded-xl border border-slate-800/70 bg-slate-950/60 p-2.5 hover:border-indigo-500/40">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-slate-100">
                    <span className="mr-2 font-mono text-indigo-300">{t.taskKey}</span>
                    {t.title}
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-500">{t.startDate} → {t.dueDate}</span>
                </div>
                <div className="relative h-3 rounded-full bg-slate-800/80">
                  <div
                    className="absolute top-0 h-3 rounded-full transition-all"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      backgroundColor: col?.color ?? '#6366f1',
                    }}
                  />
                </div>
              </div>
            )
          })}
          {tasks.length === 0 && <p className="text-xs text-slate-500">Belum ada task untuk ditampilkan.</p>}
        </div>
      </div>
    </div>
  )
}