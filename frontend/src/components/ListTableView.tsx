import { useState } from 'react'
import { Copy, Trash2 } from 'lucide-react'
import type { Column, Member, Sprint, Task, TaskPriority } from '../types'

interface ListTableViewProps {
  tasks: Task[]
  columns: Column[]
  members: Member[]
  sprints: Sprint[]
  onSelectTask: (task: Task) => void
  onUpdateTask: (task: Task) => void
  onDuplicateTask: (taskId: string) => void
  onBulkAction: (taskIds: string[], action: 'move_column' | 'set_priority' | 'assign_sprint' | 'archive', value?: string) => Promise<void>
}

export function ListTableView({
  tasks,
  columns,
  members,
  sprints,
  onSelectTask,
  onUpdateTask,
  onDuplicateTask,
  onBulkAction,
}: ListTableViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkPriority, setBulkPriority] = useState<TaskPriority>('high')
  const [bulkColId, setBulkColId] = useState<string>(columns[0]?.id ?? '')

  const allSelected = tasks.length > 0 && selectedIds.length === tasks.length
  const toggleAll = () => setSelectedIds(allSelected ? [] : tasks.map((t) => t.id))
  const toggleOne = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const runBulk = async (action: 'move_column' | 'set_priority' | 'assign_sprint' | 'archive', value?: string) => {
    if (selectedIds.length === 0) return
    await onBulkAction(selectedIds, action, value)
    setSelectedIds([])
  }

  return (
    <div className="space-y-3">
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#18181B]/15 bg-[#18181B] px-4 py-2.5 text-xs text-white shadow-sm">
          <span className="font-medium">{selectedIds.length} task dipilih</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkColId}
              onChange={(e) => setBulkColId(e.target.value)}
              className="rounded-lg bg-white/10 px-2 py-1 text-xs text-white focus:outline-none"
            >
              {columns.map((c) => (
                <option key={c.id} value={c.id} className="text-[#18181B]">
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => runBulk('move_column', bulkColId)}
              className="rounded-lg bg-white/15 px-2.5 py-1 font-medium hover:bg-white/25"
            >
              Pindah Kolom
            </button>

            <select
              value={bulkPriority}
              onChange={(e) => setBulkPriority(e.target.value as TaskPriority)}
              className="rounded-lg bg-white/10 px-2 py-1 text-xs text-white focus:outline-none"
            >
              <option value="urgent" className="text-[#18181B]">Urgent</option>
              <option value="high" className="text-[#18181B]">High</option>
              <option value="medium" className="text-[#18181B]">Medium</option>
              <option value="low" className="text-[#18181B]">Low</option>
            </select>
            <button
              type="button"
              onClick={() => runBulk('set_priority', bulkPriority)}
              className="rounded-lg bg-white/15 px-2.5 py-1 font-medium hover:bg-white/25"
            >
              Set Priority
            </button>

            <button
              type="button"
              onClick={() => runBulk('archive')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#E11D48] px-2.5 py-1 font-medium text-white hover:bg-[#BE123C]"
            >
              <Trash2 className="h-3 w-3" /> Arsipkan
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#E6E8EC] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E6E8EC] bg-[#FAFAFB] text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
              <th className="w-10 px-3 py-2.5">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} className="rounded border-[#D5D8DE]" />
              </th>
              <th className="px-3 py-2.5">Task</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Priority</th>
              <th className="px-3 py-2.5">Sprint</th>
              <th className="px-3 py-2.5">SP</th>
              <th className="px-3 py-2.5">Due Date</th>
              <th className="px-3 py-2.5">Assignee</th>
              <th className="w-14 px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F2F4]">
            {tasks.map((task) => {
              const checked = selectedIds.includes(task.id)
              const assignees = members.filter((m) => task.assigneeIds.includes(m.id))
              return (
                <tr key={task.id} className={`transition hover:bg-[#FAFAFB] ${checked ? 'bg-[#F0F6FC]' : ''}`}>
                  <td className="px-3 py-2.5">
                    <input type="checkbox" checked={checked} onChange={() => toggleOne(task.id)} className="rounded border-[#D5D8DE]" />
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="max-w-[280px] truncate text-left font-medium text-[#18181B] hover:underline"
                    >
                      <span className="mr-2 font-mono text-[11px] text-[#6B7280]">{task.taskKey}</span>
                      {task.title}
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={task.columnId}
                      onChange={(e) => onUpdateTask({ ...task, columnId: e.target.value })}
                      className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-[11px] font-medium text-[#18181B] transition hover:border-white/15 hover:bg-white/[0.04] focus:border-[#4F6DF5] focus:outline-none"
                    >
                      {columns.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={task.priority}
                      onChange={(e) => onUpdateTask({ ...task, priority: e.target.value as TaskPriority })}
                      className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-[11px] font-medium text-[#18181B] transition hover:border-white/15 hover:bg-white/[0.04] focus:border-[#4F6DF5] focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={task.sprintId ?? ''}
                      onChange={(e) => onUpdateTask({ ...task, sprintId: e.target.value || null })}
                      className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-[11px] font-medium text-[#18181B] transition hover:border-white/15 hover:bg-white/[0.04] focus:border-[#4F6DF5] focus:outline-none"
                    >
                      <option value="">Backlog</option>
                      {sprints.map((s) => (
                        <option key={s.id} value={String(s.id)}>{s.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={task.storyPoints ?? ''}
                      onChange={(e) =>
                        onUpdateTask({
                          ...task,
                          storyPoints: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      placeholder="-"
                      className="w-14 rounded-lg border border-transparent bg-transparent px-2 py-1 text-[11px] text-[#18181B] transition hover:border-white/15 hover:bg-white/[0.04] focus:border-[#4F6DF5] focus:outline-none"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="date"
                      value={task.dueDate}
                      onChange={(e) => onUpdateTask({ ...task, dueDate: e.target.value })}
                      className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFB] px-2 py-1 text-[11px] text-[#18181B] focus:outline-none"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex -space-x-1.5">
                      {assignees.map((m) => (
                        <span
                          key={m.id}
                          title={m.name}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-semibold text-white ring-2 ring-white ${m.color}`}
                        >
                          {m.initials}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      title="Duplikasi task"
                      onClick={() => onDuplicateTask(task.id)}
                      className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#18181B]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              )
            })}
            {tasks.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-[#6B7280]">
                  Tidak ada task yang sesuai filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
