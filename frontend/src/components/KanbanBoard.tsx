import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Calendar,
  CheckSquare,
  MessageSquare,
  Plus,
} from 'lucide-react'
import type { Column, Label, Member, Task, TaskPriority } from '../types'

interface KanbanBoardProps {
  columns: Column[]
  tasks: Task[]
  members: Member[]
  labels: Label[]
  onMoveTask: (taskId: string, targetColumnId: string) => void
  onSelectTask: (task: Task) => void
  onQuickAddTask: (columnId: string, title: string) => void
}

const PRIORITY_STYLES: Record<TaskPriority, { label: string; className: string }> = {
  low: { label: 'Low', className: 'bg-slate-800 text-slate-300 border-slate-700' },
  medium: { label: 'Medium', className: 'bg-sky-500/10 text-sky-300 border-sky-500/20' },
  high: { label: 'High', className: 'bg-amber-500/10 text-amber-300 border-amber-500/20' },
  urgent: { label: 'Urgent', className: 'bg-rose-500/10 text-rose-300 border-rose-500/20' },
}

function formatShortDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

function TaskCardContent({
  task,
  members,
  labels,
}: {
  task: Task
  members: Member[]
  labels: Label[]
}) {
  const priority = PRIORITY_STYLES[task.priority]
  const doneSubtasks = task.subtasks.filter((s) => s.isCompleted).length
  const taskAssignees = members.filter((m) => task.assigneeIds.includes(m.id))
  const taskLabels = labels.filter((l) => task.labelIds.includes(l.id))

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-slate-400">
          {task.taskKey}
        </span>
        <span
          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${priority.className}`}
        >
          {priority.label}
        </span>
      </div>

      <p className="text-sm font-medium leading-snug text-slate-100">
        {task.title}
      </p>

      {taskLabels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {taskLabels.map((lbl) => (
            <span
              key={lbl.id}
              className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] text-slate-300"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: lbl.color }}
              />
              {lbl.name}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {formatShortDate(task.dueDate)}
          </span>
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3 w-3" />
              {doneSubtasks}/{task.subtasks.length}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {task.comments.length}
            </span>
          )}
        </div>

        <div className="flex -space-x-1.5">
          {taskAssignees.map((member) => (
            <span
              key={member.id}
              title={member.name}
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold text-white ring-2 ring-slate-900 ${member.color}`}
            >
              {member.initials}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function SortableTaskCard({
  task,
  members,
  labels,
  onSelect,
}: {
  task: Task
  members: Member[]
  labels: Label[]
  onSelect: (task: Task) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(task)}
      className={`cursor-grab rounded-xl border border-slate-800/90 bg-slate-900/95 p-3 shadow-sm transition hover:border-indigo-500/40 active:cursor-grabbing ${
        isDragging ? 'opacity-40' : 'opacity-100'
      }`}
    >
      <TaskCardContent task={task} members={members} labels={labels} />
    </div>
  )
}

function KanbanColumn({
  column,
  tasks,
  members,
  labels,
  onSelectTask,
  onQuickAddTask,
}: {
  column: Column
  tasks: Task[]
  members: Member[]
  labels: Label[]
  onSelectTask: (task: Task) => void
  onQuickAddTask: (columnId: string, title: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  const [isAdding, setIsAdding] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')

  const handleSubmit = () => {
    const trimmed = draftTitle.trim()
    if (!trimmed) return
    onQuickAddTask(column.id, trimmed)
    setDraftTitle('')
    setIsAdding(false)
  }

  return (
    <div
      ref={setNodeRef}
      className={`flex w-[280px] shrink-0 flex-col rounded-2xl border p-3 transition ${
        isOver
          ? 'border-indigo-500/60 bg-indigo-950/20'
          : 'border-slate-800/80 bg-slate-900/50'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: column.color }}
          />
          <h3 className="text-sm font-semibold text-slate-100">{column.name}</h3>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          title="Tambah task"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[120px] flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              members={members}
              labels={labels}
              onSelect={onSelectTask}
            />
          ))}

          {tasks.length === 0 && !isAdding && (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-800 px-3 py-8 text-center text-xs text-slate-500">
              Seret task ke sini
            </div>
          )}
        </div>
      </SortableContext>

      {isAdding ? (
        <div className="mt-2.5 space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-2.5">
          <input
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit()
              if (e.key === 'Escape') {
                setDraftTitle('')
                setIsAdding(false)
              }
            }}
            placeholder="Judul task baru..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDraftTitle('')
                setIsAdding(false)
              }}
              className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Tambah
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="mt-2.5 flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800/80 hover:text-slate-200"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah task
        </button>
      )}
    </div>
  )
}

export function KanbanBoard({
  columns,
  tasks,
  members,
  labels,
  onMoveTask,
  onSelectTask,
  onQuickAddTask,
}: KanbanBoardProps) {
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  )

  const activeTask = activeTaskId ? tasks.find((t) => t.id === activeTaskId) : null

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id))
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTaskId(null)
    if (!over) return

    const taskId = String(active.id)
    const overId = String(over.id)

    const targetColumn = columns.find((c) => c.id === overId)
    if (targetColumn) {
      onMoveTask(taskId, targetColumn.id)
      return
    }

    const overTask = tasks.find((t) => t.id === overId)
    if (overTask) {
      onMoveTask(taskId, overTask.columnId)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={tasks.filter((t) => t.columnId === column.id)}
            members={members}
            labels={labels}
            onSelectTask={onSelectTask}
            onQuickAddTask={onQuickAddTask}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="w-[260px] rotate-2 rounded-xl border border-indigo-500/60 bg-slate-900 p-3 shadow-2xl">
            <TaskCardContent task={activeTask} members={members} labels={labels} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
