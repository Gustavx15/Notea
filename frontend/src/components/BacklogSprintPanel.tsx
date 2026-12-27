import { useState, type FormEvent } from 'react'
import { CheckCircle2, Play, Plus, Trash2 } from 'lucide-react'
import type { Sprint, Task } from '../types'

interface BacklogSprintPanelProps {
  sprints: Sprint[]
  tasks: Task[]
  canManage: boolean
  onCreateSprint: (payload: { name: string; goal: string; start_date: string; end_date: string }) => Promise<void>
  onUpdateSprintStatus: (sprintId: number, status: Sprint['status']) => Promise<void>
  onDeleteSprint: (sprintId: number) => Promise<void>
  onAssignSprint: (taskId: string, sprintId: string | null) => void
  onSelectTask: (task: Task) => void
}

const ISSUE_BADGE: Record<string, string> = {
  epic: 'bg-purple-500/20 text-purple-300',
  story: 'bg-emerald-500/20 text-emerald-300',
  bug: 'bg-rose-500/20 text-rose-300',
  task: 'bg-sky-500/20 text-sky-300',
}

export function BacklogSprintPanel({
  sprints,
  tasks,
  canManage,
  onCreateSprint,
  onUpdateSprintStatus,
  onDeleteSprint,
  onAssignSprint,
  onSelectTask,
}: BacklogSprintPanelProps) {
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await onCreateSprint({
      name: name.trim(),
      goal: goal.trim(),
      start_date: startDate,
      end_date: endDate,
    })
    setName('')
    setGoal('')
    setStartDate('')
    setEndDate('')
  }

  const backlogTasks = tasks.filter((t) => !t.sprintId)

  const renderTaskRow = (t: Task) => (
    <div
      key={t.id}
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
    >
      <button
        type="button"
        onClick={() => onSelectTask(t)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-indigo-300"
      >
        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${ISSUE_BADGE[t.issueType ?? 'task']}`}>
          {t.issueType ?? 'task'}
        </span>
        <span className="font-mono text-slate-400">{t.taskKey}</span>
        <span className="truncate font-medium text-slate-100">{t.title}</span>
      </button>
      <div className="flex items-center gap-2">
        {typeof t.storyPoints === 'number' && (
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
            {t.storyPoints} pts
          </span>
        )}
        <select
          value={t.sprintId ?? ''}
          onChange={(e) => onAssignSprint(t.id, e.target.value || null)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-500/60 focus:outline-none"
        >
          <option value="">Backlog</option>
          {sprints.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Backlog &amp; Sprint Planning</h2>
        <span className="text-xs text-slate-400">{sprints.length} sprint • {backlogTasks.length} di backlog</span>
      </div>

      {canManage && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 sm:grid-cols-5">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Sprint (mis: Sprint 1)"
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none sm:col-span-2"
          />
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Target sprint"
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
          />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-xs text-slate-100 focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-xs text-slate-100 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      )}

      {sprints.map((sprint) => {
        const sprintTasks = tasks.filter((t) => String(t.sprintId ?? '') === String(sprint.id))
        const pts = sprintTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0)
        return (
          <div key={sprint.id} className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white">{sprint.name}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                    sprint.status === 'active'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : sprint.status === 'completed'
                        ? 'bg-slate-700 text-slate-300'
                        : 'bg-indigo-500/20 text-indigo-300'
                  }`}>
                    {sprint.status}
                  </span>
                  <span className="text-xs text-slate-400">{sprintTasks.length} task • {pts} pts</span>
                </div>
                {sprint.goal && <p className="mt-0.5 text-xs text-slate-400">{sprint.goal}</p>}
              </div>
              {canManage && (
                <div className="flex items-center gap-1.5">
                  {sprint.status === 'planned' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSprintStatus(sprint.id, 'active')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      <Play className="h-3 w-3" /> Mulai
                    </button>
                  )}
                  {sprint.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSprintStatus(sprint.id, 'completed')}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-600"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Selesaikan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteSprint(sprint.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-2">
              {sprintTasks.map(renderTaskRow)}
              {sprintTasks.length === 0 && <p className="text-xs text-slate-500">Belum ada task di sprint ini.</p>}
            </div>
          </div>
        )
      })}

      <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
        <h3 className="text-sm font-semibold text-white">Product Backlog ({backlogTasks.length})</h3>
        <div className="space-y-2">
          {backlogTasks.map(renderTaskRow)}
          {backlogTasks.length === 0 && <p className="text-xs text-slate-500">Semua task sudah masuk sprint.</p>}
        </div>
      </div>
    </div>
  )
}