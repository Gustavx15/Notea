import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Archive,
  BarChart3,
  Bell,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  Download,
  FileText,
  FolderKanban,
  Layers,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  Rocket,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Table,
  Users,
  Webhook,
  X,
  Zap,
} from 'lucide-react'
import { AnalyticsPanel, type WorkspaceAnalytics } from './components/AnalyticsPanel'
import { AuthView, type AuthUser } from './components/AuthView'
import { BacklogSprintPanel } from './components/BacklogSprintPanel'
import { BoardSettingsModal } from './components/BoardSettingsModal'
import { CalendarPanel } from './components/CalendarPanel'
import { CommandPalette } from './components/CommandPalette'
import { CreateModal } from './components/CreateModal'
import { DocsWikiPanel } from './components/DocsWikiPanel'
import { EnterpriseHubPanel } from './components/EnterpriseHubPanel'
import { FileHubPanel } from './components/FileHubPanel'
import { KanbanBoard } from './components/KanbanBoard'
import { ListTableView } from './components/ListTableView'
import { NoteaLogo } from './components/NoteaLogo'
import { BoardSkeleton, PanelSkeleton } from './components/Skeletons'
import { ToastStack, type ToastItem } from './components/ToastStack'
import {
  AdminAuditPanel,
  ArchivePanel,
  AutomationsPanel,
  ProfileSettingsPanel,
} from './components/OpsPanels'
import {
  ReleasesPanel,
  WebhooksIntakePanel,
  WorkloadBurndownPanel,
} from './components/SuiteOpsPanel'
import { TaskDrawer, type TaskAttachment } from './components/TaskDrawer'
import { TeamPanel, type PendingInvitation } from './components/TeamPanel'
import { TimelineGanttPanel } from './components/TimelineGanttPanel'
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
  AuditLogEntry,
  AutomationRule,
  BoardSummary,
  Column,
  Dependency,
  DocItem,
  IntakeForm,
  Label,
  Member,
  Milestone,
  NavSection,
  Project,
  ProjectAttachment,
  ReleaseItem,
  Sprint,
  SuiteAnalytics,
  Task,
  TimeEntry,
  TrashedTask,
  WebhookEndpoint,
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

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard; group: 'Utama' | 'Planning' | 'Dokumen' | 'Sistem' }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Utama' },
  { id: 'board', label: 'Kanban Board', icon: FolderKanban, group: 'Utama' },
  { id: 'table', label: 'Table / List', icon: Table, group: 'Utama' },
  { id: 'my_tasks', label: 'My Tasks', icon: ListTodo, group: 'Utama' },
  { id: 'backlog', label: 'Backlog & Sprint', icon: Layers, group: 'Planning' },
  { id: 'timeline', label: 'Timeline / Gantt', icon: CalendarRange, group: 'Planning' },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, group: 'Planning' },
  { id: 'workload', label: 'Workload & Burndown', icon: BarChart3, group: 'Planning' },
  { id: 'releases', label: 'Releases', icon: Rocket, group: 'Planning' },
  { id: 'docs', label: 'Docs & Wiki', icon: FileText, group: 'Dokumen' },
  { id: 'files', label: 'File Hub', icon: Paperclip, group: 'Dokumen' },
  { id: 'archive', label: 'Archive / Trash', icon: Archive, group: 'Dokumen' },
  { id: 'team', label: 'Team & Roles', icon: Users, group: 'Sistem' },
  { id: 'notifications', label: 'Notifications', icon: Bell, group: 'Sistem' },
  { id: 'automations', label: 'Automations', icon: Zap, group: 'Sistem' },
  { id: 'webhooks', label: 'Webhooks & Intake', icon: Webhook, group: 'Sistem' },
  { id: 'enterprise', label: 'Enterprise Suite', icon: Sparkles, group: 'Sistem' },
  { id: 'admin', label: 'Audit Logs', icon: Shield, group: 'Sistem' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'Sistem' },
]

const NAV_GROUPS: ('Utama' | 'Planning' | 'Dokumen' | 'Sistem')[] = ['Utama', 'Planning', 'Dokumen', 'Sistem']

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
  milestone_id?: number | null
  sprint_id?: number | null
  title: string
  description?: string | null
  priority: Task['priority']
  issue_type?: Task['issueType']
  story_points?: number | null
  start_date?: string | null
  due_date?: string | null
  completed_at?: string | null
  position: number
  assignees?: { id: number; name: string; email: string }[]
  labels?: { id: number; name: string; color: string }[]
  subtasks?: { id: number; title: string; is_completed: boolean }[]
  comments?: { id: number; user_id: number; parent_id?: number | null; body: string; created_at: string }[]
}

interface ApiBoardResponse {
  project: ApiProject
  board: {
    id: number
    name?: string
    columns: {
      id: number
      name: string
      color: string
      position: number
      wip_limit?: number | null
      tasks: ApiTask[]
    }[]
  }
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authMode, setAuthMode] = useState<'checking' | 'login' | 'api' | 'demo'>('checking')

  const [workspaces, setWorkspaces] = useState<Workspace[]>(WORKSPACES)
  const [projects, setProjects] = useState<Project[]>(PROJECTS)
  const [boards, setBoards] = useState<BoardSummary[]>([])
  const [activeBoardId, setActiveBoardId] = useState<number | null>(null)
  const [columns, setColumns] = useState<Column[]>(COLUMNS)
  const [members, setMembers] = useState<Member[]>(MEMBERS)
  const [labels, setLabels] = useState<Label[]>(LABELS)

  const [activeWorkspaceId, setActiveWorkspaceId] = useState(WORKSPACES[0].id)
  const [activeProjectId, setActiveProjectId] = useState(PROJECTS[0].id)
  const [activeNav, setActiveNav] = useState<NavSection>('board')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('notea_sidebar_collapsed') === '1'
    } catch {
      return false
    }
  })
  const [createModalType, setCreateModalType] = useState<'workspace' | 'project' | null>(null)
  const [boardSettingsOpen, setBoardSettingsOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [darkTheme, setDarkTheme] = useState(() => {
    try {
      const saved = window.localStorage.getItem('notea_theme')
      if (saved === 'light') return false
      return true
    } catch {
      return true
    }
  })
  const [boardLoading, setBoardLoading] = useState(false)
  const [suiteLoading, setSuiteLoading] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [docs, setDocs] = useState<DocItem[]>([])
  const [releases, setReleases] = useState<ReleaseItem[]>([])
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([])
  const [intakeForms, setIntakeForms] = useState<IntakeForm[]>([])
  const [suiteAnalytics, setSuiteAnalytics] = useState<SuiteAnalytics | null>(null)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info', action?: { label: string; onAction: () => void }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, message, tone, actionLabel: action?.label, onAction: action?.onAction },
      ])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, action ? 6000 : 4200)
    },
    [],
  )

  useEffect(() => {
    try {
      window.localStorage.setItem('notea_sidebar_collapsed', sidebarCollapsed ? '1' : '0')
    } catch {
      // ignore storage quota errors
    }
  }, [sidebarCollapsed])

  useEffect(() => {
    try {
      window.localStorage.setItem('notea_theme', darkTheme ? 'dark' : 'light')
    } catch {
      // ignore storage quota errors
    }
  }, [darkTheme])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setSidebarCollapsed((prev) => !prev)
        return
      }
      const target = e.target as HTMLElement | null
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '/') {
        e.preventDefault()
        setCommandOpen(true)
        return
      }
      if (e.key === 'Escape') {
        setCommandOpen(false)
        setCreateModalType(null)
        setBoardSettingsOpen(false)
        setSelectedTaskId(null)
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const loadSuiteDataFromApi = useCallback(async (projectId: string, workspaceId: string) => {
    setSuiteLoading(true)
    try {
      const [dRes, rRes, sRes, iRes] = await Promise.all([
        apiRequest<{ data: DocItem[] }>(`/projects/${projectId}/docs`).catch(() => ({ data: [] })),
        apiRequest<{ data: ReleaseItem[] }>(`/projects/${projectId}/releases`).catch(() => ({ data: [] })),
        apiRequest<SuiteAnalytics>(`/projects/${projectId}/suite-analytics`).catch(() => null),
        apiRequest<{ data: IntakeForm[] }>(`/projects/${projectId}/intake-forms`).catch(() => ({ data: [] })),
      ])
      setDocs(dRes.data)
      setReleases(rRes.data)
      setSuiteAnalytics(sRes)
      setIntakeForms(iRes.data)
      const wRes = await apiRequest<{ data: WebhookEndpoint[] }>(`/workspaces/${workspaceId}/webhooks`).catch(() => ({ data: [] }))
      setWebhooks(wRes.data)
    } catch {
      // ignore non-critical suite preload errors
    } finally {
      setSuiteLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authMode === 'api' && activeProjectId && activeWorkspaceId) {
      loadSuiteDataFromApi(activeProjectId, activeWorkspaceId)
    }
  }, [authMode, activeProjectId, activeWorkspaceId, loadSuiteDataFromApi])

  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS)
  const [activities, setActivities] = useState<Activity[]>(INITIAL_ACTIVITIES)
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS)
  const [analytics, setAnalytics] = useState<WorkspaceAnalytics | null>(null)
  const [invitations, setInvitations] = useState<PendingInvitation[]>([])
  const [sprints, setSprints] = useState<Sprint[]>([])
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [projectFiles, setProjectFiles] = useState<ProjectAttachment[]>([])
  const [trashedTasks, setTrashedTasks] = useState<TrashedTask[]>([])
  const [automations, setAutomations] = useState<AutomationRule[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([])
  const [systemStats, setSystemStats] = useState<{ total_users: number; total_workspaces: number; total_projects: number; total_tasks: number } | null>(null)

  const [attachments, setAttachments] = useState<TaskAttachment[]>([])
  const [dependencies, setDependencies] = useState<Dependency[]>([])
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([])
  const [totalMinutes, setTotalMinutes] = useState(0)
  const [uploadingAttachment, setUploadingAttachment] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [issueTypeFilter, setIssueTypeFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [labelFilter, setLabelFilter] = useState('all')
  const [sprintFilter, setSprintFilter] = useState('all')
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

  const loadWorkspaceMetaFromApi = useCallback(async (workspaceId: string) => {
    const [membersRes, labelsRes, activitiesRes, notifRes, invRes, analyticsRes, autoRes] = await Promise.all([
      apiRequest<{ data: ApiMember[] }>(`/workspaces/${workspaceId}/members`),
      apiRequest<{ data: ApiLabel[] }>(`/workspaces/${workspaceId}/labels`),
      apiRequest<{ data: ApiActivity[] }>(`/workspaces/${workspaceId}/activities`),
      apiRequest<{ data: ApiNotification[] }>('/notifications'),
      apiRequest<{ data: PendingInvitation[] }>(`/workspaces/${workspaceId}/invitations`),
      apiRequest<{ data: WorkspaceAnalytics }>(`/workspaces/${workspaceId}/analytics`),
      apiRequest<{ data: AutomationRule[] }>(`/workspaces/${workspaceId}/automations`).catch(() => ({ data: [] })),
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
    setLabels(labelsRes.data.map((l) => ({ id: String(l.id), name: l.name, color: l.color })))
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
    setAutomations(autoRes.data)

    apiRequest<{ data: AuditLogEntry[]; system: typeof systemStats }>(`/workspaces/${workspaceId}/audit-logs`)
      .then((res) => {
        setAuditLogs(res.data)
        setSystemStats(res.system)
      })
      .catch(() => {})
  }, [])

  const loadBoardFromApi = useCallback(async (projectId: string, projectKey: string, boardId?: number | null) => {
    setBoardLoading(true)
    try {
      const query = boardId ? `?board_id=${boardId}` : ''
      const [res, boardsRes, sprintRes, mileRes, filesRes, trashRes] = await Promise.all([
        apiRequest<ApiBoardResponse>(`/projects/${projectId}/board${query}`),
        apiRequest<{ data: BoardSummary[] }>(`/projects/${projectId}/boards`).catch(() => ({ data: [] })),
        apiRequest<{ data: Sprint[] }>(`/projects/${projectId}/sprints`).catch(() => ({ data: [] })),
        apiRequest<{ data: Milestone[] }>(`/projects/${projectId}/milestones`).catch(() => ({ data: [] })),
        apiRequest<{ data: ProjectAttachment[] }>(`/projects/${projectId}/attachments`).catch(() => ({ data: [] })),
        apiRequest<{ data: TrashedTask[] }>(`/projects/${projectId}/trash`).catch(() => ({ data: [] })),
      ])

      setActiveBoardId(res.board.id)
      setBoards(boardsRes.data)
      setSprints(sprintRes.data)
      setMilestones(mileRes.data)
      setProjectFiles(filesRes.data)
      setTrashedTasks(trashRes.data)

      setColumns(
        res.board.columns.map((c) => ({
          id: String(c.id),
          name: c.name,
          color: c.color,
          position: c.position,
          wipLimit: c.wip_limit ?? null,
        })),
      )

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
            issueType: t.issue_type ?? 'task',
            storyPoints: t.story_points ?? null,
            sprintId: t.sprint_id ? String(t.sprint_id) : null,
            milestoneId: t.milestone_id ? String(t.milestone_id) : null,
            completedAt: t.completed_at ?? null,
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
              parentId: c.parent_id ? String(c.parent_id) : null,
              body: c.body,
              createdAt: formatRelative(c.created_at),
            })),
            startDate: t.start_date ? t.start_date.slice(0, 10) : '2026-12-27',
            dueDate: t.due_date ? t.due_date.slice(0, 10) : '2027-01-03',
            position: t.position,
          })
        })
      })
      setTasks(nextTasks)
    } finally {
      setBoardLoading(false)
    }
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
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0]
  const activeProject = workspaceProjects.find((p) => p.id === activeProjectId) ?? workspaceProjects[0] ?? null

  useEffect(() => {
    if (authMode !== 'api' || !activeProject) return
    const echo = getEcho()
    if (!echo) return
    const channelName = `project.${activeProject.id}`
    const channel = echo.channel(channelName)
    channel.listen('.board.updated', () => {
      loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId).catch(() => {})
      loadWorkspaceMetaFromApi(activeWorkspaceId).catch(() => {})
    })
    return () => {
      echo.leave(channelName)
    }
  }, [authMode, activeProject, activeBoardId, activeWorkspaceId, loadBoardFromApi, loadWorkspaceMetaFromApi])

  useEffect(() => {
    if (authMode !== 'api' || !selectedTaskId) {
      setAttachments([])
      setDependencies([])
      setTimeEntries([])
      setTotalMinutes(0)
      return
    }
    let cancelled = false
    Promise.all([
      apiRequest<{ data: TaskAttachment[] }>(`/tasks/${selectedTaskId}/attachments`).catch(() => ({ data: [] })),
      apiRequest<{ data: Dependency[] }>(`/tasks/${selectedTaskId}/dependencies`).catch(() => ({ data: [] })),
      apiRequest<{ data: TimeEntry[]; total_minutes: number }>(`/tasks/${selectedTaskId}/time-entries`).catch(() => ({ data: [], total_minutes: 0 })),
    ]).then(([attRes, depRes, timeRes]) => {
      if (cancelled) return
      setAttachments(attRes.data)
      setDependencies(depRes.data)
      setTimeEntries(timeRes.data)
      setTotalMinutes(timeRes.total_minutes ?? 0)
    })
    return () => {
      cancelled = true
    }
  }, [authMode, selectedTaskId])

  const currentUserId = authMode === 'api' && authUser ? String(authUser.id) : CURRENT_USER_ID
  const currentUserName = authMode === 'api' && authUser ? authUser.name : 'Raka Pratama'
  const currentUserInitials = getInitials(currentUserName)
  const myRole = members.find((m) => m.id === currentUserId)?.role ?? 'member'
  const isSuperAdmin = authMode === 'api' && Boolean(authUser?.is_super_admin)
  const isOwner = authMode === 'demo' || myRole === 'owner'
  const canManageTeam = isOwner || myRole === 'project_manager'
  const roleBadgeLabel = isSuperAdmin
    ? 'Super Admin'
    : myRole === 'owner'
      ? 'Owner'
      : myRole === 'project_manager'
        ? 'PM'
        : 'Member'
  const roleBadgeStyle = isSuperAdmin
    ? 'bg-[#F3F0FA] text-[#6D28D9]'
    : myRole === 'owner'
      ? 'bg-[#EDF6F0] text-[#047857]'
      : myRole === 'project_manager'
        ? 'bg-[#EDF4FB] text-[#1D4ED8]'
        : 'bg-[#F1F2F4] text-[#52525B]'

  const projectTasks = useMemo(() => {
    if (!activeProject) return []
    const q = searchQuery.trim().toLowerCase()
    return tasks.filter((t) => {
      if (t.projectId !== activeProject.id) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (issueTypeFilter !== 'all' && (t.issueType ?? 'task') !== issueTypeFilter) return false
      if (assigneeFilter !== 'all' && !t.assigneeIds.includes(assigneeFilter)) return false
      if (labelFilter !== 'all' && !t.labelIds.includes(labelFilter)) return false
      if (sprintFilter === 'backlog' && t.sprintId) return false
      if (sprintFilter !== 'all' && sprintFilter !== 'backlog' && t.sprintId !== sprintFilter) return false
      if (!q) return true
      return t.title.toLowerCase().includes(q) || t.taskKey.toLowerCase().includes(q)
    })
  }, [tasks, activeProject, searchQuery, priorityFilter, issueTypeFilter, assigneeFilter, labelFilter, sprintFilter])

  const selectedTask = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) ?? null : null
  const unreadCount = notifications.filter((n) => !n.read).length
  const totalInProject = activeProject ? tasks.filter((t) => t.projectId === activeProject.id).length : 0
  const doneColumnId = columns.find((c) => c.name.toLowerCase() === 'done')?.id ?? 'col-done'
  const doneInProject = activeProject ? tasks.filter((t) => t.projectId === activeProject.id && t.columnId === doneColumnId).length : 0
  const completionPct = totalInProject > 0 ? Math.round((doneInProject / totalInProject) * 100) : 0

  const effectiveAnalytics = useMemo<WorkspaceAnalytics>(() => {
    if (authMode === 'api' && analytics) return analytics
    const wsProjectIds = new Set(workspaceProjects.map((p) => p.id))
    const wsTasks = tasks.filter((t) => wsProjectIds.has(t.projectId))
    const doneTasks = wsTasks.filter((t) => t.columnId === doneColumnId).length
    const todayIso = new Date().toISOString().slice(0, 10)
    const overdueTasks = wsTasks.filter((t) => t.columnId !== doneColumnId && Boolean(t.dueDate) && t.dueDate < todayIso).length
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
      const res = await apiRequest<{ data: ApiWorkspace }>('/workspaces', { method: 'POST', body: JSON.stringify(payload) })
      const created: Workspace = { id: String(res.data.id), name: res.data.name, slug: res.data.slug, plan: 'Live API', memberCount: res.data.members_count ?? 1 }
      setWorkspaces((prev) => [...prev, created])
      await handleWorkspaceChange(created.id)
      return
    }
    const created: Workspace = { id: `ws-${Date.now()}`, name: payload.name, slug: payload.name.toLowerCase().replace(/\s+/g, '-'), plan: 'Demo', memberCount: 1 }
    setWorkspaces((prev) => [...prev, created])
    setActiveWorkspaceId(created.id)
  }

  const handleCreateProject = async (payload: { name: string; key: string; description: string; color: string }) => {
    if (authMode === 'api') {
      const res = await apiRequest<{ data: ApiProject }>(`/workspaces/${activeWorkspaceId}/projects`, { method: 'POST', body: JSON.stringify(payload) })
      const created: Project = { id: String(res.data.id), workspaceId: String(res.data.workspace_id), name: res.data.name, key: res.data.key, description: res.data.description ?? '', status: res.data.status, color: res.data.color }
      setProjects((prev) => [created, ...prev])
      setActiveProjectId(created.id)
      setActiveNav('board')
      await loadBoardFromApi(created.id, created.key)
      return
    }
    const created: Project = { id: `p-${Date.now()}`, workspaceId: activeWorkspaceId, name: payload.name, key: payload.key, description: payload.description, status: 'active', color: payload.color }
    setProjects((prev) => [created, ...prev])
    setActiveProjectId(created.id)
    setActiveNav('board')
  }

  const pushActivity = (action: string, taskKey?: string) => {
    setActivities((prev) => [{ id: `a-${Date.now()}`, actorId: currentUserId, action, taskKey, createdAt: 'Baru saja' }, ...prev.slice(0, 14)])
  }

  const handleMoveTask = (taskId: string, targetColumnId: string) => {
    const previousTask = tasks.find((t) => t.id === taskId)
    const previousColumnId = previousTask?.columnId
    const targetCol = columns.find((c) => c.id === targetColumnId)
    if (!previousTask || previousColumnId === targetColumnId) return

    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, columnId: targetColumnId } : t)))
    if (targetCol) pushActivity(`memindahkan ke ${targetCol.name}`, previousTask.taskKey)

    if (authMode === 'api') {
      apiRequest(`/tasks/${taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({ column_id: Number(targetColumnId), position: 0 }),
      }).catch(() => {
        if (previousColumnId) {
          setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, columnId: previousColumnId } : t)))
        }
        pushToast('Gagal memindahkan task — dikembalikan ke kolom semula.', 'error')
      })
    }
  }

  const handleQuickAddTask = async (columnId: string, title: string) => {
    if (!activeProject) return
    if (authMode === 'api') {
      try {
        await apiRequest(`/projects/${activeProject.id}/tasks`, { method: 'POST', body: JSON.stringify({ column_id: Number(columnId), title, priority: 'medium', issue_type: 'task' }) })
        await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
        pushActivity('membuat task baru')
        pushToast(`Task "${title}" berhasil dibuat.`, 'success')
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat task baru'
        pushActivity(`gagal membuat task: ${msg}`)
        pushToast(msg, 'error')
      }
      return
    }
    const nextNum = 100 + tasks.length + 1
    const taskKey = `${activeProject.key}-${nextNum}`
    setTasks((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        taskKey,
        projectId: activeProject.id,
        columnId,
        title,
        description: '',
        priority: 'medium',
        issueType: 'task',
        assigneeIds: [currentUserId],
        labelIds: labels[0] ? [labels[0].id] : [],
        subtasks: [],
        comments: [],
        startDate: '2026-12-27',
        dueDate: '2027-01-03',
        position: tasks.filter((t) => t.columnId === columnId).length,
      },
    ])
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
          issue_type: updated.issueType ?? 'task',
          story_points: updated.storyPoints ?? null,
          sprint_id: updated.sprintId ? Number(updated.sprintId) : null,
          milestone_id: updated.milestoneId ? Number(updated.milestoneId) : null,
          start_date: updated.startDate || null,
          due_date: updated.dueDate || null,
          assignee_ids: updated.assigneeIds.map(Number).filter(Number.isFinite),
          label_ids: updated.labelIds.map(Number).filter(Number.isFinite),
        }),
      }).catch(() => {})
    }
  }

  const handleAddSubtask = async (taskId: string, title: string) => {
    if (authMode === 'api') {
      const res = await apiRequest<{ data: { id: number; title: string; is_completed: boolean } }>(`/tasks/${taskId}/subtasks`, { method: 'POST', body: JSON.stringify({ title }) })
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, { id: String(res.data.id), title: res.data.title, isCompleted: res.data.is_completed }] } : t)))
      return
    }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, { id: `s-${Date.now()}`, title, isCompleted: false }] } : t)))
  }

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, isCompleted: !s.isCompleted } : s)) } : t)))
    if (authMode === 'api') apiRequest(`/subtasks/${subtaskId}/toggle`, { method: 'PATCH' }).catch(() => {})
  }

  const handleDeleteSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) } : t)))
    if (authMode === 'api') apiRequest(`/subtasks/${subtaskId}`, { method: 'DELETE' }).catch(() => {})
  }

  const handleDeleteTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId)
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
    if (selectedTaskId === taskId) setSelectedTaskId(null)
    if (target) pushActivity('mengarsipkan', target.taskKey)

    if (authMode === 'api' && activeProject) {
      try {
        await apiRequest(`/tasks/${taskId}`, { method: 'DELETE' })
        loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId).catch(() => {})
        pushToast(`Task ${target ? target.taskKey : ''} dipindahkan ke arsip.`, 'info', {
          label: 'Undo',
          onAction: () => {
            apiRequest(`/tasks/${taskId}/restore`, { method: 'POST' })
              .then(() => {
                loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId).catch(() => {})
                pushToast('Task berhasil dipulihkan.', 'success')
              })
              .catch(() => {
                pushToast('Gagal memulihkan task.', 'error')
              })
          },
        })
      } catch {
        if (target) setTasks((prev) => [target, ...prev])
        pushToast('Gagal mengarsipkan task.', 'error')
      }
      return
    }

    if (target) {
      pushToast(`Task ${target.taskKey} dihapus dari tampilan.`, 'info', {
        label: 'Undo',
        onAction: () => {
          setTasks((prev) => (prev.some((t) => t.id === target.id) ? prev : [...prev, target]))
          pushToast(`Task ${target.taskKey} dipulihkan.`, 'success')
        },
      })
    }
  }

  const handleAddComment = (taskId: string, body: string, parentId?: string | null) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, comments: [...t.comments, { id: `c-${Date.now()}`, authorId: currentUserId, parentId: parentId ?? null, body, createdAt: 'Baru saja' }] } : t,
      ),
    )
    if (authMode === 'api') {
      apiRequest(`/tasks/${taskId}/comments`, { method: 'POST', body: JSON.stringify({ body, parent_id: parentId ? Number(parentId) : null }) }).catch(() => {})
    }
  }

  const handleEditComment = (commentId: string, body: string) => {
    setTasks((prev) => prev.map((t) => ({ ...t, comments: t.comments.map((c) => (c.id === commentId ? { ...c, body } : c)) })))
    if (authMode === 'api') apiRequest(`/comments/${commentId}`, { method: 'PATCH', body: JSON.stringify({ body }) }).catch(() => {})
  }

  const handleDeleteComment = (commentId: string) => {
    setTasks((prev) => prev.map((t) => ({ ...t, comments: t.comments.filter((c) => c.id !== commentId) })))
    if (authMode === 'api') apiRequest(`/comments/${commentId}`, { method: 'DELETE' }).catch(() => {})
  }

  const handleUploadAttachment = async (taskId: string, file: File) => {
    if (authMode !== 'api') {
      setAttachments((prev) => [{ id: Date.now(), file_name: file.name, mime_type: file.type, file_size: file.size, uploaded_by: currentUserName, created_at: new Date().toISOString() }, ...prev])
      return
    }
    setUploadingAttachment(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const token = getStoredToken()
      const res = await fetch(`/api/tasks/${taskId}/attachments`, {
        method: 'POST',
        headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: formData,
      })
      if (!res.ok) return
      const payload = (await res.json()) as { data: TaskAttachment }
      setAttachments((prev) => [payload.data, ...prev])
      if (activeProject) loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId).catch(() => {})
    } finally {
      setUploadingAttachment(false)
    }
  }

  const handleDownloadAttachment = async (attachment: { id: number; file_name: string }) => {
    if (authMode !== 'api') return
    const token = getStoredToken()
    const res = await fetch(`/api/attachments/${attachment.id}/download`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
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
    setProjectFiles((prev) => prev.filter((a) => a.id !== attachmentId))
    if (authMode === 'api') await apiRequest(`/attachments/${attachmentId}`, { method: 'DELETE' }).catch(() => {})
  }

  const handleExportCsv = async () => {
    if (authMode !== 'api' || !activeProject) return
    const token = getStoredToken()
    const res = await fetch(`/api/projects/${activeProject.id}/export-csv`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (!res.ok) return
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `notea-${activeProject.key.toLowerCase()}-tasks.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleLogout = async () => {
    if (authMode === 'api') await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {})
    setStoredToken(null)
    setAuthUser(null)
    setAuthMode('login')
  }

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    if (authMode === 'api') apiRequest('/notifications/read-all', { method: 'POST' }).catch(() => {})
  }

  const myTasks = useMemo(() => tasks.filter((t) => t.assigneeIds.includes(currentUserId)), [tasks, currentUserId])

  if (authMode === 'checking') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F4F5F7] text-[#18181B]">
        <NoteaLogo className="h-11 w-11 shadow-[0_1px_3px_rgba(15,23,42,0.06)]" />
        <div className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D5D8DE] border-t-[#18181B]" />
          <span>Menghubungkan ke Notea…</span>
        </div>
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

  const totalPoints = projectTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0)
  const doneColIds = new Set(
    columns
      .filter((c) => {
        const n = c.name.trim().toLowerCase()
        return n === 'done' || n === 'completed' || n === 'selesai' || n === 'finished' || n === 'closed'
      })
      .map((c) => c.id),
  )
  const donePoints = projectTasks
    .filter((t) => doneColIds.has(t.columnId))
    .reduce((sum, t) => sum + (t.storyPoints ?? 0), 0)
  const urgentCount = projectTasks.filter((t) => t.priority === 'urgent').length
  const inProgressColIds = new Set(
    columns
      .filter((c) => {
        const n = c.name.trim().toLowerCase()
        return n.includes('progress') || n.includes('doing') || n.includes('review') || n.includes('testing')
      })
      .map((c) => c.id),
  )
  const inProgressCount = projectTasks.filter((t) => inProgressColIds.has(t.columnId)).length
  const featuredTask =
    projectTasks.find((t) => t.priority === 'urgent' && !doneColIds.has(t.columnId)) ??
    projectTasks.find((t) => t.priority === 'high' && !doneColIds.has(t.columnId)) ??
    projectTasks.find((t) => !doneColIds.has(t.columnId)) ??
    projectTasks[0]
  const featuredDoneSubs = featuredTask ? featuredTask.subtasks.filter((s) => s.isCompleted).length : 0
  const featuredTotalSubs = featuredTask ? featuredTask.subtasks.length : 0

  const projectTabs: { id: NavSection; label: string }[] = [
    { id: 'board', label: 'Board' },
    { id: 'table', label: 'Table' },
    { id: 'backlog', label: 'Backlog' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'docs', label: 'Docs' },
    { id: 'files', label: 'Files' },
    { id: 'workload', label: 'Workload' },
    { id: 'releases', label: 'Releases' },
    { id: 'enterprise', label: 'Enterprise' },
  ]

  return (
    <div className={`bento-light flex min-h-screen bg-[#F4F5F7] text-[#18181B] ${darkTheme ? 'theme-graphite' : ''}`}>
      {mobileMenuOpen && <div className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] lg:hidden" onClick={() => setMobileMenuOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#E6E8EC] bg-white transition-all duration-200 lg:static lg:translate-x-0 ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'} w-64 ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className={`flex h-16 items-center border-b border-[#F1F2F4] ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <NoteaLogo className="h-8 w-8 shrink-0" />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-[#18181B]">Notea</p>
                <p className="truncate text-[10px] text-[#6B7280]">{authMode === 'api' ? 'MySQL + Sanctum Live' : 'Preview Mode'}</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Lipat sidebar"
              aria-label="Lipat sidebar"
              className="hidden rounded-lg p-1 text-[#6B7280] transition hover:bg-[#F4F5F7] hover:text-[#18181B] lg:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Tutup menu" className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F4F5F7] lg:hidden"><X className="h-4 w-4" /></button>
        </div>

        {sidebarCollapsed ? (
          <div className="hidden justify-center border-b border-[#F1F2F4] py-2 lg:flex">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Buka sidebar"
              aria-label="Buka sidebar"
              className="rounded-lg p-1.5 text-[#6B7280] transition hover:bg-[#F4F5F7] hover:text-[#18181B]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="p-3">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8B919C]">Workspace</span>
              <button type="button" onClick={() => setCreateModalType('workspace')} title="Buat Workspace Baru" aria-label="Buat Workspace Baru" className="rounded p-0.5 text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#18181B]"><Plus className="h-3.5 w-3.5" /></button>
            </div>
            <div className="relative">
              <select value={activeWorkspace.id} onChange={(e) => handleWorkspaceChange(e.target.value)} className="w-full appearance-none rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] px-3 py-2 pr-8 text-xs font-semibold text-[#18181B] focus:border-[#18181B] focus:outline-none">
                {workspaces.map((ws) => (<option key={ws.id} value={ws.id}>{ws.name} ({ws.plan})</option>))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
            </div>
          </div>
        )}

        <nav className={`flex-1 space-y-3 overflow-y-auto py-1 ${sidebarCollapsed ? 'px-2' : 'px-3'}`}>
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((i) => i.group === group)
            return (
              <div key={group} className="space-y-0.5">
                {!sidebarCollapsed && (
                  <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    {group}
                  </p>
                )}
                {sidebarCollapsed && group !== 'Utama' && (
                  <div className="mx-2 my-1.5 h-px bg-white/[0.06]" />
                )}
                {items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeNav === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      aria-label={item.label}
                      onClick={() => { setActiveNav(item.id); setMobileMenuOpen(false) }}
                      className={`relative flex w-full items-center rounded-xl py-2 text-xs transition-all duration-200 ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'} ${isActive ? 'bg-[#F4F5F7] font-semibold text-[#18181B]' : 'font-medium text-[#6B7280] hover:bg-[#FAFAFB] hover:text-[#18181B]'}`}
                    >
                      {isActive && (
                        <span className="notea-nav-pill absolute -right-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-l-full" />
                      )}
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 shrink-0 transition-colors ${isActive ? 'text-[#4F6DF5]' : 'text-[#9CA3AF]'}`} />
                        {!sidebarCollapsed && <span>{item.label}</span>}
                      </span>
                      {item.id === 'notifications' && unreadCount > 0 && (
                        sidebarCollapsed
                          ? <span className="notea-badge-coral absolute right-1.5 top-1.5 h-2 w-2 rounded-full" />
                          : <span className="notea-badge-coral rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none">{unreadCount}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })}

          {!sidebarCollapsed && (
            <div className="pt-4">
              <div className="mb-1.5 flex items-center justify-between px-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8B919C]">Projects</span>
                <button type="button" onClick={() => setCreateModalType('project')} aria-label="Buat project baru" className="rounded p-0.5 text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#18181B]"><Plus className="h-3.5 w-3.5" /></button>
              </div>
              <div className="space-y-0.5">
                {workspaceProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={async () => {
                      setActiveProjectId(project.id)
                      setActiveNav('board')
                      setMobileMenuOpen(false)
                      if (authMode === 'api') await loadBoardFromApi(project.id, project.key)
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs transition ${activeProject?.id === project.id ? 'bg-[#F4F5F7] font-semibold text-[#18181B]' : 'font-medium text-[#6B7280] hover:bg-[#FAFAFB] hover:text-[#18181B]'}`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: project.color }} />
                    <span className="truncate">{project.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div className="border-t border-[#F1F2F4] p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-xs font-semibold text-white">{currentUserInitials}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#18181B]">{currentUserName}</p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className={`inline-flex rounded-full px-1.5 py-[1px] text-[9.5px] font-semibold ${roleBadgeStyle}`}>{roleBadgeLabel}</span>
                  <span className="truncate text-[10px] text-[#6B7280]">{authMode === 'api' ? 'Live' : 'Demo'}</span>
                </div>
              </div>
            </div>
            <button type="button" onClick={handleLogout} title="Keluar" className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EAECEF] hover:text-[#BE123C]"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-[#E6E8EC] bg-white/95 px-4 backdrop-blur lg:px-6">
          <div className="flex h-16 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setMobileMenuOpen(true)} className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F4F5F7] lg:hidden"><Menu className="h-5 w-5" /></button>
              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-semibold tracking-tight text-[#18181B]">{activeProject ? activeProject.name : activeWorkspace.name}</h1>
                <p className="truncate text-[11px] text-[#6B7280]">{activeWorkspace.name}{activeProject ? ` / ${activeProject.key}` : ''}</p>
              </div>
            </div>

            {activeProject && (
              <div className="hidden items-center gap-0.5 rounded-xl bg-[#F4F5F7] p-1 2xl:flex">
                {projectTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveNav(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                      activeNav === tab.id
                        ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-[#6B7280] hover:text-[#18181B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex shrink-0 items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Cari task atau kode..." className="w-36 rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] py-1.5 pl-8 pr-3 text-xs text-[#18181B] placeholder:text-[#9CA3AF] focus:border-[#18181B] focus:bg-white focus:outline-none md:w-48" />
              </div>
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                title="Command Palette (Ctrl+K)"
                className="hidden shrink-0 items-center gap-1 rounded-xl border border-[#E6E8EC] bg-white px-2 py-1.5 text-[11px] font-medium text-[#52525B] hover:bg-[#F4F5F7] md:inline-flex"
              >
                <kbd className="font-mono text-[10px]">⌘K</kbd>
              </button>
              <button
                type="button"
                onClick={() => setDarkTheme((prev) => !prev)}
                title={darkTheme ? 'Bento Light' : 'Obsidian Dark'}
                className="inline-flex shrink-0 rounded-xl border border-[#E6E8EC] bg-white p-1.5 text-[#52525B] hover:bg-[#F4F5F7]"
              >
                {darkTheme ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              {activeProject && (
                <>
                  <button type="button" onClick={handleExportCsv} title="Export CSV" className="hidden shrink-0 rounded-xl border border-[#E6E8EC] bg-white p-1.5 text-[#52525B] hover:bg-[#F4F5F7] sm:inline-flex"><Download className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setBoardSettingsOpen(true)} title="Pengaturan Board, Kolom & Label" className="inline-flex shrink-0 rounded-xl border border-[#E6E8EC] bg-white p-1.5 text-[#52525B] hover:bg-[#F4F5F7]"><SlidersHorizontal className="h-4 w-4" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNav('board')
                      const todoCol = columns.find((c) => c.name.toLowerCase() === 'to do') ?? columns[0]
                      if (todoCol) handleQuickAddTask(todoCol.id, 'Task baru di ' + activeProject.key)
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-[#27272A]"
                  >
                    <Plus className="h-3.5 w-3.5" /><span className="hidden sm:inline">Task Baru</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {activeNav === 'board' && activeProject && (
            <div className="space-y-5">
              {/* Project Summary Hero Header */}
              <div className="notea-fade-up flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#18181B]">Project Summary</h2>
                  <p className="mt-0.5 text-xs text-[#6B7280]">Pantau prioritas, progres sprint, dan kolaborasi tim di {activeProject.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('team')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E6E8EC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition hover:border-[#4F6DF5]/50"
                >
                  <div className="flex -space-x-1.5">
                    {members.slice(0, 4).map((m) => (
                      <span
                        key={m.id}
                        title={m.name}
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold text-white ring-1 ring-white/20 ${m.color}`}
                      >
                        {m.initials}
                      </span>
                    ))}
                  </div>
                  <span>{members.length} Anggota</span>
                </button>
              </div>

              {/* Vibrant Gradient Hero Cards with Fan & Glass Drift Animations */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {/* Card 1: Coral / Tangerine Upcoming Card with 3-Layer Fanned Stack */}
                <button
                  type="button"
                  onClick={() => featuredTask && setSelectedTaskId(featuredTask.id)}
                  className="notea-hero-card notea-hero-orange notea-fade-up notea-delay-1 group relative flex h-56 w-full flex-col justify-between overflow-hidden rounded-[28px] p-6 text-left"
                >
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold leading-tight text-white">Upcoming</p>
                      <p className="text-lg font-semibold leading-tight text-white/90">Project</p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/22 backdrop-blur-md">
                      <FileText className="h-5 w-5 text-white" />
                    </span>
                  </div>

                  {/* Layered Fanned Task Deck */}
                  <div className="relative mt-auto h-28 w-full">
                    <div className="notea-fan-layer notea-fan-back pointer-events-none absolute -bottom-3 left-0 right-4 h-24 rounded-2xl bg-white/90" />
                    <div className="notea-fan-layer notea-fan-mid pointer-events-none absolute -bottom-3 left-0 right-2 h-24 rounded-2xl bg-white/90" />
                    <div className="notea-fan-layer notea-fan-front absolute -bottom-3 left-0 right-0 flex h-24 flex-col justify-between rounded-2xl bg-white/95 p-4 text-[#18181B] shadow-[0_12px_30px_rgba(15,23,42,0.18)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${featuredTask?.priority === 'urgent' ? 'bg-[#FEE2E2] text-[#B91C1C]' : 'bg-[#FFEDD5] text-[#C2410C]'}`}>
                          {featuredTask?.priority === 'urgent' ? 'High Priority' : featuredTask?.priority === 'high' ? 'Priority' : 'Active Task'}
                        </span>
                        <span className="notea-hero-arrow text-sm font-bold text-[#F97316]">→</span>
                      </div>
                      <p className="truncate text-sm font-bold text-[#18181B]">
                        {featuredTask ? featuredTask.title : 'Belum ada task aktif'}
                      </p>
                      <p className="text-[11px] font-medium text-[#6B7280]">
                        {featuredTotalSubs > 0 ? `Progress ${featuredDoneSubs}/${featuredTotalSubs} subtask` : `${urgentCount} urgent • ${totalInProject} total task`}
                      </p>
                    </div>
                  </div>
                </button>

                {/* Card 2: Electric Purple In-Progress Card with Floating Glass Squares */}
                <button
                  type="button"
                  onClick={() => setActiveNav('workload')}
                  className="notea-hero-card notea-hero-purple notea-fade-up notea-delay-2 relative flex h-56 w-full flex-col justify-between overflow-hidden rounded-[28px] p-6 text-left"
                >
                  <div className="notea-glass-sq notea-glass-sq-1 pointer-events-none absolute -right-10 top-6 h-40 w-40 rotate-[42deg] rounded-[34px] bg-white/14" />
                  <div className="notea-glass-sq notea-glass-sq-2 pointer-events-none absolute -bottom-12 right-12 h-32 w-32 rotate-[26deg] rounded-[28px] bg-white/10" />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/22 backdrop-blur-md">
                      <Sparkles className="h-5 w-5 text-white" />
                    </span>
                    <span className="rounded-full bg-white/18 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
                      {sprints.find((s) => s.status === 'active')?.name ?? 'Live Board'}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <p className="text-5xl font-bold tracking-tight text-white">{inProgressCount}</p>
                    <p className="mt-1 text-sm font-medium text-white/90">In progress</p>
                    <p className="text-xs text-white/70">Tasks sedang dikerjakan</p>
                  </div>
                </button>

                {/* Card 3: Electric Cobalt Completion & Story Points Card */}
                <button
                  type="button"
                  onClick={() => setActiveNav('overview')}
                  className="notea-hero-card notea-hero-cobalt notea-fade-up notea-delay-3 relative flex h-56 w-full flex-col justify-between overflow-hidden rounded-[28px] p-6 text-left md:col-span-2 xl:col-span-1"
                >
                  <div className="notea-glass-sq notea-glass-sq-1 pointer-events-none absolute -right-8 -top-8 h-36 w-36 rotate-[38deg] rounded-[32px] bg-white/14" />
                  <div className="notea-glass-sq notea-glass-sq-2 pointer-events-none absolute -bottom-10 left-8 h-28 w-28 rotate-[18deg] rounded-[24px] bg-white/10" />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/22 backdrop-blur-md">
                      <Rocket className="h-5 w-5 text-white" />
                    </span>
                    <span className="rounded-full bg-white/18 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
                      {donePoints}/{totalPoints} pts
                    </span>
                  </div>

                  <div className="relative z-10 space-y-2">
                    <div>
                      <p className="text-5xl font-bold tracking-tight text-white">{completionPct}%</p>
                      <p className="mt-1 text-sm font-medium text-white/90">Completed</p>
                      <p className="text-xs text-white/70">{doneInProject} dari {totalInProject} task selesai</p>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-700 ease-out"
                        style={{ width: `${completionPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E8EC] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                <div className="flex flex-wrap items-center gap-2">
                  {boards.length > 1 && (
                    <select
                      value={activeBoardId ?? ''}
                      onChange={(e) => {
                        const id = Number(e.target.value)
                        setActiveBoardId(id)
                        if (authMode === 'api') loadBoardFromApi(activeProject.id, activeProject.key, id)
                      }}
                      className="rounded-lg border border-[#D5D8DE] bg-[#F4F5F7] px-2.5 py-1 text-xs font-semibold text-[#18181B] focus:outline-none"
                    >
                      {boards.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
                    </select>
                  )}
                  <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1 text-xs font-medium text-[#3F3F46] focus:outline-none">
                    <option value="all">Semua Priority</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <select value={issueTypeFilter} onChange={(e) => setIssueTypeFilter(e.target.value)} className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1 text-xs font-medium text-[#3F3F46] focus:outline-none">
                    <option value="all">Semua Tipe</option>
                    <option value="epic">Epic</option>
                    <option value="story">Story</option>
                    <option value="task">Task</option>
                    <option value="bug">Bug</option>
                  </select>
                  <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1 text-xs font-medium text-[#3F3F46] focus:outline-none">
                    <option value="all">Semua Assignee</option>
                    {members.map((m) => (<option key={m.id} value={m.id}>{m.name}</option>))}
                  </select>
                  <select value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)} className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1 text-xs font-medium text-[#3F3F46] focus:outline-none">
                    <option value="all">Semua Label</option>
                    {labels.map((l) => (<option key={l.id} value={l.id}>{l.name}</option>))}
                  </select>
                  <select value={sprintFilter} onChange={(e) => setSprintFilter(e.target.value)} className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFB] px-2.5 py-1 text-xs font-medium text-[#3F3F46] focus:outline-none">
                    <option value="all">Semua Sprint</option>
                    <option value="backlog">Backlog</option>
                    {sprints.map((s) => (<option key={s.id} value={String(s.id)}>{s.name}</option>))}
                  </select>
                </div>
                <span className="text-xs text-[#6B7280]"><strong className="font-semibold text-[#18181B]">{doneInProject}</strong>/{totalInProject} selesai ({completionPct}%)</span>
              </div>

              {boardLoading ? (
                <BoardSkeleton />
              ) : (
                <KanbanBoard columns={columns} tasks={projectTasks} members={members} labels={labels} onMoveTask={handleMoveTask} onSelectTask={(task) => setSelectedTaskId(task.id)} onQuickAddTask={handleQuickAddTask} />
              )}
            </div>
          )}

          {activeNav === 'backlog' && activeProject && (
            <BacklogSprintPanel
              sprints={sprints}
              tasks={projectTasks}
              canManage={canManageTeam}
              onCreateSprint={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/projects/${activeProject.id}/sprints`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onUpdateSprintStatus={async (id, status) => {
                if (authMode === 'api') {
                  await apiRequest(`/sprints/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onDeleteSprint={async (id) => {
                if (authMode === 'api') {
                  await apiRequest(`/sprints/${id}`, { method: 'DELETE' })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onAssignSprint={(taskId, sprintId) => {
                const target = tasks.find((t) => t.id === taskId)
                if (target) handleUpdateTask({ ...target, sprintId })
              }}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
            />
          )}

          {activeNav === 'overview' && (
            <div className="space-y-6">
              <AnalyticsPanel analytics={effectiveAnalytics} />
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <h2 className="text-sm font-semibold text-white">Aktivitas Terbaru</h2>
                <div className="mt-4 space-y-3">
                  {activities.slice(0, 8).map((act) => {
                    const actor = members.find((m) => m.id === act.actorId)
                    return (
                      <div key={act.id} className="flex gap-2.5 text-xs">
                        <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white ${actor?.color ?? 'bg-slate-700'}`}>{actor?.initials ?? '??'}</span>
                        <div className="min-w-0">
                          <p className="text-slate-300"><span className="font-medium text-white">{actor?.name ?? currentUserName}</span> {act.action} {act.taskKey && <span className="font-mono text-indigo-300">{act.taskKey}</span>}</p>
                          <p className="text-[11px] text-slate-500">{act.createdAt}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {activeNav === 'my_tasks' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-white">Tugas Saya ({myTasks.length})</h2>
              <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60">
                {myTasks.map((t) => {
                  const col = columns.find((c) => c.id === t.columnId)
                  return (
                    <button key={t.id} type="button" onClick={() => setSelectedTaskId(t.id)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-800/50">
                      <p className="truncate text-sm font-medium text-slate-100"><span className="mr-2 font-mono text-xs text-slate-400">{t.taskKey}</span>{t.title}</p>
                      <div className="flex shrink-0 items-center gap-3 text-xs">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">{col?.name}</span>
                        <span className="hidden text-slate-400 sm:inline">{formatDate(t.dueDate)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {activeNav === 'timeline' && activeProject && (
            <TimelineGanttPanel
              tasks={projectTasks}
              columns={columns}
              milestones={milestones}
              canManage={canManageTeam}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onCreateMilestone={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/projects/${activeProject.id}/milestones`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onToggleMilestone={async (m) => {
                if (authMode === 'api') {
                  await apiRequest(`/milestones/${m.id}`, { method: 'PATCH', body: JSON.stringify({ status: m.status === 'reached' ? 'pending' : 'reached' }) })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onDeleteMilestone={async (id) => {
                if (authMode === 'api') {
                  await apiRequest(`/milestones/${id}`, { method: 'DELETE' })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
            />
          )}

          {activeNav === 'calendar' && <CalendarPanel tasks={projectTasks} onSelectTask={(t) => setSelectedTaskId(t.id)} />}

          {activeNav === 'table' && activeProject && (
            <ListTableView
              tasks={projectTasks}
              columns={columns}
              members={members}
              sprints={sprints}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onUpdateTask={handleUpdateTask}
              onDuplicateTask={async (taskId) => {
                if (authMode === 'api') {
                  await apiRequest(`/tasks/${taskId}/duplicate`, { method: 'POST' })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                } else {
                  const orig = tasks.find((t) => t.id === taskId)
                  if (orig) {
                    setTasks((prev) => [
                      ...prev,
                      { ...orig, id: `dup-${Date.now()}`, title: `${orig.title} (Copy)` },
                    ])
                  }
                }
              }}
              onBulkAction={async (taskIds, action, value) => {
                if (authMode === 'api') {
                  const payload: Record<string, unknown> = {
                    task_ids: taskIds.map((id) => Number(id)),
                    action,
                  }
                  if (action === 'move_column' && value) payload.column_id = Number(value)
                  if (action === 'set_priority' && value) payload.priority = value
                  if (action === 'assign_sprint') payload.sprint_id = value ? Number(value) : null
                  await apiRequest(`/projects/${activeProject.id}/tasks/bulk`, {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                } else if (action === 'archive') {
                  setTasks((prev) => prev.filter((t) => !taskIds.includes(t.id)))
                } else if (action === 'move_column' && value) {
                  setTasks((prev) => prev.map((t) => (taskIds.includes(t.id) ? { ...t, columnId: value } : t)))
                } else if (action === 'set_priority' && value) {
                  setTasks((prev) =>
                    prev.map((t) => (taskIds.includes(t.id) ? { ...t, priority: value as Task['priority'] } : t)),
                  )
                }
              }}
            />
          )}

          {activeNav === 'docs' && activeProject && (suiteLoading ? <PanelSkeleton /> : (
            <DocsWikiPanel
              docs={docs}
              onCreate={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/projects/${activeProject.id}/docs`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadSuiteDataFromApi(activeProject.id, activeWorkspaceId)
                } else {
                  setDocs((prev) => [
                    {
                      id: Date.now(),
                      project_id: Number(activeProject.id) || 1,
                      title: payload.title,
                      category: payload.category,
                      content: payload.content,
                      author_name: currentUserName,
                      updated_at: new Date().toISOString(),
                    },
                    ...prev,
                  ])
                }
              }}
              onUpdate={async (id, payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/docs/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
                  await loadSuiteDataFromApi(activeProject.id, activeWorkspaceId)
                } else {
                  setDocs((prev) =>
                    prev.map((d) => (d.id === id ? { ...d, ...payload, updated_at: new Date().toISOString() } : d)),
                  )
                }
              }}
              onDelete={async (id) => {
                setDocs((prev) => prev.filter((d) => d.id !== id))
                if (authMode === 'api') {
                  await apiRequest(`/docs/${id}`, { method: 'DELETE' }).catch(() => {})
                }
              }}
            />
          ))}

          {activeNav === 'workload' && (suiteLoading ? <PanelSkeleton /> : (
            <WorkloadBurndownPanel data={suiteAnalytics} />
          ))}

          {activeNav === 'releases' && activeProject && (suiteLoading ? <PanelSkeleton /> : (
            <ReleasesPanel
              releases={releases}
              canManage={canManageTeam}
              onCreate={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/projects/${activeProject.id}/releases`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadSuiteDataFromApi(activeProject.id, activeWorkspaceId)
                } else {
                  setReleases((prev) => [
                    {
                      id: Date.now(),
                      project_id: Number(activeProject.id) || 1,
                      name: payload.name,
                      status: 'planned',
                      release_date: payload.release_date ?? null,
                      notes: payload.notes ?? null,
                      task_count: 0,
                    },
                    ...prev,
                  ])
                }
              }}
              onToggleStatus={async (r) => {
                const nextStatus = r.status === 'released' ? 'planned' : 'released'
                setReleases((prev) => prev.map((item) => (item.id === r.id ? { ...item, status: nextStatus } : item)))
                if (authMode === 'api') {
                  await apiRequest(`/releases/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }).catch(() => {})
                }
              }}
              onDelete={async (id) => {
                setReleases((prev) => prev.filter((r) => r.id !== id))
                if (authMode === 'api') {
                  await apiRequest(`/releases/${id}`, { method: 'DELETE' }).catch(() => {})
                }
              }}
            />
          ))}

          {activeNav === 'webhooks' && activeProject && (
            <WebhooksIntakePanel
              webhooks={webhooks}
              intakeForms={intakeForms}
              canManage={canManageTeam}
              onCreateWebhook={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/workspaces/${activeWorkspaceId}/webhooks`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadSuiteDataFromApi(activeProject.id, activeWorkspaceId)
                } else {
                  setWebhooks((prev) => [{ id: Date.now(), ...payload, is_active: true }, ...prev])
                }
              }}
              onDeleteWebhook={async (id) => {
                setWebhooks((prev) => prev.filter((w) => w.id !== id))
                if (authMode === 'api') await apiRequest(`/webhooks/${id}`, { method: 'DELETE' }).catch(() => {})
              }}
              onCreateIntake={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/projects/${activeProject.id}/intake-forms`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadSuiteDataFromApi(activeProject.id, activeWorkspaceId)
                } else {
                  setIntakeForms((prev) => [
                    { id: Date.now(), project_id: 1, token: 'demo-token', title: payload.title, is_active: true },
                    ...prev,
                  ])
                }
              }}
              onDeleteIntake={async (id) => {
                setIntakeForms((prev) => prev.filter((f) => f.id !== id))
                if (authMode === 'api') await apiRequest(`/intake-forms/${id}`, { method: 'DELETE' }).catch(() => {})
              }}
              onImportCsv={async (csvText) => {
                if (authMode === 'api') {
                  await apiRequest(`/projects/${activeProject.id}/import-csv`, {
                    method: 'POST',
                    body: JSON.stringify({ csv_text: csvText }),
                  })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onCreateFromTemplate={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/workspaces/${activeWorkspaceId}/projects/from-template`, {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
            />
          )}

          {activeNav === 'enterprise' && activeProject && (
            <EnterpriseHubPanel
              authMode={authMode}
              workspaceId={activeWorkspaceId}
              projectId={activeProject.id}
              projectName={activeProject.name}
              canManage={canManageTeam}
              onTaskCreated={async () => {
                if (authMode === 'api') {
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
            />
          )}

          {activeNav === 'files' && (
            <FileHubPanel
              files={projectFiles}
              onDownload={handleDownloadAttachment}
              onDelete={handleDeleteAttachment}
              onOpenTask={(taskId) => setSelectedTaskId(taskId)}
            />
          )}

          {activeNav === 'archive' && activeProject && (
            <ArchivePanel
              items={trashedTasks}
              canManage={canManageTeam}
              onRestore={async (id) => {
                if (authMode === 'api') {
                  await apiRequest(`/tasks/${id}/restore`, { method: 'POST' })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
              onForceDelete={async (id) => {
                if (authMode === 'api') {
                  await apiRequest(`/tasks/${id}/force`, { method: 'DELETE' })
                  await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
                }
              }}
            />
          )}

          {activeNav === 'automations' && (
            <AutomationsPanel
              rules={automations}
              canManage={canManageTeam}
              onCreate={async (payload) => {
                if (authMode === 'api') {
                  await apiRequest(`/workspaces/${activeWorkspaceId}/automations`, { method: 'POST', body: JSON.stringify(payload) })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
              onToggle={async (r) => {
                if (authMode === 'api') {
                  await apiRequest(`/automations/${r.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !r.is_active }) })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
              onDelete={async (id) => {
                if (authMode === 'api') {
                  await apiRequest(`/automations/${id}`, { method: 'DELETE' })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
            />
          )}

          {activeNav === 'admin' && <AdminAuditPanel logs={auditLogs} system={systemStats} />}

          {activeNav === 'team' && (
            <TeamPanel
              workspaceName={activeWorkspace.name}
              members={members}
              invitations={invitations}
              currentUserId={currentUserId}
              canManage={canManageTeam}
              isOwner={isOwner}
              onInvite={async (email, role) => {
                if (authMode === 'api') {
                  const res = await apiRequest<{ message: string }>(`/workspaces/${activeWorkspaceId}/invitations`, { method: 'POST', body: JSON.stringify({ email, role }) })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                  return res.message
                }
                return `Undangan demo dibuat untuk ${email}.`
              }}
              onCancelInvitation={async (invitationId) => {
                if (authMode === 'api') {
                  await apiRequest(`/workspaces/${activeWorkspaceId}/invitations/${invitationId}`, { method: 'DELETE' })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
              onChangeRole={async (memberId, role) => {
                setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)))
                if (authMode === 'api') {
                  await apiRequest(`/workspaces/${activeWorkspaceId}/members/${memberId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
              onRemoveMember={async (memberId) => {
                setMembers((prev) => prev.filter((m) => m.id !== memberId))
                if (authMode === 'api') {
                  await apiRequest(`/workspaces/${activeWorkspaceId}/members/${memberId}`, { method: 'DELETE' })
                  await loadWorkspaceMetaFromApi(activeWorkspaceId)
                }
              }}
            />
          )}

          {activeNav === 'notifications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Notification Center</h2>
                <button type="button" onClick={markAllRead} className="text-xs font-medium text-indigo-400 hover:text-indigo-300">Tandai semua dibaca</button>
              </div>
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div key={n.id} className={`rounded-2xl border p-4 ${n.read ? 'border-slate-800/80 bg-slate-900/40' : 'border-indigo-500/30 bg-indigo-950/20'}`}>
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

          {activeNav === 'settings' && (
            <ProfileSettingsPanel
              currentName={currentUserName}
              onSaveProfile={async (payload) => {
                if (authMode !== 'api') return 'Profil demo disimpan.'
                const res = await apiRequest<{ message: string; user: AuthUser }>('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) })
                setAuthUser(res.user)
                return res.message
              }}
              onAcceptToken={async (token) => {
                if (authMode !== 'api') return 'Mode demo tidak memproses token.'
                const res = await apiRequest<{ message: string }>('/invitations/accept', { method: 'POST', body: JSON.stringify({ token }) })
                await bootstrapApiSession()
                return res.message
              }}
            />
          )}
        </main>
      </div>

      <TaskDrawer
        task={selectedTask}
        allTasks={projectTasks}
        columns={columns}
        members={members}
        labels={labels}
        sprints={sprints}
        milestones={milestones}
        dependencies={dependencies}
        timeEntries={timeEntries}
        totalMinutes={totalMinutes}
        currentUserId={currentUserId}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={handleUpdateTask}
        onMove={handleMoveTask}
        onDelete={handleDeleteTask}
        onAddSubtask={handleAddSubtask}
        onToggleSubtask={handleToggleSubtask}
        onDeleteSubtask={handleDeleteSubtask}
        onAddComment={handleAddComment}
        onEditComment={handleEditComment}
        onDeleteComment={handleDeleteComment}
        onAddDependency={async (taskId, targetTaskId, type) => {
          if (authMode === 'api') {
            const res = await apiRequest<{ data: Dependency }>(`/tasks/${taskId}/dependencies`, { method: 'POST', body: JSON.stringify({ depends_on_task_id: targetTaskId, type }) })
            setDependencies((prev) => [...prev.filter((d) => d.id !== res.data.id), res.data])
          }
        }}
        onDeleteDependency={async (depId) => {
          setDependencies((prev) => prev.filter((d) => d.id !== depId))
          if (authMode === 'api') await apiRequest(`/dependencies/${depId}`, { method: 'DELETE' }).catch(() => {})
        }}
        onStartTimer={async (taskId) => {
          if (authMode === 'api') {
            try {
              await apiRequest(`/tasks/${taskId}/time-entries`, { method: 'POST', body: JSON.stringify({ start_timer: true }) })
              const res = await apiRequest<{ data: TimeEntry[]; total_minutes: number }>(`/tasks/${taskId}/time-entries`)
              setTimeEntries(res.data)
              setTotalMinutes(res.total_minutes)
              pushToast('Timer dimulai.', 'success')
            } catch {
              pushToast('Gagal memulai timer.', 'error')
            }
          }
        }}
        onStopTimer={async (entryId) => {
          if (authMode === 'api' && selectedTaskId) {
            try {
              await apiRequest(`/time-entries/${entryId}/stop`, { method: 'PATCH' })
              const res = await apiRequest<{ data: TimeEntry[]; total_minutes: number }>(`/tasks/${selectedTaskId}/time-entries`)
              setTimeEntries(res.data)
              setTotalMinutes(res.total_minutes)
              pushToast('Timer dihentikan & tersimpan.', 'success')
            } catch {
              pushToast('Gagal menghentikan timer.', 'error')
            }
          }
        }}
        onLogTime={async (taskId, minutes, note) => {
          if (authMode === 'api') {
            try {
              await apiRequest(`/tasks/${taskId}/time-entries`, { method: 'POST', body: JSON.stringify({ duration_minutes: minutes, note }) })
              const res = await apiRequest<{ data: TimeEntry[]; total_minutes: number }>(`/tasks/${taskId}/time-entries`)
              setTimeEntries(res.data)
              setTotalMinutes(res.total_minutes)
              pushToast(`Durasi ${minutes} menit dicatat.`, 'success')
            } catch {
              pushToast('Gagal mencatat durasi kerja.', 'error')
            }
          }
        }}
        onDeleteTimeEntry={async (entryId) => {
          if (authMode === 'api' && selectedTaskId) {
            await apiRequest(`/time-entries/${entryId}`, { method: 'DELETE' })
            const res = await apiRequest<{ data: TimeEntry[]; total_minutes: number }>(`/tasks/${selectedTaskId}/time-entries`)
            setTimeEntries(res.data)
            setTotalMinutes(res.total_minutes)
          }
        }}
        attachments={attachments}
        uploadingAttachment={uploadingAttachment}
        onUploadAttachment={handleUploadAttachment}
        onDownloadAttachment={handleDownloadAttachment}
        onDeleteAttachment={handleDeleteAttachment}
      />

      <BoardSettingsModal
        open={boardSettingsOpen}
        boards={boards}
        columns={columns}
        labels={labels}
        onClose={() => setBoardSettingsOpen(false)}
        onCreateBoard={async (name) => {
          if (authMode === 'api' && activeProject) {
            const res = await apiRequest<{ data: BoardSummary }>(`/projects/${activeProject.id}/boards`, { method: 'POST', body: JSON.stringify({ name }) })
            await loadBoardFromApi(activeProject.id, activeProject.key, res.data.id)
          }
        }}
        onCreateColumn={async (payload) => {
          if (authMode === 'api' && activeBoardId && activeProject) {
            await apiRequest(`/boards/${activeBoardId}/columns`, { method: 'POST', body: JSON.stringify(payload) })
            await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
          }
        }}
        onUpdateColumn={async (columnId, payload) => {
          if (authMode === 'api' && activeProject) {
            await apiRequest(`/columns/${columnId}`, { method: 'PATCH', body: JSON.stringify(payload) })
            await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
          }
        }}
        onDeleteColumn={async (columnId) => {
          if (authMode === 'api' && activeProject) {
            await apiRequest(`/columns/${columnId}`, { method: 'DELETE' })
            await loadBoardFromApi(activeProject.id, activeProject.key, activeBoardId)
          }
        }}
        onCreateLabel={async (payload) => {
          if (authMode === 'api') {
            await apiRequest(`/workspaces/${activeWorkspaceId}/labels`, { method: 'POST', body: JSON.stringify(payload) })
            await loadWorkspaceMetaFromApi(activeWorkspaceId)
          }
        }}
        onDeleteLabel={async (labelId) => {
          if (authMode === 'api') {
            await apiRequest(`/labels/${labelId}`, { method: 'DELETE' })
            await loadWorkspaceMetaFromApi(activeWorkspaceId)
          }
        }}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        tasks={projectTasks}
        projects={workspaceProjects}
        darkTheme={darkTheme}
        onToggleTheme={() => setDarkTheme((prev) => !prev)}
        onNavigate={(nav) => setActiveNav(nav)}
        onSelectProject={async (project) => {
          setActiveProjectId(project.id)
          setActiveNav('board')
          if (authMode === 'api') await loadBoardFromApi(project.id, project.key)
        }}
        onSelectTask={(task) => setSelectedTaskId(task.id)}
        onCreateTask={() => {
          if (!activeProject) return
          setActiveNav('board')
          const todoCol = columns.find((c) => c.name.toLowerCase() === 'to do') ?? columns[0]
          if (todoCol) handleQuickAddTask(todoCol.id, 'Task baru di ' + activeProject.key)
        }}
      />

      <CreateModal
        type={createModalType}
        onClose={() => setCreateModalType(null)}
        onCreateWorkspace={handleCreateWorkspace}
        onCreateProject={handleCreateProject}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
