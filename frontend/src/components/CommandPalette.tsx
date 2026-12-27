import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, FileText, Moon, Plus, Search, Sun } from 'lucide-react'
import type { NavSection, Project, Task } from '../types'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  tasks: Task[]
  projects: Project[]
  darkTheme: boolean
  onToggleTheme: () => void
  onNavigate: (nav: NavSection) => void
  onSelectProject: (project: Project) => void
  onSelectTask: (task: Task) => void
  onCreateTask: () => void
}

const VIEW_SHORTCUTS: { id: NavSection; label: string }[] = [
  { id: 'board', label: 'Kanban Board' },
  { id: 'table', label: 'Table / List View' },
  { id: 'backlog', label: 'Backlog & Sprint' },
  { id: 'timeline', label: 'Timeline & Gantt' },
  { id: 'calendar', label: 'Calendar View' },
  { id: 'docs', label: 'Docs & Wiki' },
  { id: 'files', label: 'File Hub' },
  { id: 'workload', label: 'Workload & Burndown' },
  { id: 'releases', label: 'Releases & Versions' },
  { id: 'webhooks', label: 'Webhooks & Intake' },
  { id: 'automations', label: 'Automations' },
  { id: 'team', label: 'Team & Roles' },
  { id: 'admin', label: 'Audit & Admin' },
  { id: 'enterprise', label: 'Enterprise Suite' },
  { id: 'settings', label: 'Profile Settings' },
]

export function CommandPalette({
  open,
  onClose,
  tasks,
  projects,
  darkTheme,
  onToggleTheme,
  onNavigate,
  onSelectProject,
  onSelectTask,
  onCreateTask,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const q = query.trim().toLowerCase()

  const filteredViews = useMemo(
    () => VIEW_SHORTCUTS.filter((v) => !q || v.label.toLowerCase().includes(q)),
    [q],
  )

  const filteredTasks = useMemo(
    () =>
      tasks
        .filter((t) => !q || t.title.toLowerCase().includes(q) || t.taskKey.toLowerCase().includes(q))
        .slice(0, 6),
    [tasks, q],
  )

  const filteredProjects = useMemo(
    () => projects.filter((p) => !q || p.name.toLowerCase().includes(q) || p.key.toLowerCase().includes(q)),
    [projects, q],
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6E8EC] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#E6E8EC] px-4 py-3">
          <Search className="h-4 w-4 text-[#9CA3AF]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
            }}
            placeholder="Ketik perintah, kode task (ZNZ-101), atau nama halaman..."
            className="w-full bg-transparent text-sm text-[#18181B] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          <kbd className="rounded-md border border-[#E6E8EC] bg-[#F4F5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#6B7280]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto p-3 text-xs">
          <div>
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8B919C]">
              Aksi Cepat
            </p>
            <button
              type="button"
              onClick={() => {
                onCreateTask()
                onClose()
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[#18181B] hover:bg-[#F4F5F7]"
            >
              <span className="flex items-center gap-2">
                <Plus className="h-3.5 w-3.5" /> Buat task baru
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleTheme()
                onClose()
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[#18181B] hover:bg-[#F4F5F7]"
            >
              <span className="flex items-center gap-2">
                {darkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                Ganti tema ke {darkTheme ? 'Bento Light' : 'Ultra-Crisp Graphite'}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
            </button>
          </div>

          {filteredTasks.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8B919C]">
                Task ({filteredTasks.length})
              </p>
              {filteredTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTask(t)
                    onClose()
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-[#F4F5F7]"
                >
                  <span className="truncate text-[#18181B]">
                    <span className="mr-2 font-mono text-[11px] text-[#6B7280]">{t.taskKey}</span>
                    {t.title}
                  </span>
                  <span className="shrink-0 rounded-full bg-[#F4F5F7] px-2 py-0.5 text-[10px] text-[#52525B]">
                    {t.priority}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredProjects.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8B919C]">
                Projects
              </p>
              {filteredProjects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(p)
                    onClose()
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[#18181B] hover:bg-[#F4F5F7]"
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                  <span>{p.name}</span>
                  <span className="font-mono text-[10px] text-[#9CA3AF]">{p.key}</span>
                </button>
              ))}
            </div>
          )}

          {filteredViews.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8B919C]">
                Pindah Halaman
              </p>
              <div className="grid grid-cols-2 gap-1">
                {filteredViews.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onNavigate(v.id)
                      onClose()
                    }}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[#18181B] hover:bg-[#F4F5F7]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    <span className="truncate">{v.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
