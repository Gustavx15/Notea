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
  AlertCircle,
  Bookmark,
  Bug,
  Calendar,
  CheckSquare,
  Layers,
  MessageSquare,
  Plus,
} from 'lucide-react'
import type { Column, IssueType, Label, Member, Task, TaskPriority } from '../types'

interface KanbanBoardProps {
  columns: Column[]
  tasks: Task[]
  members: Member[]
  labels: Label[]
  onMoveTask: (taskId: string, targetColumnId: string) => void
  onSelectTask: (task: Task) => void
  onQuickAddTask: (columnId: string, title: string) => void
}

const PRIORITY_STYLES: Record<TaskPriority, { label: string; dot: string; badge: string }> = {
  low: {
    label: 'Low',
    dot: 'bg-[#94A3B8]',
    badge: 'bg-slate-500/10 text-slate-400',
  },
  medium: {
    label: 'Medium',
    dot: 'bg-[#60A5FA]',
    badge: 'bg-blue-500/10 text-blue-400',
  },
  high: {
    label: 'High',
    dot: 'bg-[#F59E0B]',
    badge: 'bg-amber-500/10 text-amber-400',
  },
  urgent: {
    label: 'Urgent',
    dot: 'bg-[#F43F5E]',
    badge: 'bg-rose-500/12 text-rose-400',
  },
}

const ISSUE_META: Record<IssueType, { icon: typeof CheckSquare; color: string }> = {
  epic: { icon: Layers, color: 'text-[#7C3AED]' },
  story: { icon: Bookmark, color: 'text-[#15803D]' },
  task: { icon: CheckSquare, color: 'text-[#0369A1]' },
  bug: { icon: Bug, color: 'text-[#BE123C]' },
}

const PASTEL_LANES = [
  { bg: 'bg-[#F3F4F6]', bar: '#94A3B8', badge: 'bg-white/90 text-[#475569]' },
  { bg: 'bg-[#EFF6FC]', bar: '#60A5FA', badge: 'bg-white/90 text-[#1D4ED8]' },
  { bg: 'bg-[#FDF3EC]', bar: '#F59E0B', badge: 'bg-white/90 text-[#B45309]' },
  { bg: 'bg-[#F4F1FA]', bar: '#A78BFA', badge: 'bg-white/90 text-[#6D28D9]' },
  { bg: 'bg-[#EEF7F1]', bar: '#34D399', badge: 'bg-white/90 text-[#047857]' },
]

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
  const issueType: IssueType = task.issueType ?? 'task'
  const IssueIcon = ISSUE_META[issueType].icon
  const doneSubtasks = task.subtasks.filter((s) => s.isCompleted).length
  const taskAssignees = members.filter((m) => task.assigneeIds.includes(m.id))
  const taskLabels = labels.filter((l) => task.labelIds.includes(l.id))

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <IssueIcon className={`h-3.5 w-3.5 ${ISSUE_META[issueType].color}`} />
          <span className="font-mono text-[11px] font-medium text-[#6B7280]">
            {task.taskKey}
          </span>
          {typeof task.storyPoints === 'number' && task.storyPoints > 0 && (
            <span className="rounded-md bg-[#F4F5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#4B5563]">
              {task.storyPoints} pt
            </span>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${priority.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${priority.dot}`} />
          {priority.label}
        </span>
      </div>

      <p className="text-[13.5px] font-medium leading-snug text-[#18181B]">
        {task.title}
      </p>

      {taskLabels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {taskLabels.map((lbl) => (
            <span
              key={lbl.id}
              className="inline-flex items-center gap-1 rounded-full border border-black/[0.06] bg-[#FAFAFB] px-2 py-0.5 text-[10px] font-medium text-[#52525B]"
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

      <div className="flex items-center justify-between gap-2 border-t border-[#F1F2F4] pt-2 text-[11px] text-[#6B7280]">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3 text-[#9CA3AF]" />
            {formatShortDate(task.dueDate)}
          </span>
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3 w-3 text-[#9CA3AF]" />
              {doneSubtasks}/{task.subtasks.length}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3 text-[#9CA3AF]" />
              {task.comments.length}
            </span>
          )}
        </div>

        <div className="flex -space-x-1.5">
          {taskAssignees.map((member) => (
            <span
              key={member.id}
              title={member.name}
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold text-white ring-2 ring-white ${member.color}`}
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
      className={`cursor-grab rounded-xl border border-black/[0.06] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#4F6DF5]/50 hover:shadow-[0_6px_18px_rgba(79,109,245,0.12)] active:cursor-grabbing ${
        isDragging ? 'opacity-40 ring-2 ring-[#4F6DF5]/50' : 'opacity-100'
      }`}
    >
      <TaskCardContent task={task} members={members} labels={labels} />
    </div>
  )
}

function KanbanColumn({
  column,
  laneIndex,
  tasks,
  members,
  labels,
  onSelectTask,
  onQuickAddTask,
}: {
  column: Column
  laneIndex: number
  tasks: Task[]
  members: Member[]
  labels: Label[]
  onSelectTask: (task: Task) => void
  onQuickAddTask: (columnId: string, title: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  const [isAdding, setIsAdding] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const lane = PASTEL_LANES[laneIndex % PASTEL_LANES.length]
  const wipLimit = column.wipLimit ?? null
  const isOverWip = wipLimit !== null && wipLimit > 0 && tasks.length > wipLimit
  const totalPoints = tasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0)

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
      className={`flex w-[292px] shrink-0 snap-center flex-col overflow-hidden rounded-2xl border transition sm:snap-align-none ${
        isOver
          ? 'border-[#18181B]/30 bg-white ring-2 ring-[#18181B]/5'
          : `border-black/[0.05] ${lane.bg}`
      }`}
    >
      <div className="h-[3px] w-full" style={{ backgroundColor: lane.bar }} />

      <div className="flex flex-1 flex-col p-3">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[13px] font-semibold text-[#18181B]">
                {column.name}
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isOverWip
                    ? 'bg-[#FFE4E6] text-[#BE123C]'
                    : lane.badge
                }`}
              >
                {tasks.length}
                {wipLimit ? `/${wipLimit}` : ''}
                {isOverWip && <AlertCircle className="h-3 w-3" />}
              </span>
            </div>
            {totalPoints > 0 && (
              <p className="mt-0.5 text-[10.5px] text-[#6B7280]">
                {totalPoints} story pts
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="rounded-lg p-1 text-[#6B7280] transition hover:bg-white/80 hover:text-[#18181B]"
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
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-black/10 bg-white/40 px-3 py-8 text-center text-xs text-[#6B7280]">
                Seret task ke sini
              </div>
            )}
          </div>
        </SortableContext>

        {isAdding ? (
          <div className="mt-2.5 space-y-2 rounded-xl border border-[#D5D8DE] bg-white p-2.5 shadow-sm">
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
              className="w-full bg-transparent text-sm text-[#18181B] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDraftTitle('')
                  setIsAdding(false)
                }}
                className="rounded-lg px-2.5 py-1 text-xs text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#18181B]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="rounded-lg bg-[#18181B] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                Tambah
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="mt-2.5 flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#52525B] transition hover:bg-white/75 hover:text-[#18181B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah task
          </button>
        )}
      </div>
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
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:snap-none">
        {columns.map((column, idx) => (
          <KanbanColumn
            key={column.id}
            column={column}
            laneIndex={idx}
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
          <div className="w-[272px] rotate-1 rounded-xl border border-black/10 bg-white p-3.5 shadow-[0_14px_30px_rgba(15,23,42,0.14)]">
            <TaskCardContent task={activeTask} members={members} labels={labels} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
