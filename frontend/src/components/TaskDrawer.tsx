import { useRef, useState } from 'react'
import {
  CheckSquare,
  Download,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { Column, Label, Member, Task, TaskPriority } from '../types'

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
  columns: Column[]
  members: Member[]
  labels: Label[]
  currentUserId: string
  onClose: () => void
  onUpdate: (updated: Task) => void
  onMove: (taskId: string, targetColumnId: string) => void
  onDelete: (taskId: string) => void
  onAddSubtask: (taskId: string, title: string) => void
  onToggleSubtask: (taskId: string, subtaskId: string) => void
  onDeleteSubtask: (taskId: string, subtaskId: string) => void
  onAddComment: (taskId: string, body: string) => void
  attachments?: TaskAttachment[]
  uploadingAttachment?: boolean
  onUploadAttachment?: (taskId: string, file: File) => void
  onDownloadAttachment?: (attachment: TaskAttachment) => void
  onDeleteAttachment?: (attachmentId: number) => void
}

const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent']

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function TaskDrawer({
  task,
  columns,
  members,
  labels,
  currentUserId,
  onClose,
  onUpdate,
  onMove,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onAddComment,
  attachments = [],
  uploadingAttachment = false,
  onUploadAttachment,
  onDownloadAttachment,
  onDeleteAttachment,
}: TaskDrawerProps) {
  const [newSubtask, setNewSubtask] = useState('')
  const [newComment, setNewComment] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  if (!task) return null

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
    onAddComment(task.id, trimmed)
    setNewComment('')
  }

  const doneCount = task.subtasks.filter((s) => s.isCompleted).length

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-300">
              {task.taskKey}
            </span>
            <span className="text-xs text-slate-400">Detail Task</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDelete(task.id)}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
              title="Hapus task"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Status</span>
              <select
                value={task.columnId}
                onChange={(e) => onMove(task.id, e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500/60 focus:outline-none"
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Priority</span>
              <select
                value={task.priority}
                onChange={(e) =>
                  onUpdate({ ...task, priority: e.target.value as TaskPriority })
                }
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm capitalize text-slate-100 focus:border-indigo-500/60 focus:outline-none"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Deadline</span>
              <input
                type="date"
                value={task.dueDate}
                onChange={(e) => onUpdate({ ...task, dueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500/60 focus:outline-none"
              />
            </label>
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
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-semibold text-white ${member.color}`}
                    >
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
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Subtasks ({doneCount}/{task.subtasks.length})
              </span>
            </div>
            <div className="space-y-1.5">
              {task.subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onToggleSubtask(task.id, sub.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm"
                  >
                    {sub.isCompleted ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                    <span
                      className={
                        sub.isCompleted
                          ? 'truncate text-slate-500 line-through'
                          : 'truncate text-slate-200'
                      }
                    >
                      {sub.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSubtask(task.id, sub.id)}
                    className="text-slate-500 hover:text-rose-400"
                  >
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
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={addSubtask}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-800 pt-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Paperclip className="h-3.5 w-3.5" />
                Lampiran File ({attachments.length})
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50 hover:text-indigo-200 disabled:opacity-60"
                  >
                    {uploadingAttachment ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {uploadingAttachment ? 'Mengunggah...' : 'Upload File'}
                  </button>
                </>
              )}
            </div>

            <div className="space-y-1.5">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-slate-200">
                      {att.file_name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatBytes(att.file_size)} • Diunggah oleh {att.uploaded_by}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {onDownloadAttachment && (
                      <button
                        type="button"
                        onClick={() => onDownloadAttachment(att)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-300"
                        title="Unduh file"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onDeleteAttachment && (
                      <button
                        type="button"
                        onClick={() => onDeleteAttachment(att.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                        title="Hapus lampiran"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {attachments.length === 0 && (
                <p className="text-xs text-slate-500">
                  Belum ada lampiran. Maksimal 10 MB per file.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-800 pt-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <MessageSquare className="h-3.5 w-3.5" />
              Diskusi &amp; Komentar ({task.comments.length})
            </span>

            <div className="space-y-2.5">
              {task.comments.map((comment) => {
                const author =
                  members.find((m) => m.id === comment.authorId) ??
                  members.find((m) => m.id === currentUserId)
                return (
                  <div
                    key={comment.id}
                    className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3"
                  >
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        {author?.name ?? 'Member'}
                      </span>
                      <span className="text-slate-500">{comment.createdAt}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-300">
                      {comment.body}
                    </p>
                  </div>
                )
              })}
              {task.comments.length === 0 && (
                <p className="text-xs text-slate-500">
                  Belum ada komentar. Mulai diskusi atau gunakan @nama anggota.
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <input
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitComment()}
                placeholder="Tulis komentar..."
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={submitComment}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Send className="h-3.5 w-3.5" />
                Kirim
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
