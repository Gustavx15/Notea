<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\AppNotification;
use App\Models\Board;
use App\Models\Column;
use App\Models\Comment;
use App\Models\Label;
use App\Models\Project;
use App\Models\Subtask;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        $raka = User::updateOrCreate(
            ['email' => 'raka@notea.app'],
            ['name' => 'Raka Pratama', 'password' => $password, 'is_super_admin' => true]
        );
        $dina = User::updateOrCreate(
            ['email' => 'dina@notea.app'],
            ['name' => 'Dina Larasati', 'password' => $password]
        );
        $budi = User::updateOrCreate(
            ['email' => 'budi@notea.app'],
            ['name' => 'Budi Santoso', 'password' => $password]
        );
        $sari = User::updateOrCreate(
            ['email' => 'sari@notea.app'],
            ['name' => 'Sari Wulandari', 'password' => $password]
        );

        $ws1 = Workspace::updateOrCreate(
            ['slug' => 'studio-karya'],
            [
                'name' => 'Studio Karya',
                'description' => 'Workspace utama tim produk & engineering Notea.',
                'owner_id' => $raka->id,
            ]
        );

        $ws1->members()->syncWithoutDetaching([
            $raka->id => ['role' => 'owner', 'joined_at' => now()],
            $dina->id => ['role' => 'project_manager', 'joined_at' => now()],
            $budi->id => ['role' => 'member', 'joined_at' => now()],
            $sari->id => ['role' => 'member', 'joined_at' => now()],
        ]);

        $ws2 = Workspace::updateOrCreate(
            ['slug' => 'produk-digital'],
            [
                'name' => 'Produk Digital',
                'description' => 'Workspace kolaborasi klien eksternal.',
                'owner_id' => $raka->id,
            ]
        );

        $ws2->members()->syncWithoutDetaching([
            $raka->id => ['role' => 'owner', 'joined_at' => now()],
            $dina->id => ['role' => 'project_manager', 'joined_at' => now()],
            $budi->id => ['role' => 'member', 'joined_at' => now()],
        ]);

        $proj1 = Project::updateOrCreate(
            ['workspace_id' => $ws1->id, 'key' => 'ZNZ'],
            [
                'name' => 'Notea Platform v1',
                'description' => 'Platform manajemen proyek multi-workspace dengan Kanban real-time dan kontrol RBAC.',
                'color' => '#6366f1',
                'status' => 'active',
                'created_by' => $raka->id,
            ]
        );

        $proj1->members()->syncWithoutDetaching([
            $raka->id => ['role' => 'manager'],
            $dina->id => ['role' => 'manager'],
            $budi->id => ['role' => 'member'],
            $sari->id => ['role' => 'member'],
        ]);

        $board = Board::firstOrCreate(
            ['project_id' => $proj1->id, 'is_default' => true],
            ['name' => 'Default Board']
        );

        $colDefs = [
            ['name' => 'Backlog', 'color' => '#64748b', 'position' => 0],
            ['name' => 'To Do', 'color' => '#3b82f6', 'position' => 1],
            ['name' => 'In Progress', 'color' => '#f59e0b', 'position' => 2],
            ['name' => 'Review', 'color' => '#a855f7', 'position' => 3],
            ['name' => 'Done', 'color' => '#10b981', 'position' => 4],
        ];

        $columns = [];
        foreach ($colDefs as $def) {
            $columns[$def['name']] = Column::firstOrCreate(
                ['board_id' => $board->id, 'name' => $def['name']],
                ['color' => $def['color'], 'position' => $def['position']]
            );
        }

        $lblFe = Label::firstOrCreate(['workspace_id' => $ws1->id, 'name' => 'Frontend'], ['color' => '#3b82f6']);
        $lblBe = Label::firstOrCreate(['workspace_id' => $ws1->id, 'name' => 'Backend'], ['color' => '#10b981']);
        $lblUi = Label::firstOrCreate(['workspace_id' => $ws1->id, 'name' => 'Design'], ['color' => '#ec4899']);
        $lblDb = Label::firstOrCreate(['workspace_id' => $ws1->id, 'name' => 'Database'], ['color' => '#f59e0b']);
        $lblSec = Label::firstOrCreate(['workspace_id' => $ws1->id, 'name' => 'Security'], ['color' => '#ef4444']);

        $taskSeeds = [
            [
                'num' => 101,
                'col' => 'Done',
                'title' => 'Rancang skema 22 tabel relasional & pivot workspace_members',
                'desc' => 'Pisahkan keanggotaan workspace dan role ke tabel relasi agar multi-tenancy dan query RBAC aman.',
                'priority' => 'high',
                'due' => '2026-12-24',
                'assignees' => [$raka->id, $budi->id],
                'labels' => [$lblDb->id, $lblBe->id],
                'subtasks' => [['Tabel workspaces & workspace_members', true], ['Index tasks(column_id, position)', true]],
            ],
            [
                'num' => 102,
                'col' => 'In Progress',
                'title' => 'Implementasi Kanban drag-and-drop dengan dnd-kit',
                'desc' => 'Dukung perpindahan kartu antar kolom secara mulus termasuk sinkronisasi ke backend Laravel.',
                'priority' => 'urgent',
                'due' => '2026-12-30',
                'assignees' => [$raka->id, $sari->id],
                'labels' => [$lblFe->id, $lblUi->id],
                'subtasks' => [['DragOverlay kartu aktif', true], ['Sync PATCH /tasks/{id}/move', false]],
            ],
            [
                'num' => 103,
                'col' => 'To Do',
                'title' => 'Integrasi auth API Laravel Sanctum ke React',
                'desc' => 'Buat form login/register yang menyimpan token Sanctum dan memuat workspace milik user.',
                'priority' => 'high',
                'due' => '2027-01-02',
                'assignees' => [$budi->id],
                'labels' => [$lblBe->id, $lblSec->id],
                'subtasks' => [['Endpoint auth/login & auth/me', true], ['Guard halaman frontend', false]],
            ],
            [
                'num' => 104,
                'col' => 'Review',
                'title' => 'Drawer detail task & tab diskusi @mention',
                'desc' => 'Panel samping untuk mengedit deskripsi, checklist subtask, prioritas, label, dan komentar.',
                'priority' => 'medium',
                'due' => '2026-12-28',
                'assignees' => [$sari->id, $dina->id],
                'labels' => [$lblUi->id, $lblFe->id],
                'subtasks' => [['Dark theme & kontras badge priority', true]],
            ],
            [
                'num' => 105,
                'col' => 'Backlog',
                'title' => 'Integrasi broadcast real-time Laravel Reverb + Echo',
                'desc' => 'Kirim event TaskMoved dan CommentAdded ke channel privat project agar board selalu sinkron.',
                'priority' => 'medium',
                'due' => '2027-01-10',
                'assignees' => [$budi->id],
                'labels' => [$lblBe->id],
                'subtasks' => [],
            ],
        ];

        foreach ($taskSeeds as $idx => $item) {
            $col = $columns[$item['col']];
            $task = Task::updateOrCreate(
                ['project_id' => $proj1->id, 'task_number' => $item['num']],
                [
                    'board_id' => $board->id,
                    'column_id' => $col->id,
                    'title' => $item['title'],
                    'description' => $item['desc'],
                    'priority' => $item['priority'],
                    'status' => strtolower(str_replace(' ', '_', $col->name)),
                    'start_date' => '2026-12-24',
                    'due_date' => $item['due'],
                    'position' => $idx,
                    'created_by' => $raka->id,
                ]
            );

            $task->assignees()->syncWithoutDetaching($item['assignees']);
            $task->labels()->syncWithoutDetaching($item['labels']);

            foreach ($item['subtasks'] as $sIdx => [$sTitle, $isDone]) {
                Subtask::firstOrCreate(
                    ['task_id' => $task->id, 'title' => $sTitle],
                    [
                        'is_completed' => $isDone,
                        'position' => $sIdx,
                        'completed_by' => $isDone ? $raka->id : null,
                        'completed_at' => $isDone ? now() : null,
                    ]
                );
            }

            if ($item['num'] === 104 && $task->comments()->count() === 0) {
                Comment::create([
                    'task_id' => $task->id,
                    'user_id' => $dina->id,
                    'body' => '@Sari tampilan checklist-nya sudah rapi dan mudah dibaca.',
                    'mentions' => [$sari->id],
                ]);
            }
        }

        if (Activity::where('workspace_id', $ws1->id)->count() === 0) {
            Activity::create([
                'workspace_id' => $ws1->id,
                'project_id' => $proj1->id,
                'actor_id' => $raka->id,
                'action' => 'membuat workspace Studio Karya',
                'created_at' => now()->subHours(5),
            ]);
            Activity::create([
                'workspace_id' => $ws1->id,
                'project_id' => $proj1->id,
                'actor_id' => $budi->id,
                'action' => 'menyelesaikan migration 22 tabel',
                'created_at' => now()->subHours(2),
            ]);
        }

        if (AppNotification::where('user_id', $raka->id)->count() === 0) {
            AppNotification::create([
                'workspace_id' => $ws1->id,
                'user_id' => $raka->id,
                'type' => 'task_assigned',
                'title' => 'Task baru ditugaskan',
                'body' => 'Dina menugaskan kamu pada ZNZ-102 (Kanban drag-and-drop).',
                'created_at' => now()->subMinutes(20),
            ]);
        }
    }
}
