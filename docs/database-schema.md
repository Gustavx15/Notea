# Skema Database Relasional Notea

Rancangan 22 tabel relasional untuk mendukung multi-tenancy, RBAC, Kanban real-time, kolaborasi, timeline, dan audit sistem.

## Prinsip Utama
- **Jangan simpan anggota workspace dalam kolom teks atau JSON.** Semua keanggotaan dan role wajib melalui tabel pivot `workspace_members` dan `project_members`.
- Setiap query resource proyek/task wajib difilter berdasarkan `workspace_id` yang aktif dan diverifikasi lewat Laravel Policy/Gate.
- Gunakan `position` (integer atau decimal) pada `columns` dan `tasks` untuk urutan drag-and-drop Kanban.

## Hirarki Inti
```text
users
  └── workspace_members (pivot: role)
        └── workspaces
              └── projects
                    ├── project_members
                    ├── milestones
                    └── boards
                          └── columns
                                └── tasks
                                      ├── task_assignees
                                      ├── task_labels ── labels
                                      ├── subtasks
                                      ├── dependencies
                                      ├── comments
                                      ├── attachments
                                      ├── activities
                                      └── time_entries
```

## Daftar 22 Tabel

### 1. Identitas & Multi-Tenancy
1. `users` — `id`, `name`, `email` (unique), `password`, `avatar_url`, `is_super_admin` (bool), `last_seen_at`, timestamps.
2. `workspaces` — `id`, `name`, `slug` (unique), `description`, `owner_id` (FK `users`), `logo_url`, timestamps.
3. `workspace_members` — `id`, `workspace_id` (FK), `user_id` (FK), `role` (`owner` | `project_manager` | `member`), `joined_at`, unique(`workspace_id`, `user_id`).
4. `workspace_invitations` — `id`, `workspace_id` (FK), `email`, `role`, `token` (unique), `invited_by` (FK `users`), `expires_at`, `accepted_at`, timestamps.

### 2. Project & Kanban Structure
5. `projects` — `id`, `workspace_id` (FK), `name`, `key` (contoh: `ZNZ`), `description`, `status` (`active` | `archived` | `completed`), `start_date`, `end_date`, `created_by` (FK `users`), timestamps.
6. `project_members` — `id`, `project_id` (FK), `user_id` (FK), `role` (`manager` | `member` | `viewer`), unique(`project_id`, `user_id`).
7. `boards` — `id`, `project_id` (FK), `name`, `is_default` (bool), timestamps.
8. `columns` — `id`, `board_id` (FK), `name`, `color`, `position` (int), `wip_limit` (nullable int), timestamps.

### 3. Task, Subtask & Tagging
9. `tasks` — `id`, `project_id` (FK), `board_id` (FK), `column_id` (FK), `milestone_id` (nullable FK), `task_number` (int), `title`, `description`, `priority` (`low` | `medium` | `high` | `urgent`), `status`, `start_date`, `due_date`, `position` (int), `estimated_minutes` (nullable int), `created_by` (FK `users`), timestamps, softDeletes.
10. `task_assignees` — `id`, `task_id` (FK), `user_id` (FK), `assigned_at`, unique(`task_id`, `user_id`).
11. `labels` — `id`, `workspace_id` (FK), `project_id` (nullable FK), `name`, `color`, timestamps.
12. `task_labels` — `id`, `task_id` (FK), `label_id` (FK), unique(`task_id`, `label_id`).
13. `subtasks` — `id`, `task_id` (FK), `title`, `is_completed` (bool), `position` (int), `completed_by` (nullable FK `users`), `completed_at`, timestamps.

### 4. Kolaborasi, Riwayat & Notifikasi
14. `comments` — `id`, `task_id` (FK), `user_id` (FK), `parent_id` (nullable FK `comments`), `body`, `mentions` (JSON user IDs), timestamps, softDeletes.
15. `attachments` — `id`, `workspace_id` (FK), `project_id` (FK), `task_id` (nullable FK), `uploaded_by` (FK `users`), `file_name`, `file_path`, `mime_type`, `file_size`, timestamps.
16. `activities` — `id`, `workspace_id` (FK), `project_id` (nullable FK), `task_id` (nullable FK), `actor_id` (FK `users`), `action`, `metadata` (JSON before/after), `created_at`.
17. `notifications` — `id`, `workspace_id` (FK), `user_id` (FK), `type`, `title`, `body`, `data` (JSON link/reference), `read_at`, `created_at`.

### 5. Timeline, Tracking, Automation & Audit
18. `milestones` — `id`, `project_id` (FK), `title`, `description`, `due_date`, `status` (`pending` | `reached`), timestamps.
19. `dependencies` — `id`, `task_id` (FK), `depends_on_task_id` (FK `tasks`), `type` (`blocks` | `relates_to`), unique(`task_id`, `depends_on_task_id`).
20. `time_entries` — `id`, `task_id` (FK), `user_id` (FK), `started_at`, `ended_at`, `duration_minutes` (int), `note`, timestamps.
21. `automations` — `id`, `workspace_id` (FK), `project_id` (nullable FK), `name`, `trigger_event`, `conditions` (JSON), `action_type`, `action_payload` (JSON), `is_active` (bool), timestamps.
22. `audit_logs` — `id`, `workspace_id` (nullable FK), `actor_id` (nullable FK `users`), `event`, `target_type`, `target_id`, `ip_address`, `metadata` (JSON), `created_at`.

## Index yang Disarankan
- `workspace_members (user_id, workspace_id)`
- `tasks (column_id, position)` dan `tasks (project_id, due_date)`
- `activities (workspace_id, created_at)` dan `activities (task_id, created_at)`
- `notifications (user_id, read_at, created_at)`
