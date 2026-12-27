import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Task } from '../types'

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

export function CalendarPanel({
  tasks,
  onSelectTask,
}: {
  tasks: Task[]
  onSelectTask: (task: Task) => void
}) {
  const [cursor, setCursor] = useState(() => new Date())
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const monthLabel = cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold capitalize text-white">Kalender — {monthLabel}</h2>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2">
        {DAYS.map((d) => (
          <div key={d} className="text-center text-[11px] font-semibold uppercase text-slate-500">
            {d}
          </div>
        ))}
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} className="min-h-[84px] rounded-xl bg-slate-900/20" />
          const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const dayTasks = tasks.filter((t) => t.dueDate === iso)
          return (
            <div key={iso} className="min-h-[84px] space-y-1 rounded-xl border border-slate-800/80 bg-slate-900/60 p-2">
              <span className="text-[11px] font-semibold text-slate-400">{day}</span>
              {dayTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="block w-full truncate rounded bg-indigo-500/20 px-1.5 py-0.5 text-left text-[10px] font-medium text-indigo-200 hover:bg-indigo-500/35"
                >
                  {t.taskKey} {t.title}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}