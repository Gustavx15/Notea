import { useRef, useState } from 'react'
import {
  CheckSquare,
  Clock,
  Download,
  Eye,
  Link2,
  Loader2,
  MessageSquare,
  Paperclip,
  Pin,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { apiRequest } from '../lib/api'
import type {
  Column,
  Dependency,
  IssueType,
  Label,
  Member,
  Milestone,
  Sprint,
  Task,
  TaskPriority,
  TimeEntry,
} from '../types'

export interface TaskAttachment {
  id: number
  file_name: string
  mime_type: string
  file_size: number
  uploaded_by: string
  created_at: string
}

interface TaskDrawerProps {
  task: Task | null
  allTasks?: Task[]
  columns: Column[]
  members: Member[]
  labels: Label[]
  sprints?: Sprint[]
  milestones?: Milestone[]
  dependencies?: Dependency[]
  timeEntries?: TimeEntry[]
  totalMinutes?: number
  currentUserId: string
  onClose: () => void
  onUpdate: (updated: Task) => void
  onMove: (taskId: string, targetColumnId: string) => void
  onDelete: (taskId: string) => void
  onAddSubtask: (taskId: string, title: string) => void
  onToggleSubtask: (taskId: string, subtaskId: string) => void
  onDeleteSubtask: (taskId: string, subtaskId: string) => void
  onAddComment: (taskId: string, body: string, parentId?: string | null) => void
  onEditComment?: (commentId: string, body: string) => void
  onDeleteComment?: (commentId: string) => void
  onAddDependency?: (taskId: string, targetTaskId: number, type: 'blocks' | 'relates_to') => void
  onDeleteDependency?: (dependencyId: number) => void
  onStartTimer?: (taskId: string) => void
  onStopTimer?: (entryId: number) => void
  onLogTime?: (taskId: string, minutes: number, note: string) => void
  onDeleteTimeEntry?: (entryId: number) => void
  attachments?: TaskAttachment[]
  uploadingAttachment?: boolean
  onUploadAttachment?: (taskId: string, file: File) => void
  onDownloadAttachment?: (attachment: TaskAttachment) => void
  onDeleteAttachment?: (attachmentId: number) => void
}

const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent']
const ISSUE_TYPES: IssueType[] = ['task', 'story', 'bug', 'epic']

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function TaskDrawer({
  task,
  allTasks = [],
  columns,
  members,
  labels,
  sprints = [],
  milestones = [],
  dependencies = [],
  timeEntries = [],
  totalMinutes = 0,
  currentUserId,
  onClose,
  onUpdate,
  onMove,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onAddDependency,
  onDeleteDependency,
  onStartTimer,
  onStopTimer,
  onLogTime,
  onDeleteTimeEntry,
  attachments = [],
  uploadingAttachment = false,
  onUploadAttachment,
  onDownloadAttachment,
  onDeleteAttachment,
}: TaskDrawerProps) {
  const [newSubtask, setNewSubtask] = useState('')
  const [newComment, setNewComment] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editingBody, setEditingBody] = useState('')
  const [depTarget, setDepTarget] = useState('')
  const [depType, setDepType] = useState<'blocks' | 'relates_to'>('blocks')
  const [manualMinutes, setManualMinutes] = useState('')
  const [timeNote, setTimeNote] = useState('')
  const [quickStatus, setQuickStatus] = useState<string | null>(null)
  const [pinned, setPinned] = useState(false)
  const [watching, setWatching] = useState(false)
  const [approval, setApproval] = useState<string>('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  if (!task) return null

  const flashQuick = (msg: string) => {
    setQuickStatus(msg)
    setTimeout(() => setQuickStatus(null), 2500)
  }

  const handleTogglePin = async () => {
    try {
      const res = await apiRequest<{ is_pinned: boolean }>(`/tasks/${task.id}/pin`, { method: 'POST' })
      setPinned(res.is_pinned)
      flashQuick(res.is_pinned ? 'Task di-pin' : 'Pin dilepas')
    } catch (err) {
      flashQuick(err instanceof Error ? err.message : 'Gagal pin task')
    }
  }

  const handleToggleWatch = async () => {
    try {
      const res = await apiRequest<{ watching: boolean }>(`/tasks/${task.id}/watch`, { method: 'POST' })
      setWatching(res.watching)
      flashQuick(res.watching ? 'Mengikuti task' : 'Berhenti mengikuti')
    } catch (err) {
      flashQuick(err instanceof Error ? err.message : 'Gagal watch task')
    }
  }

  const handleApprovalChange = async (status: string) => {
    if (!status) return
    try {
      const res = await apiRequest<{ approval_status: string }>(`/tasks/${task.id}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setApproval(res.approval_status)
      flashQuick(`Approval: ${res.approval_status}`)
    } catch (err) {
      flashQuick(err instanceof Error ? err.message : 'Gagal update approval')
    }
  }

  const handleReact = async (commentId: string, emoji: string) => {
    try {
      await apiRequest(`/comments/${commentId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      })
      flashQuick(`Reaksi ${emoji} tersimpan`)
    } catch (err) {
      flashQuick(err instanceof Error ? err.message : 'Gagal reaksi')
    }
  }

  const toggleAssignee = (memberId: string) => {
    const exists = task.assigneeIds.includes(memberId)
    const next = exists
      ? task.assigneeIds.filter((id) => id !== memberId)
      : [...task.assigneeIds, memberId]
    onUpdate({ ...task, assigneeIds: next })
  }

  const toggleLabel = (labelId: string) => {
    const exists = task.labelIds.includes(labelId)
    const next = exists
      ? task.labelIds.filter((id) => id !== labelId)
      : [...task.labelIds, labelId]
    onUpdate({ ...task, labelIds: next })
  }

  const addSubtask = () => {
    const trimmed = newSubtask.trim()
    if (!trimmed) return
    onAddSubtask(task.id, trimmed)
    setNewSubtask('')
  }

  const submitComment = () => {
    const trimmed = newComment.trim()
    if (!trimmed) return
    onAddComment(task.id, trimmed, replyTo)
    setNewComment('')
    setReplyTo(null)
  }

  const doneCount = task.subtasks.filter((s) => s.isCompleted).length
  const runningTimer = timeEntries.find((e) => !e.ended_at)
  const mentionQuery = newComment.match(/@(\w*)$/)?.[1]?.toLowerCase() ?? null
  const mentionMatches = mentionQuery !== null
    ? members.filter((m) => m.name.toLowerCase().includes(mentionQuery)).slice(0, 4)
    : []

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="space-y-2.5 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#4F6DF5]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#8EA4FF]">
                {task.taskKey}
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                {task.issueType ?? 'task'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleTogglePin}
                className={`rounded-lg p-1.5 transition ${pinned ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'}`}
                title="Pin / Unpin task"
              >
                <Pin className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleWatch}
                className={`rounded-lg p-1.5 transition ${watching ? 'bg-[#4F6DF5]/20 text-[#8EA4FF]' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'}`}
                title="Watch / Unwatch task"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                title="Arsipkan task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
                title="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-slate-400">Status Approval</span>
            <select
              value={approval}
              onChange={(e) => handleApprovalChange(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 focus:border-[#4F6DF5] focus:outline-none"
              title="Status Approval"
            >
              <option value="">Belum ditentukan</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="changes_requested">Changes Requested</option>
            </select>
          </div>
        </div>

        {quickStatus && (
          <div className="border-b border-slate-800 bg-indigo-500/10 px-5 py-1.5 text-[11px] font-medium text-indigo-300">
            {quickStatus}
          </div>
        )}

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <div className="space-y-3">
            <input
              value={task.title}
              onChange={(e) => onUpdate({ ...task, title: e.target.value })}
              className="w-full bg-transparent text-lg font-semibold text-slate-100 focus:outline-none"
            />
            <textarea
              value={task.description}
              onChange={(e) => onUpdate({ ...task, description: e.target.value })}
              rows={3}
              placeholder="Tambahkan deskripsi tugas..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-200 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-xs text-slate-400">Status</span>
              <select
                value={task.columnId}
                onChange={(e) => onMove(task.id, e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:outline-none"
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-slate-400">Tipe Issue</span>
              <select
                value={task.issueType ?? 'task'}
                onChange={(e) => onUpdate({ ...task, issueType: e.target.value as IssueType })}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs capitalize text-slate-100 focus:outline-none"
              >
                {ISSUE_TYPES.map((it) => (
                  <option key={it} value={it}>{it}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-slate-400">Priority</span>
              <select
                value={task.priority}
                onChange={(e) => onUpdate({ ...task, priority: e.target.value as TaskPriority })}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs capitalize text-slate-100 focus:outline-none"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-slate-400">Mulai</span>
              <input
                type="date"
                value={task.startDate}
                onChange={(e) => onUpdate({ ...task, startDate: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-slate-400">Deadline</span>
              <input
                type="date"
                value={task.dueDate}
                onChange={(e) => onUpdate({ ...task, dueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-slate-400">Story Points</span>
              <input
                type="number"
                min={0}
                max={100}
                value={task.storyPoints ?? ''}
                onChange={(e) => onUpdate({ ...task, storyPoints: e.target.value === '' ? null : Number(e.target.value) })}
                placeholder="0"
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </label>

            {sprints.length > 0 && (
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs text-slate-400">Sprint</span>
                <select
                  value={task.sprintId ?? ''}
                  onChange={(e) => onUpdate({ ...task, sprintId: e.target.value || null })}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:outline-none"
                >
                  <option value="">Backlog</option>
                  {sprints.map((s) => (
                    <option key={s.id} value={String(s.id)}>{s.name} ({s.status})</option>
                  ))}
                </select>
              </label>
            )}

            {milestones.length > 0 && (
              <label className="space-y-1">
                <span className="text-xs text-slate-400">Milestone</span>
                <select
                  value={task.milestoneId ?? ''}
                  onChange={(e) => onUpdate({ ...task, milestoneId: e.target.value || null })}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 focus:outline-none"
                >
                  <option value="">Tidak ada</option>
                  {milestones.map((m) => (
                    <option key={m.id} value={String(m.id)}>{m.title}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-400">Assignee</span>
            <div className="flex flex-wrap gap-2">
              {members.map((member) => {
                const selected = task.assigneeIds.includes(member.id)
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggleAssignee(member.id)}
                    className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs transition ${
                      selected
                        ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-semibold text-white ${member.color}`}>
                      {member.initials}
                    </span>
                    {member.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-400">Label</span>
            <div className="flex flex-wrap gap-2">
              {labels.map((label) => {
                const selected = task.labelIds.includes(label.id)
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => toggleLabel(label.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                      selected
                        ? 'border-slate-500 bg-slate-800 text-slate-100'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} />
                    {label.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <CheckSquare className="h-3.5 w-3.5" /> Subtasks ({doneCount}/{task.subtasks.length})
            </span>
            <div className="space-y-1.5">
              {task.subtasks.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2">
                  <button type="button" onClick={() => onToggleSubtask(task.id, sub.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm">
                    {sub.isCompleted ? <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" /> : <Square className="h-4 w-4 shrink-0 text-slate-500" />}
                    <span className={sub.isCompleted ? 'truncate text-slate-500 line-through' : 'truncate text-slate-200'}>{sub.title}</span>
                  </button>
                  <button type="button" onClick={() => onDeleteSubtask(task.id, sub.id)} className="text-slate-500 hover:text-rose-400">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addSubtask()}
                placeholder="Tambah item checklist..."
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button type="button" onClick={addSubtask} className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700">
                <Plus className="h-3.5 w-3.5" /> Tambah
              </button>
            </div>
          </div>

          {onAddDependency && (
            <div className="space-y-2.5 border-t border-slate-800 pt-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Link2 className="h-3.5 w-3.5" /> Dependencies ({dependencies.length})
              </span>
              <div className="space-y-1.5">
                {dependencies.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-xs">
                    <span className="truncate text-slate-200">
                      <span className="mr-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">{d.type}</span>
                      <span className="font-mono text-indigo-300">{d.target_key}</span> {d.target_title}
                    </span>
                    {onDeleteDependency && (
                      <button type="button" onClick={() => onDeleteDependency(d.id)} className="text-slate-500 hover:text-rose-400">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <select value={depType} onChange={(e) => setDepType(e.target.value as 'blocks' | 'relates_to')} className="rounded-xl border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-100">
                  <option value="blocks">Blocks</option>
                  <option value="relates_to">Relates to</option>
                </select>
                <select value={depTarget} onChange={(e) => setDepTarget(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-100">
                  <option value="">Pilih task...</option>
                  {allTasks.filter((x) => x.id !== task.id).map((x) => (
                    <option key={x.id} value={x.id}>{x.taskKey} — {x.title}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!depTarget) return
                    onAddDependency(task.id, Number(depTarget), depType)
                    setDepTarget('')
                  }}
                  className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                >
                  Link
                </button>
              </div>
            </div>
          )}

          {(onStartTimer || onLogTime) && (
            <div className="space-y-2.5 border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                  <Clock className="h-3.5 w-3.5" /> Time Tracking ({totalMinutes} mnt)
                </span>
                {runningTimer && onStopTimer ? (
                  <button type="button" onClick={() => onStopTimer(runningTimer.id)} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500">
                    <Square className="h-3 w-3" /> Stop Timer
                  </button>
                ) : onStartTimer ? (
                  <button type="button" onClick={() => onStartTimer(task.id)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500">
                    <Play className="h-3 w-3" /> Mulai Timer
                  </button>
                ) : null}
              </div>
              {onLogTime && (
                <div className="flex gap-2">
                  <input type="number" min={1} value={manualMinutes} onChange={(e) => setManualMinutes(e.target.value)} placeholder="Menit" className="w-20 rounded-xl border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:outline-none" />
                  <input value={timeNote} onChange={(e) => setTimeNote(e.target.value)} placeholder="Catatan kerja..." className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none" />
                  <button
                    type="button"
                    onClick={() => {
                      const mins = Number(manualMinutes)
                      if (!mins || mins <= 0) return
                      onLogTime(task.id, mins, timeNote.trim())
                      setManualMinutes('')
                      setTimeNote('')
                    }}
                    className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    Catat
                  </button>
                </div>
              )}
              <div className="space-y-1">
                {timeEntries.map((e) => (
                  <div key={e.id} className="flex items-center justify-between rounded-lg bg-slate-900/50 px-2.5 py-1.5 text-[11px] text-slate-300">
                    <span>{e.user_name}: {e.ended_at ? `${e.duration_minutes} mnt` : 'Sedang berjalan...'} {e.note ? `• ${e.note}` : ''}</span>
                    {onDeleteTimeEntry && (
                      <button type="button" onClick={() => onDeleteTimeEntry(e.id)} className="text-slate-500 hover:text-rose-400">
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Paperclip className="h-3.5 w-3.5" /> Lampiran File ({attachments.length})
              </span>
              {onUploadAttachment && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) onUploadAttachment(task.id, file)
                      e.target.value = ''
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingAttachment}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-indigo-500/50 disabled:opacity-60"
                  >
                    {uploadingAttachment ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    {uploadingAttachment ? 'Mengunggah...' : 'Upload File'}
                  </button>
                </>
              )}
            </div>

            <div className="space-y-1.5">
              {attachments.map((att) => (
                <div key={att.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-slate-200">{att.file_name}</p>
                    <p className="text-[11px] text-slate-500">{formatBytes(att.file_size)} • Diunggah oleh {att.uploaded_by}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {onDownloadAttachment && (
                      <button type="button" onClick={() => onDownloadAttachment(att)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300">
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onDeleteAttachment && (
                      <button type="button" onClick={() => onDeleteAttachment(att.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {attachments.length === 0 && <p className="text-xs text-slate-500">Belum ada lampiran. Maksimal 10 MB per file.</p>}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-800 pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <MessageSquare className="h-3.5 w-3.5" /> Diskusi &amp; Komentar ({task.comments.length})
            </span>

            <div className="space-y-2.5">
              {task.comments.map((comment) => {
                const author = members.find((m) => m.id === comment.authorId) ?? members.find((m) => m.id === currentUserId)
                const isMine = comment.authorId === currentUserId
                return (
                  <div key={comment.id} className={`rounded-xl border border-slate-800/80 bg-slate-900/60 p-3 ${comment.parentId ? 'ml-5 border-indigo-500/20' : ''}`}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{author?.name ?? 'Member'}</span>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span>{comment.createdAt}</span>
                        <button type="button" onClick={() => setReplyTo(comment.id)} className="text-indigo-400 hover:underline">Balas</button>
                        {isMine && onEditComment && (
                          <button type="button" onClick={() => { setEditingCommentId(comment.id); setEditingBody(comment.body) }} className="hover:text-slate-200">Edit</button>
                        )}
                        {isMine && onDeleteComment && (
                          <button type="button" onClick={() => onDeleteComment(comment.id)} className="hover:text-rose-400">Hapus</button>
                        )}
                      </div>
                    </div>
                    {editingCommentId === comment.id ? (
                      <div className="flex gap-2">
                        <input value={editingBody} onChange={(e) => setEditingBody(e.target.value)} className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100" />
                        <button
                          type="button"
                          onClick={() => {
                            if (onEditComment && editingBody.trim()) onEditComment(comment.id, editingBody.trim())
                            setEditingCommentId(null)
                          }}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs text-white"
                        >
                          Simpan
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm leading-relaxed text-slate-300">{comment.body}</p>
                        <div className="flex items-center gap-1">
                          {['👍', '❤️', '🎉'].map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleReact(comment.id, emoji)}
                              className="rounded-md border border-slate-700/80 bg-slate-950/60 px-1.5 py-0.5 text-[11px] hover:border-indigo-500/60"
                              title={`Reaksi ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
              {task.comments.length === 0 && (
                <p className="text-xs text-slate-500">Belum ada komentar. Ketik @nama untuk mention anggota.</p>
              )}
            </div>

            {replyTo && (
              <div className="flex items-center justify-between rounded-lg bg-indigo-500/10 px-2.5 py-1 text-[11px] text-indigo-300">
                <span>Membalas komentar...</span>
                <button type="button" onClick={() => setReplyTo(null)}><X className="h-3 w-3" /></button>
              </div>
            )}

            <div className="relative space-y-1">
              {mentionMatches.length > 0 && (
                <div className="flex flex-wrap gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1.5">
                  {mentionMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setNewComment((prev) => prev.replace(/@\w*$/, `@${m.name.split(' ')[0]} `))}
                      className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-indigo-200 hover:bg-indigo-600/30"
                    >
                      @{m.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitComment()}
                  placeholder="Tulis komentar... (ketik @ untuk mention)"
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
                />
                <button type="button" onClick={submitComment} className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500">
                  <Send className="h-3.5 w-3.5" /> Kirim
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}