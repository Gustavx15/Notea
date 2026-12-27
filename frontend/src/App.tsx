import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bell,
  CalendarRange,
  ChevronDown,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { AnalyticsPanel, type WorkspaceAnalytics } from './components/AnalyticsPanel'
import { AuthView, type AuthUser } from './components/AuthView'
import { CreateModal } from './components/CreateModal'
import { KanbanBoard } from './components/KanbanBoard'
import { TaskDrawer, type TaskAttachment } from './components/TaskDrawer'
import { TeamPanel, type PendingInvitation } from './components/TeamPanel'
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
import { getEcho } from './lib/echo'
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
const AVATAR_PALETTE = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-sky-500',
]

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

function formatRelative(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return 'Baru saja'
  if (diffMin < 60) return `${diffMin} menit lalu`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} jam lalu`
  return formatDate(iso)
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

interface ApiMember {
  id: number
  name: string
  email: string
  role: WorkspaceRole
}

interface ApiLabel {
  id: number
  name: string
  color: string
}

interface ApiActivity {
  id: number
  actor_id: number
  actor_name: string
  action: string
  task_key?: string | null
  created_at: string
}

interface ApiNotification {
  id: number
  title: string
  body?: string | null
  read_at?: string | null
  created_at: string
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
  const [createModalType, setCreateModalType] = useState<'workspace' | 'project' | null>(null)

  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS)
  const [activities, setActivities] = useState<Activity[]>(INITIAL_ACTIVITIES)
  const [notifications, setNotifications] =
    useState<AppNotification[]>(INITIAL_NOTIFICATIONS)
  const [analytics, setAnalytics] = useState<WorkspaceAnalytics | null>(null)
  const [invitations, setInvitations] = useState<PendingInvitation[]>([])
  const [attachments, setAttachments] = useState<TaskAttachment[]>([])
  const [uploadingAttachment, setUploadingAttachment] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

  const loadWorkspaceMetaFromApi = useCallback(async (workspaceId: string) => {
    const [membersRes, labelsRes, activitiesRes, notifRes, invRes, analyticsRes] = await Promise.all([
      apiRequest<{ data: ApiMember[] }>(`/workspaces/${workspaceId}/members`),
      apiRequest<{ data: ApiLabel[] }>(`/workspaces/${workspaceId}/labels`),
      apiRequest<{ data: ApiActivity[] }>(`/workspaces/${workspaceId}/activities`),
      apiRequest<{ data: ApiNotification[] }>('/notifications'),
      apiRequest<{ data: PendingInvitation[] }>(`/workspaces/${workspaceId}/invitations`),
      apiRequest<{ data: WorkspaceAnalytics }>(`/workspaces/${workspaceId}/analytics`),
    ])

    setMembers(
      membersRes.data.map((m) => ({
        id: String(m.id),
        name: m.name,
        email: m.email,
        initials: getInitials(m.name),
        role: m.role,
        color: AVATAR_PALETTE[m.id % AVATAR_PALETTE.length],
        title: m.role === 'owner' ? 'Workspace Owner' : m.role === 'project_manager' ? 'Project Manager' : 'Member',
      })),
    )

    setLabels(
      labelsRes.data.map((l) => ({
        id: String(l.id),
        name: l.name,
        color: l.color,
      })),
    )

    setActivities(
      activitiesRes.data.map((a) => ({
        id: String(a.id),
        actorId: String(a.actor_id),
        action: a.action,
        taskKey: a.task_key ?? undefined,
        createdAt: formatRelative(a.created_at),
      })),
    )

    setNotifications(
      notifRes.data.map((n) => ({
        id: String(n.id),
        title: n.title,
        body: n.body ?? '',
        createdAt: formatRelative(n.created_at),
        read: Boolean(n.read_at),
      })),
    )

    setInvitations(invRes.data)
    setAnalytics(analyticsRes.data)
  }, [])

  const loadBoardFromApi = useCallback(async (projectId: string, projectKey: string) => {
    const res = await apiRequest<ApiBoardResponse>(`/projects/${projectId}/board`)
    const nextColumns: Column[] = res.board.columns.map((c) => ({
      id: String(c.id),
      name: c.name,
      color: c.color,
      position: c.position,
    }))

    const nextTasks: Task[] = []
    res.board.columns.forEach((col) => {
      col.tasks.forEach((t) => {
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
            createdAt: formatRelative(c.created_at),
          })),
          startDate: t.start_date ? t.start_date.slice(0, 10) : '2026-12-27',
          dueDate: t.due_date ? t.due_date.slice(0, 10) : '2027-01-03',
          position: t.position,
        })
      })
    })

    setColumns(nextColumns)
    setTasks(nextTasks)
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

    await loadWorkspaceMetaFromApi(firstWs.id)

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

    setProjects(mappedProj)
    if (mappedProj.length > 0) {
      setActiveProjectId(mappedProj[0].id)
      await loadBoardFromApi(mappedProj[0].id, mappedProj[0].key)
    } else {
      setTasks([])
    }
  }, [loadBoardFromApi, loadWorkspaceMetaFromApi])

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
    null

  useEffect(() => {
    if (authMode !== 'api' || !activeProject) return
    const echo = getEcho()
    if (!echo) return

    const channelName = `project.${activeProject.id}`
    const channel = echo.channel(channelName)
    channel.listen('.board.updated', () => {
      loadBoardFromApi(activeProject.id, activeProject.key).catch(() => {})
      loadWorkspaceMetaFromApi(activeWorkspaceId).catch(() => {})
    })

    return () => {
      echo.leave(channelName)
    }
  }, [authMode, activeProject, activeWorkspaceId, loadBoardFromApi, loadWorkspaceMetaFromApi])

  useEffect(() => {
    if (authMode !== 'api' || !selectedTaskId) {
      setAttachments([])
      return
    }
    let cancelled = false
    apiRequest<{ data: TaskAttachment[] }>(`/tasks/${selectedTaskId}/attachments`)
      .then((res) => {
        if (!cancelled) setAttachments(res.data)
      })
      .catch(() => {
        if (!cancelled) setAttachments([])
      })
    return () => {
      cancelled = true
    }
  }, [authMode, selectedTaskId])

  const currentUserId = authMode === 'api' && authUser ? String(authUser.id) : CURRENT_USER_ID
  const currentUserName = authMode === 'api' && authUser ? authUser.name : 'Raka Pratama'
  const currentUserInitials = getInitials(currentUserName)
  const myRole = members.find((m) => m.id === currentUserId)?.role ?? 'member'
  const isOwner = authMode === 'demo' || myRole === 'owner'
  const canManageTeam = isOwner || myRole === 'project_manager'

  const projectTasks = useMemo(() => {
    if (!activeProject) return []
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
  }, [tasks, activeProject, searchQuery, priorityFilter])

  const selectedTask = selectedTaskId
    ? tasks.find((t) => t.id === selectedTaskId) ?? null
    : null

  const unreadCount = notifications.filter((n) => !n.read).length
  const totalInProject = activeProject
    ? tasks.filter((t) => t.projectId === activeProject.id).length
    : 0
  const doneColumnId = columns.find((c) => c.name.toLowerCase() === 'done')?.id ?? 'col-done'
  const doneInProject = activeProject
    ? tasks.filter((t) => t.projectId === activeProject.id && t.columnId === doneColumnId).length
    : 0
  const completionPct =
    totalInProject > 0 ? Math.round((doneInProject / totalInProject) * 100) : 0

  const effectiveAnalytics = useMemo<WorkspaceAnalytics>(() => {
    if (authMode === 'api' && analytics) return analytics
    const wsProjectIds = new Set(workspaceProjects.map((p) => p.id))
    const wsTasks = tasks.filter((t) => wsProjectIds.has(t.projectId))
    const doneTasks = wsTasks.filter((t) => t.columnId === doneColumnId).length
    const todayIso = new Date().toISOString().slice(0, 10)
    const overdueTasks = wsTasks.filter(
      (t) => t.columnId !== doneColumnId && Boolean(t.dueDate) && t.dueDate < todayIso,
    ).length

    return {
      total_projects: workspaceProjects.length,
      total_tasks: wsTasks.length,
      completed_tasks: doneTasks,
      overdue_tasks: overdueTasks,
      completion_rate: wsTasks.length > 0 ? Math.round((doneTasks / wsTasks.length) * 100) : 0,
      by_priority: {
        urgent: wsTasks.filter((t) => t.priority === 'urgent').length,
        high: wsTasks.filter((t) => t.priority === 'high').length,
        medium: wsTasks.filter((t) => t.priority === 'medium').length,
        low: wsTasks.filter((t) => t.priority === 'low').length,
      },
      by_status: columns.map((col) => ({
        name: col.name,
        color: col.color,
        count: wsTasks.filter((t) => t.columnId === col.id).length,
      })),
      workload: members.map((m, idx) => {
        const assigned = wsTasks.filter((t) => t.assigneeIds.includes(m.id))
        return {
          user_id: Number(m.id) || idx + 1,
          name: m.name,
          total: assigned.length,
          done: assigned.filter((t) => t.columnId === doneColumnId).length,
        }
      }),
    }
  }, [authMode, analytics, workspaceProjects, tasks, doneColumnId, columns, members])

  const handleWorkspaceChange = async (workspaceId: string) => {
    setActiveWorkspaceId(workspaceId)
    if (authMode === 'api') {
      await loadWorkspaceMetaFromApi(workspaceId)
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
      } else {
        setActiveProjectId('')
        setTasks([])
      }
      return
    }
    const firstProj = projects.find((p) => p.workspaceId === workspaceId)
    if (firstProj) setActiveProjectId(firstProj.id)
  }

  const handleCreateWorkspace = async (payload: { name: string; description: string }) => {
    if (authMode === 'api') {
      const res = await apiRequest<{ data: ApiWorkspace }>('/workspaces', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const created: Workspace = {
        id: String(res.data.id),
        name: res.data.name,
        slug: res.data.slug,
        plan: 'Live API',
        memberCount: res.data.members_count ?? 1,
      }
      setWorkspaces((prev) => [...prev, created])
      await handleWorkspaceChange(created.id)
      return
    }

    const created: Workspace = {
      id: `ws-${Date.now()}`,
      name: payload.name,
      slug: payload.name.toLowerCase().replace(/\s+/g, '-'),
      plan: 'Demo',
      memberCount: 1,
    }
    setWorkspaces((prev) => [...prev, created])
    setActiveWorkspaceId(created.id)
  }

  const handleCreateProject = async (payload: {
    name: string
    key: string
    description: string
    color: string
  }) => {
    if (authMode === 'api') {
      const res = await apiRequest<{ data: ApiProject }>(
        `/workspaces/${activeWorkspaceId}/projects`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      )
      const created: Project = {
        id: String(res.data.id),
        workspaceId: String(res.data.workspace_id),
        name: res.data.name,
        key: res.data.key,
        description: res.data.description ?? '',
        status: res.data.status,
        color: res.data.color,
      }
      setProjects((prev) => [created, ...prev])
      setActiveProjectId(created.id)
      setActiveNav('board')
      await loadBoardFromApi(created.id, created.key)
      return
    }

    const created: Project = {
      id: `p-${Date.now()}`,
      workspaceId: activeWorkspaceId,
      name: payload.name,
      key: payload.key,
      description: payload.description,
      status: 'active',
      color: payload.color,
    }
    setProjects((prev) => [created, ...prev])
    setActiveProjectId(created.id)
    setActiveNav('board')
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
      }).catch(() => {})
    }
  }

  const handleQuickAddTask = async (columnId: string, title: string) => {
    if (!activeProject) return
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
      labelIds: labels[0] ? [labels[0].id] : [],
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
          assignee_ids: updated.assigneeIds.map(Number).filter(Number.isFinite),
          label_ids: updated.labelIds.map(Number).filter(Number.isFinite),
        }),
      }).catch(() => {})
    }
  }

  const handleAddSubtask = async (taskId: string, title: string) => {
    if (authMode === 'api') {
      try {
        const res = await apiRequest<{ data: { id: number; title: string; is_completed: boolean } }>(
          `/tasks/${taskId}/subtasks`,
          {
            method: 'POST',
            body: JSON.stringify({ title }),
          },
        )
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  subtasks: [
                    ...t.subtasks,
                    { id: String(res.data.id), title: res.data.title, isCompleted: res.data.is_completed },
                  ],
                }
              : t,
          ),
        )
      } catch {
        // abaikan jika error
      }
      return
    }

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [...t.subtasks, { id: `s-${Date.now()}`, title, isCompleted: false }],
            }
          : t,
      ),
    )
  }

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((s) =>
                s.id === subtaskId ? { ...s, isCompleted: !s.isCompleted } : s,
              ),
            }
          : t,
      ),
    )
    if (authMode === 'api') {
      apiRequest(`/subtasks/${subtaskId}/toggle`, { method: 'PATCH' }).catch(() => {})
    }
  }

  const handleDeleteSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) }
          : t,
      ),
    )
    if (authMode === 'api') {
      apiRequest(`/subtasks/${subtaskId}`, { method: 'DELETE' }).catch(() => {})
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
    if (authMode === 'api') {
      apiRequest('/notifications/read-all', { method: 'POST' }).catch(() => {})
    }
  }

  const handleInviteMember = async (email: string, role: WorkspaceRole): Promise<string> => {
    if (authMode === 'api') {
      const res = await apiRequest<{ message: string }>(
        `/workspaces/${activeWorkspaceId}/invitations`,
        {
          method: 'POST',
          body: JSON.stringify({ email, role }),
        },
      )
      await loadWorkspaceMetaFromApi(activeWorkspaceId)
      return res.message
    }

    setInvitations((prev) => [
      {
        id: Date.now(),
        email,
        role,
        invited_by: currentUserName,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ])
    return `Undangan demo dibuat untuk ${email}.`
  }

  const handleCancelInvitation = async (invitationId: number) => {
    if (authMode === 'api') {
      await apiRequest(`/workspaces/${activeWorkspaceId}/invitations/${invitationId}`, {
        method: 'DELETE',
      })
      await loadWorkspaceMetaFromApi(activeWorkspaceId)
      return
    }
    setInvitations((prev) => prev.filter((i) => i.id !== invitationId))
  }

  const handleChangeMemberRole = async (memberId: string, role: WorkspaceRole) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role } : m)),
    )
    if (authMode === 'api') {
      await apiRequest(`/workspaces/${activeWorkspaceId}/members/${memberId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      await loadWorkspaceMetaFromApi(activeWorkspaceId)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== memberId))
    if (authMode === 'api') {
      await apiRequest(`/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: 'DELETE',
      })
      await loadWorkspaceMetaFromApi(activeWorkspaceId)
    }
  }

  const handleUploadAttachment = async (taskId: string, file: File) => {
    if (authMode !== 'api') {
      setAttachments((prev) => [
        {
          id: Date.now(),
          file_name: file.name,
          mime_type: file.type || 'application/octet-stream',
          file_size: file.size,
          uploaded_by: currentUserName,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ])
      return
    }

    setUploadingAttachment(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const token = getStoredToken()
      const res = await fetch(`/api/tasks/${taskId}/attachments`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      })
      if (!res.ok) return
      const payload = (await res.json()) as { data: TaskAttachment }
      setAttachments((prev) => [payload.data, ...prev])
      loadWorkspaceMetaFromApi(activeWorkspaceId).catch(() => {})
    } finally {
      setUploadingAttachment(false)
    }
  }

  const handleDownloadAttachment = async (attachment: TaskAttachment) => {
    if (authMode !== 'api') return
    const token = getStoredToken()
    const res = await fetch(`/api/attachments/${attachment.id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) return
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = attachment.file_name
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleDeleteAttachment = async (attachmentId: number) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attachmentId))
    if (authMode === 'api') {
      await apiRequest(`/attachments/${attachmentId}`, { method: 'DELETE' }).catch(() => {})
    }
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
          <div className="mb-1 flex items-center justify-between px-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Workspace
            </span>
            <button
              type="button"
              onClick={() => setCreateModalType('workspace')}
              title="Buat Workspace Baru"
              className="rounded p-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-300"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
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
            <div className="mb-1 flex items-center justify-between px-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Projects
              </span>
              <button
                type="button"
                onClick={() => setCreateModalType('project')}
                title="Buat Project Baru"
                className="rounded p-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1">
              {workspaceProjects.map((project) => {
                const isActive = activeProject?.id === project.id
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
              {workspaceProjects.length === 0 && (
                <button
                  type="button"
                  onClick={() => setCreateModalType('project')}
                  className="w-full rounded-xl border border-dashed border-slate-800 px-3 py-2 text-left text-xs text-slate-500 hover:border-indigo-500/40 hover:text-indigo-300"
                >
                  + Buat project pertama
                </button>
              )}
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
                {activeProject ? activeProject.name : activeWorkspace.name}
              </h1>
              <p className="truncate text-xs text-slate-400">
                {activeWorkspace.name}
                {activeProject ? ` • ${activeProject.key}` : ' • Belum ada project'}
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

            {activeProject && (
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
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {activeNav === 'board' && !activeProject && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-20 text-center">
              <FolderKanban className="mb-3 h-10 w-10 text-slate-600" />
              <h2 className="text-base font-semibold text-white">
                Workspace ini belum memiliki project
              </h2>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Buat project pertama untuk otomatis mendapatkan Default Board dengan 5 kolom Kanban.
              </p>
              <button
                type="button"
                onClick={() => setCreateModalType('project')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Buat Project Baru
              </button>
            </div>
          )}

          {activeNav === 'board' && activeProject && (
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
              <AnalyticsPanel analytics={effectiveAnalytics} />

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <h2 className="text-sm font-semibold text-white">
                  Aktivitas Terbaru
                </h2>
                <div className="mt-4 space-y-3">
                  {activities.slice(0, 8).map((act) => {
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
                  {activities.length === 0 && (
                    <p className="text-xs text-slate-500">Belum ada aktivitas.</p>
                  )}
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
                Timeline &amp; Jadwal Task ({activeProject?.name ?? activeWorkspace.name})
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
            <TeamPanel
              workspaceName={activeWorkspace.name}
              members={members}
              invitations={invitations}
              currentUserId={currentUserId}
              canManage={canManageTeam}
              isOwner={isOwner}
              onInvite={handleInviteMember}
              onCancelInvitation={handleCancelInvitation}
              onChangeRole={handleChangeMemberRole}
              onRemoveMember={handleRemoveMember}
            />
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
                {notifications.length === 0 && (
                  <p className="text-xs text-slate-500">Belum ada notifikasi.</p>
                )}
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
        onMove={handleMoveTask}
        onDelete={handleDeleteTask}
        onAddSubtask={handleAddSubtask}
        onToggleSubtask={handleToggleSubtask}
        onDeleteSubtask={handleDeleteSubtask}
        onAddComment={handleAddComment}
        attachments={attachments}
        uploadingAttachment={uploadingAttachment}
        onUploadAttachment={handleUploadAttachment}
        onDownloadAttachment={handleDownloadAttachment}
        onDeleteAttachment={handleDeleteAttachment}
      />

      <CreateModal
        type={createModalType}
        onClose={() => setCreateModalType(null)}
        onCreateWorkspace={handleCreateWorkspace}
        onCreateProject={handleCreateProject}
      />
    </div>
  )
}
