export type WorkspaceRole = 'owner' | 'project_manager' | 'member'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type IssueType = 'epic' | 'story' | 'task' | 'bug'
export type NavSection =
  | 'overview'
  | 'board'
  | 'table'
  | 'backlog'
  | 'my_tasks'
  | 'timeline'
  | 'calendar'
  | 'docs'
  | 'files'
  | 'workload'
  | 'releases'
  | 'archive'
  | 'automations'
  | 'webhooks'
  | 'admin'
  | 'team'
  | 'notifications'
  | 'settings'
  | 'enterprise'

export interface Member {
  id: string
  name: string
  email: string
  initials: string
  role: WorkspaceRole
  color: string
  title: string
}

export interface Label {
  id: string
  name: string
  color: string
}

export interface Subtask {
  id: string
  title: string
  isCompleted: boolean
}

export interface Comment {
  id: string
  authorId: string
  parentId?: string | null
  body: string
  createdAt: string
}

export interface Activity {
  id: string
  actorId: string
  action: string
  taskKey?: string
  createdAt: string
}

export interface Task {
  id: string
  taskKey: string
  projectId: string
  parentId?: string | null
  columnId: string
  title: string
  description: string
  priority: TaskPriority
  coverColor?: string | null
  issueType?: IssueType
  storyPoints?: number | null
  sprintId?: string | null
  milestoneId?: string | null
  versionTag?: string | null
  prUrl?: string | null
  recurrenceRule?: string | null
  customFields?: Record<string, string> | null
  completedAt?: string | null
  assigneeIds: string[]
  labelIds: string[]
  subtasks: Subtask[]
  comments: Comment[]
  dueDate: string
  startDate: string
  position: number
}

export interface Column {
  id: string
  name: string
  color: string
  position: number
  wipLimit?: number | null
}

export interface BoardSummary {
  id: number
  name: string
  is_default: boolean
}

export interface Sprint {
  id: number
  project_id: number
  name: string
  goal?: string | null
  status: 'planned' | 'active' | 'completed'
  start_date?: string | null
  end_date?: string | null
}

export interface Milestone {
  id: number
  project_id: number
  title: string
  description?: string | null
  due_date?: string | null
  status: 'pending' | 'reached'
}

export interface Dependency {
  id: number
  task_id: number
  depends_on_task_id: number
  type: 'blocks' | 'relates_to'
  target_key: string
  target_title: string
}

export interface TimeEntry {
  id: number
  user_name: string
  started_at: string
  ended_at?: string | null
  duration_minutes: number
  note?: string | null
}

export interface AutomationRule {
  id: number
  name: string
  trigger_event: 'task_moved_to_done' | 'task_moved' | 'task_created'
  action_type: 'notify_assignees' | 'log_activity'
  is_active: boolean
}

export interface AuditLogEntry {
  id: number
  event: string
  actor_name: string
  target_type?: string | null
  target_id?: number | null
  created_at: string
}

export interface TrashedTask {
  id: number
  task_key: string
  title: string
  priority: TaskPriority
  issue_type?: IssueType
  deleted_at: string
}

export interface ProjectAttachment {
  id: number
  task_id: number | null
  task_key?: string | null
  task_title?: string | null
  file_name: string
  mime_type: string
  file_size: number
  uploaded_by: string
  created_at: string
}

export interface DocItem {
  id: number
  project_id: number
  title: string
  category: string
  content: string
  author_name: string
  updated_at: string
}

export interface ReleaseItem {
  id: number
  project_id: number
  name: string
  status: 'planned' | 'released'
  release_date?: string | null
  notes?: string | null
  task_count?: number
}

export interface WebhookEndpoint {
  id: number
  name: string
  target_url: string
  event_type: 'all' | 'task_created' | 'task_moved_to_done' | 'comment_added'
  is_active: boolean
}

export interface IntakeForm {
  id: number
  project_id: number
  token: string
  title: string
  description?: string | null
  is_active: boolean
}

export interface SavedView {
  id: number
  name: string
  filters: Record<string, string>
}

export interface SuiteAnalytics {
  workload: {
    user_id: number
    name: string
    open_tasks: number
    done_tasks: number
    story_points: number
    urgent_count: number
  }[]
  epics: {
    id: number
    task_key: string
    title: string
    children_total: number
    children_done: number
    progress_pct: number
  }[]
  burndown: {
    sprint_name: string
    total_points: number
    remaining_points: number
    series: { day: string; ideal: number; actual: number }[]
  }
}

export interface Project {
  id: string
  workspaceId: string
  name: string
  key: string
  description: string
  status: 'active' | 'completed' | 'archived'
  color: string
}

export interface Workspace {
  id: string
  name: string
  slug: string
  plan: string
  memberCount: number
}

export interface AppNotification {
  id: string
  title: string
  body: string
  createdAt: string
  read: boolean
}
