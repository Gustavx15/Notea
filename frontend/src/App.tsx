import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bell,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  Clock,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { AuthView, type AuthUser } from './components/AuthView'
import { KanbanBoard } from './components/KanbanBoard'
import { TaskDrawer } from './components/TaskDrawer'
import {
  COLUMNS,
  INITIAL_ACTIVITIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_TASKS,
  LABELS,
  MEMBERS,
  PROJECTS,
  WORKSPACES,
} from './data/seedData'
import { apiRequest, getStoredToken, setStoredToken } from './lib/api'
import type {
  Activity,
  AppNotification,
  Column,
  Label,
  Member,
  NavSection,
  Project,
  Task,
  Workspace,
  WorkspaceRole,
} from './types'

const CURRENT_USER_ID = 'u-1'

const ROLE_BADGE: Record<WorkspaceRole, { label: string; className: string }> = {
  owner: { label: 'Owner', className: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  project_manager: {
    label: 'Project Manager',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  member: { label: 'Member', className: 'bg-slate-800 text-slate-300 border-slate-700' },
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'board', label: 'Kanban Board', icon: FolderKanban },
  { id: 'my_tasks', label: 'My Tasks', icon: ListTodo },
  { id: 'timeline', label: 'Timeline', icon: CalendarRange },
  { id: 'team', label: 'Team & Roles', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
]

function formatDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

interface ApiWorkspace {
  id: number
  name: string
  slug: string
  members_count?: number
}

interface ApiProject {
  id: number
  workspace_id: number
  name: string
  key: string
  description?: string | null
  status: 'active' | 'completed' | 'archived'
  color: string
}

interface ApiTask {
  id: number
  task_number: number
  project_id: number
  column_id: number
  title: string
  description?: string | null
  priority: Task['priority']
  start_date?: string | null
  due_date?: string | null
  position: number
  assignees?: { id: number; name: string; email: string }[]
  labels?: { id: number; name: string; color: string }[]
  subtasks?: { id: number; title: string; is_completed: boolean }[]
  comments?: { id: number; user_id: number; body: string; created_at: string; author?: { id: number; name: string } }[]
}

interface ApiBoardResponse {
  project: ApiProject
  board: {
    id: number
    columns: {
      id: number
      name: string
      color: string
      position: number
      tasks: ApiTask[]
    }[]
  }
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authMode, setAuthMode] = useState<'checking' | 'login' | 'api' | 'demo'>('checking')

  const [workspaces, setWorkspaces] = useState<Workspace[]>(WORKSPACES)
  const [projects, setProjects] = useState<Project[]>(PROJECTS)
  const [columns, setColumns] = useState<Column[]>(COLUMNS)
  const [members, setMembers] = useState<Member[]>(MEMBERS)
  const [labels, setLabels] = useState<Label[]>(LABELS)

  const [activeWorkspaceId, setActiveWorkspaceId] = useState(WORKSPACES[0].id)
  const [activeProjectId, setActiveProjectId] = useState(PROJECTS[0].id)
  const [activeNav, setActiveNav] = useState<NavSection>('board')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS)
  const [activities, setActivities] = useState<Activity[]>(INITIAL_ACTIVITIES)
  const [notifications, setNotifications] =
    useState<AppNotification[]>(INITIAL_NOTIFICATIONS)
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

  const loadBoardFromApi = useCallback(async (projectId: string, projectKey: string) => {
    const res = await apiRequest<ApiBoardResponse>(`/projects/${projectId}/board`)
    const nextColumns: Column[] = res.board.columns.map((c) => ({
      id: String(c.id),
      name: c.name,
      color: c.color,
      position: c.position,
    }))

    const memberMap = new Map<string, Member>()
    const labelMap = new Map<string, Label>()
    const nextTasks: Task[] = []

    const palette = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500']

    res.board.columns.forEach((col) => {
      col.tasks.forEach((t) => {
        ;(t.assignees ?? []).forEach((u) => {
          const id = String(u.id)
          if (!memberMap.has(id)) {
            memberMap.set(id, {
              id,
              name: u.name,
              email: u.email,
              initials: getInitials(u.name),
              role: u.id === 1 ? 'owner' : 'member',
              color: palette[u.id % palette.length],
              title: 'Team Member',
            })
          }
        })

        ;(t.labels ?? []).forEach((l) => {
          const id = String(l.id)
          if (!labelMap.has(id)) {
            labelMap.set(id, { id, name: l.name, color: l.color })
          }
        })

        nextTasks.push({
          id: String(t.id),
          taskKey: `${projectKey}-${t.task_number}`,
          projectId: String(t.project_id),
          columnId: String(t.column_id),
          title: t.title,
          description: t.description ?? '',
          priority: t.priority,
          assigneeIds: (t.assignees ?? []).map((u) => String(u.id)),
          labelIds: (t.labels ?? []).map((l) => String(l.id)),
          subtasks: (t.subtasks ?? []).map((s) => ({
            id: String(s.id),
            title: s.title,
            isCompleted: s.is_completed,
          })),
          comments: (t.comments ?? []).map((c) => ({
            id: String(c.id),
            authorId: String(c.user_id),
            body: c.body,
            createdAt: formatDate(c.created_at),
          })),
          startDate: t.start_date ? t.start_date.slice(0, 10) : '2026-12-27',
          dueDate: t.due_date ? t.due_date.slice(0, 10) : '2027-01-03',
          position: t.position,
        })
      })
    })

    setColumns(nextColumns)
    setTasks(nextTasks)
    if (memberMap.size > 0) setMembers(Array.from(memberMap.values()))
    if (labelMap.size > 0) setLabels(Array.from(labelMap.values()))
  }, [])

  const bootstrapApiSession = useCallback(async () => {
    const wsRes = await apiRequest<{ data: ApiWorkspace[] }>('/workspaces')
    const mappedWs: Workspace[] = wsRes.data.map((w) => ({
      id: String(w.id),
      name: w.name,
      slug: w.slug,
      plan: 'Live API',
      memberCount: w.members_count ?? 1,
    }))

    if (mappedWs.length === 0) return

    setWorkspaces(mappedWs)
    const firstWs = mappedWs[0]
    setActiveWorkspaceId(firstWs.id)

    const projRes = await apiRequest<{ data: ApiProject[] }>(`/workspaces/${firstWs.id}/projects`)
    const mappedProj: Project[] = projRes.data.map((p) => ({
      id: String(p.id),
      workspaceId: String(p.workspace_id),
      name: p.name,
      key: p.key,
      description: p.description ?? '',
      status: p.status,
      color: p.color,
    }))

    if (mappedProj.length > 0) {
      setProjects(mappedProj)
      setActiveProjectId(mappedProj[0].id)
      await loadBoardFromApi(mappedProj[0].id, mappedProj[0].key)
    }
  }, [loadBoardFromApi])

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setAuthMode('login')
      return
    }

    apiRequest<{ user: AuthUser }>('/auth/me')
      .then(async (res) => {
        setAuthUser(res.user)
        await bootstrapApiSession()
        setAuthMode('api')
      })
      .catch(() => {
        setStoredToken(null)
        setAuthMode('login')
      })
  }, [bootstrapApiSession])

  const workspaceProjects = useMemo(
    () => projects.filter((p) => p.workspaceId === activeWorkspaceId),
    [projects, activeWorkspaceId],
  )

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0]

  const activeProject =
    workspaceProjects.find((p) => p.id === activeProjectId) ??
    workspaceProjects[0] ??
    projects[0]

  const currentUserId = authMode === 'api' && authUser ? String(authUser.id) : CURRENT_USER_ID
  const currentUserName = authMode === 'api' && authUser ? authUser.name : 'Raka Pratama'
  const currentUserInitials = getInitials(currentUserName)

  const projectTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tasks.filter((t) => {
      if (t.projectId !== activeProject.id) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (!q) return true
      return (
        t.title.toLowerCase().includes(q) ||
        t.taskKey.toLowerCase().includes(q)
      )
    })
  }, [tasks, activeProject.id, searchQuery, priorityFilter])

  const selectedTask = selectedTaskId
    ? tasks.find((t) => t.id === selectedTaskId) ?? null
    : null

  const unreadCount = notifications.filter((n) => !n.read).length
  const totalInProject = tasks.filter((t) => t.projectId === activeProject.id).length
  const doneColumnId = columns.find((c) => c.name.toLowerCase() === 'done')?.id ?? 'col-done'
  const progressColumnId =
    columns.find((c) => c.name.toLowerCase() === 'in progress')?.id ?? 'col-progress'
  const doneInProject = tasks.filter(
    (t) => t.projectId === activeProject.id && t.columnId === doneColumnId,
  ).length
  const inProgressInProject = tasks.filter(
    (t) => t.projectId === activeProject.id && t.columnId === progressColumnId,
  ).length
  const completionPct =
    totalInProject > 0 ? Math.round((doneInProject / totalInProject) * 100) : 0

  const handleWorkspaceChange = async (workspaceId: string) => {
    setActiveWorkspaceId(workspaceId)
    if (authMode === 'api') {
      const projRes = await apiRequest<{ data: ApiProject[] }>(`/workspaces/${workspaceId}/projects`)
      const mapped: Project[] = projRes.data.map((p) => ({
        id: String(p.id),
        workspaceId: String(p.workspace_id),
        name: p.name,
        key: p.key,
        description: p.description ?? '',
        status: p.status,
        color: p.color,
      }))
      setProjects(mapped)
      if (mapped[0]) {
        setActiveProjectId(mapped[0].id)
        await loadBoardFromApi(mapped[0].id, mapped[0].key)
      }
      return
    }
    const firstProj = projects.find((p) => p.workspaceId === workspaceId)
    if (firstProj) setActiveProjectId(firstProj.id)
  }

  const pushActivity = (action: string, taskKey?: string) => {
    setActivities((prev) => [
      {
        id: `a-${Date.now()}`,
        actorId: currentUserId,
        action,
        taskKey,
        createdAt: 'Baru saja',
      },
      ...prev.slice(0, 14),
    ])
  }

  const handleMoveTask = (taskId: string, targetColumnId: string) => {
    const targetCol = columns.find((c) => c.id === targetColumnId)
    let changed = false

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t
        if (t.columnId !== targetColumnId) {
          changed = true
          if (targetCol) pushActivity(`memindahkan ke ${targetCol.name}`, t.taskKey)
        }
        return { ...t, columnId: targetColumnId }
      }),
    )

    if (authMode === 'api' && changed) {
      apiRequest(`/tasks/${taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({ column_id: Number(targetColumnId), position: 0 }),
      }).catch(() => {
        // Biarkan optimistic state jika offline sementara
      })
    }
  }

  const handleQuickAddTask = async (columnId: string, title: string) => {
    if (authMode === 'api') {
      try {
        await apiRequest(`/projects/${activeProject.id}/tasks`, {
          method: 'POST',
          body: JSON.stringify({ column_id: Number(columnId), title, priority: 'medium' }),
        })
        await loadBoardFromApi(activeProject.id, activeProject.key)
        pushActivity('membuat task baru')
      } catch {
        // abaikan jika error sementara
      }
      return
    }

    const nextNum = 100 + tasks.length + 1
    const taskKey = `${activeProject.key}-${nextNum}`
    const newTask: Task = {
      id: `t-${Date.now()}`,
      taskKey,
      projectId: activeProject.id,
      columnId,
      title,
      description: '',
      priority: 'medium',
      assigneeIds: [currentUserId],
      labelIds: ['lbl-fe'],
      subtasks: [],
      comments: [],
      startDate: '2026-12-27',
      dueDate: '2027-01-03',
      position: tasks.filter((t) => t.columnId === columnId).length,
    }
    setTasks((prev) => [...prev, newTask])
    pushActivity('membuat task baru', taskKey)
  }

  const handleUpdateTask = (updated: Task) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
    if (authMode === 'api') {
      apiRequest(`/tasks/${updated.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: updated.title,
          description: updated.description,
          priority: updated.priority,
          due_date: updated.dueDate,
        }),
      }).catch(() => {})
    }
  }

  const handleDeleteTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId)
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
    if (selectedTaskId === taskId) setSelectedTaskId(null)
    if (target) pushActivity('menghapus', target.taskKey)

    if (authMode === 'api') {
      apiRequest(`/tasks/${taskId}`, { method: 'DELETE' }).catch(() => {})
    }
  }

  const handleAddComment = (taskId: string, body: string) => {
    const target = tasks.find((t) => t.id === taskId)
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              comments: [
                ...t.comments,
                {
                  id: `c-${Date.now()}`,
                  authorId: currentUserId,
                  body,
                  createdAt: 'Baru saja',
                },
              ],
            }
          : t,
      ),
    )
    if (target) pushActivity('berkomentar pada', target.taskKey)

    if (authMode === 'api') {
      apiRequest(`/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }).catch(() => {})
    }
  }

  const handleLogout = async () => {
    if (authMode === 'api') {
      try {
        await apiRequest('/auth/logout', { method: 'POST' })
      } catch {
        // tetap bersihkan token lokal
      }
    }
    setStoredToken(null)
    setAuthUser(null)
    setAuthMode('login')
  }

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  const myTasks = useMemo(
    () => tasks.filter((t) => t.assigneeIds.includes(currentUserId)),
    [tasks, currentUserId],
  )

  if (authMode === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Menghubungkan ke Zanz API...
      </div>
    )
  }

  if (authMode === 'login') {
    return (
      <AuthView
        onSuccess={async (user) => {
          setAuthUser(user)
          await bootstrapApiSession()
          setAuthMode('api')
        }}
        onUseDemo={() => {
          setWorkspaces(WORKSPACES)
          setProjects(PROJECTS)
          setColumns(COLUMNS)
          setMembers(MEMBERS)
          setLabels(LABELS)
          setTasks(INITIAL_TASKS)
          setActiveWorkspaceId(WORKSPACES[0].id)
          setActiveProjectId(PROJECTS[0].id)
          setAuthMode('demo')
        }}
      />
    )
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800/80 bg-slate-950 transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white shadow-lg shadow-indigo-600/25">
              Z
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">Zanz</p>
              <p className="text-[10px] text-slate-400">
                {authMode === 'api' ? 'MySQL + Sanctum Live' : 'Preview Mode'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <label className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </label>
          <div className="relative">
            <select
              value={activeWorkspace.id}
              onChange={(e) => handleWorkspaceChange(e.target.value)}
              className="w-full appearance-none rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 pr-8 text-sm font-medium text-slate-100 focus:border-indigo-500/60 focus:outline-none"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name} ({ws.plan})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Menu
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeNav === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id)
                  setMobileMenuOpen(false)
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600/15 text-indigo-300 ring-1 ring-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
            )
          })}

          <div className="pt-5">
            <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Projects
            </p>
            <div className="space-y-1">
              {workspaceProjects.map((project) => {
                const isActive = project.id === activeProject.id
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={async () => {
                      setActiveProjectId(project.id)
                      setActiveNav('board')
                      setMobileMenuOpen(false)
                      if (authMode === 'api') {
                        await loadBoardFromApi(project.id, project.key)
                      }
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                      isActive
                        ? 'bg-slate-900 font-medium text-white'
                        : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="truncate">{project.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </nav>

        <div className="border-t border-slate-800/80 p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/70 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-xs font-semibold text-white">
                {currentUserInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-100">
                  {currentUserName}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {authMode === 'api' ? 'Terhubung API' : 'Demo Lokal'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-white">
                {activeProject.name}
              </h1>
              <p className="truncate text-xs text-slate-400">
                {activeWorkspace.name} • {activeProject.key}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari task atau kode..."
                className="w-48 rounded-xl border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none md:w-60"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveNav('board')
                const todoCol =
                  columns.find((c) => c.name.toLowerCase() === 'to do') ?? columns[0]
                if (todoCol) {
                  handleQuickAddTask(todoCol.id, 'Task baru di ' + activeProject.key)
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Task Baru</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {activeNav === 'board' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto">
                  {(['all', 'urgent', 'high', 'medium', 'low'] as const).map(
                    (lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setPriorityFilter(lvl)}
                        className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition ${
                          priorityFilter === lvl
                            ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lvl === 'all' ? 'Semua Priority' : lvl}
                      </button>
                    ),
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span>
                    <strong className="text-slate-200">{doneInProject}</strong>/
                    {totalInProject} selesai ({completionPct}%)
                  </span>
                </div>
              </div>

              <KanbanBoard
                columns={columns}
                tasks={projectTasks}
                members={members}
                labels={labels}
                onMoveTask={handleMoveTask}
                onSelectTask={(task) => setSelectedTaskId(task.id)}
                onQuickAddTask={handleQuickAddTask}
              />
            </div>
          )}

          {activeNav === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: 'Total Task Project',
                    value: String(totalInProject),
                    hint: activeProject.key,
                    icon: FolderKanban,
                    color: 'text-indigo-400',
                  },
                  {
                    label: 'Sedang Dikerjakan',
                    value: String(inProgressInProject),
                    hint: 'Kolom In Progress',
                    icon: Clock,
                    color: 'text-amber-400',
                  },
                  {
                    label: 'Selesai',
                    value: String(doneInProject),
                    hint: `${completionPct}% progress`,
                    icon: CheckCircle2,
                    color: 'text-emerald-400',
                  },
                  {
                    label: 'Anggota Tim',
                    value: String(members.length),
                    hint: activeWorkspace.name,
                    icon: Users,
                    color: 'text-sky-400',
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
                      <p className="mt-2 text-2xl font-semibold text-white">
                        {stat.value}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">{stat.hint}</p>
                    </div>
                  )
                })}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-2">
                  <h2 className="text-sm font-semibold text-white">
                    Distribusi Task per Kolom
                  </h2>
                  <div className="mt-4 space-y-3">
                    {columns.map((col) => {
                      const count = tasks.filter(
                        (t) =>
                          t.projectId === activeProject.id && t.columnId === col.id,
                      ).length
                      const pct =
                        totalInProject > 0
                          ? Math.round((count / totalInProject) * 100)
                          : 0
                      return (
                        <div key={col.id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-300">{col.name}</span>
                            <span className="text-slate-400">
                              {count} task ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: col.color,
                              }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                  <h2 className="text-sm font-semibold text-white">
                    Aktivitas Terbaru
                  </h2>
                  <div className="mt-4 space-y-3">
                    {activities.slice(0, 6).map((act) => {
                      const actor = members.find((m) => m.id === act.actorId)
                      return (
                        <div key={act.id} className="flex gap-2.5 text-xs">
                          <span
                            className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white ${
                              actor?.color ?? 'bg-slate-700'
                            }`}
                          >
                            {actor?.initials ?? '??'}
                          </span>
                          <div className="min-w-0">
                            <p className="leading-snug text-slate-300">
                              <span className="font-medium text-white">
                                {actor?.name ?? currentUserName}
                              </span>{' '}
                              {act.action}{' '}
                              {act.taskKey && (
                                <span className="font-mono text-indigo-300">
                                  {act.taskKey}
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {act.createdAt}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeNav === 'my_tasks' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-white">
                Tugas Saya ({myTasks.length})
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60">
                <div className="divide-y divide-slate-800/80">
                  {myTasks.map((t) => {
                    const col = columns.find((c) => c.id === t.columnId)
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTaskId(t.id)}
                        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-100">
                            <span className="mr-2 font-mono text-xs text-slate-400">
                              {t.taskKey}
                            </span>
                            {t.title}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-xs">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">
                            {col?.name}
                          </span>
                          <span className="hidden text-slate-400 sm:inline">
                            {formatDate(t.dueDate)}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {activeNav === 'timeline' && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-white">
                Timeline &amp; Jadwal Task ({activeProject.name})
              </h2>
              <div className="space-y-2.5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
                {projectTasks.map((t) => {
                  const col = columns.find((c) => c.id === t.columnId)
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      className="flex cursor-pointer flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 transition hover:border-indigo-500/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-100">
                          <span className="mr-2 font-mono text-xs text-indigo-300">
                            {t.taskKey}
                          </span>
                          {t.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(t.startDate)} → {formatDate(t.dueDate)}
                        </p>
                      </div>
                      <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-xs text-slate-300 ring-1 ring-slate-800">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: col?.color ?? '#64748b' }}
                        />
                        {col?.name}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {activeNav === 'team' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Anggota &amp; Role ({activeWorkspace.name})
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-xs text-slate-400 ring-1 ring-slate-800">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  RBAC aktif
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {members.map((member) => {
                  const badge = ROLE_BADGE[member.role]
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${member.color}`}
                        >
                          {member.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {member.name}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {member.title} • {member.email}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {activeNav === 'notifications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Notification Center
                </h2>
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                >
                  Tandai semua dibaca
                </button>
              </div>
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-4 ${
                      n.read
                        ? 'border-slate-800/80 bg-slate-900/40'
                        : 'border-indigo-500/30 bg-indigo-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">{n.title}</p>
                      <span className="text-[11px] text-slate-500">{n.createdAt}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{n.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <TaskDrawer
        task={selectedTask}
        columns={columns}
        members={members}
        labels={labels}
        currentUserId={currentUserId}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={handleUpdateTask}
        onDelete={handleDeleteTask}
        onAddComment={handleAddComment}
      />
    </div>
  )
}
