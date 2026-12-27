export type WorkspaceRole = 'owner' | 'project_manager' | 'member'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type NavSection =
  | 'overview'
  | 'board'
  | 'my_tasks'
  | 'timeline'
  | 'team'
  | 'notifications'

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
  columnId: string
  title: string
  description: string
  priority: TaskPriority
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
