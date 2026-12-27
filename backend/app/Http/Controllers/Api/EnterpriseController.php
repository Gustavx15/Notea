<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Board;
use App\Models\Column;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Release;
use App\Models\Sprint;
use App\Models\Subtask;
use App\Models\Task;
use App\Models\TimeEntry;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class EnterpriseController extends Controller
{
    // === PILLAR 1: Task Depth (Pin, Watch, Approval, Reactions, Checklist Templates) ===
    public function togglePin(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $next = ! (bool) $task->is_pinned;
        $task->update(['is_pinned' => $next]);

        return response()->json(['is_pinned' => $next]);
    }

    public function toggleWatch(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $exists = DB::table('task_watchers')
            ->where('task_id', $task->id)
            ->where('user_id', $request->user()->id)
            ->exists();

        if ($exists) {
            DB::table('task_watchers')
                ->where('task_id', $task->id)
                ->where('user_id', $request->user()->id)
                ->delete();
        } else {
            DB::table('task_watchers')->insert([
                'task_id' => $task->id,
                'user_id' => $request->user()->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return response()->json(['watching' => ! $exists]);
    }

    public function setApproval(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $data = $request->validate(['status' => ['required', 'in:pending,approved,changes_requested']]);
        $task->update(['approval_status' => $data['status']]);

        return response()->json(['approval_status' => $data['status']]);
    }

    public function toggleReaction(Request $request, Comment $comment): JsonResponse
    {
        $this->authorizeProjectMember($request, $comment->task->project);
        $data = $request->validate(['emoji' => ['required', 'string', 'max:16']]);
        $where = [
            'comment_id' => $comment->id,
            'user_id' => $request->user()->id,
            'emoji' => $data['emoji'],
        ];
        if (DB::table('comment_reactions')->where($where)->exists()) {
            DB::table('comment_reactions')->where($where)->delete();
            $active = false;
        } else {
            DB::table('comment_reactions')->insert($where + ['created_at' => now(), 'updated_at' => now()]);
            $active = true;
        }

        return response()->json(['active' => $active]);
    }

    public function checklistTemplates(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);
        $rows = DB::table('checklist_templates')->where('workspace_id', $workspace->id)->get()
            ->map(fn ($r) => [
                'id' => $r->id,
                'name' => $r->name,
                'items' => json_decode($r->items, true) ?? [],
            ]);

        return response()->json(['data' => $rows]);
    }

    public function storeChecklistTemplate(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'items' => ['required', 'array', 'min:1'],
        ]);
        $id = DB::table('checklist_templates')->insertGetId([
            'workspace_id' => $workspace->id,
            'name' => $data['name'],
            'items' => json_encode(array_values($data['items'])),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['id' => $id], 201);
    }

    public function applyChecklistTemplate(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $data = $request->validate(['template_id' => ['required', 'integer']]);
        $tpl = DB::table('checklist_templates')
            ->where('id', $data['template_id'])
            ->where('workspace_id', $task->project->workspace_id)
            ->first();
        abort_unless($tpl, 404, 'Template tidak ditemukan.');

        $items = json_decode($tpl->items, true) ?? [];
        $pos = $task->subtasks()->count();
        foreach ($items as $title) {
            if (is_string($title) && trim($title) !== '') {
                Subtask::create([
                    'task_id' => $task->id,
                    'title' => trim($title),
                    'is_completed' => false,
                    'position' => $pos++,
                ]);
            }
        }

        return response()->json(['added' => count($items)]);
    }

    // === PILLAR 2: Agile Velocity, Cycle Time, Standups, Auto Changelog ===
    public function agileMetrics(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $tasks = Task::where('project_id', $project->id)->with('column:id,name')->get();
        $doneTasks = $tasks->filter(fn (Task $t) => $this->isDoneColumnName($t->column?->name));

        $avgCycleDays = $doneTasks->count() > 0
            ? round($doneTasks->avg(fn (Task $t) => max(1, (int) $t->created_at->diffInDays($t->completed_at ?? $t->updated_at))), 1)
            : 0;

        $sprints = Sprint::where('project_id', $project->id)->orderBy('id')->limit(6)->get()
            ->map(function (Sprint $s) use ($tasks) {
                $sTasks = $tasks->where('sprint_id', $s->id);
                $donePts = $sTasks->filter(fn (Task $t) => $this->isDoneColumnName($t->column?->name))->sum('story_points');

                return [
                    'name' => $s->name,
                    'committed' => (int) $sTasks->sum('story_points'),
                    'completed' => (int) $donePts,
                ];
            });

        $cfd = Column::whereIn('board_id', Board::where('project_id', $project->id)->pluck('id'))
            ->orderBy('position')
            ->get()
            ->map(fn (Column $c) => [
                'column' => $c->name,
                'count' => $tasks->where('column_id', $c->id)->count(),
            ]);

        return response()->json([
            'avg_cycle_days' => $avgCycleDays,
            'total_tasks' => $tasks->count(),
            'done_tasks' => $doneTasks->count(),
            'velocity' => $sprints,
            'cfd' => $cfd,
        ]);
    }

    public function autoChangelog(Request $request, Release $release): JsonResponse
    {
        $this->authorizeProjectMember($request, $release->project);
        $tasks = Task::where('project_id', $release->project_id)
            ->where('version_tag', $release->name)
            ->orderBy('task_number')
            ->get();

        $lines = ["## {$release->name}" . ($release->release_date ? " ({$release->release_date->format('Y-m-d')})" : '')];
        if ($release->notes) {
            $lines[] = $release->notes;
        }
        $lines[] = '';
        foreach ($tasks as $t) {
            $key = $release->project->key . '-' . $t->task_number;
            $type = strtoupper($t->issue_type ?? 'task');
            $lines[] = "- **[{$type}]** `{$key}` {$t->title}";
        }
        if ($tasks->isEmpty()) {
            $lines[] = '- Belum ada task yang memakai version tag ini.';
        }

        return response()->json(['markdown' => implode("\n", $lines)]);
    }

    public function standups(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);
        $rows = DB::table('standups')
            ->join('users', 'standups.user_id', '=', 'users.id')
            ->where('standups.workspace_id', $workspace->id)
            ->orderByDesc('standups.entry_date')
            ->orderByDesc('standups.id')
            ->limit(25)
            ->get(['standups.id', 'users.name as user_name', 'standups.yesterday', 'standups.today', 'standups.blockers', 'standups.entry_date']);

        return response()->json(['data' => $rows]);
    }

    public function storeStandup(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);
        $data = $request->validate([
            'yesterday' => ['nullable', 'string', 'max:500'],
            'today' => ['required', 'string', 'max:500'],
            'blockers' => ['nullable', 'string', 'max:500'],
        ]);
        $id = DB::table('standups')->insertGetId([
            'workspace_id' => $workspace->id,
            'user_id' => $request->user()->id,
            'yesterday' => $data['yesterday'] ?? null,
            'today' => $data['today'],
            'blockers' => $data['blockers'] ?? null,
            'entry_date' => now()->toDateString(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['id' => $id], 201);
    }

    // === PILLAR 3: Project Chat, Public Read-Only Board Link, OOO ===
    public function projectChat(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $rows = DB::table('project_messages')
            ->join('users', 'project_messages.user_id', '=', 'users.id')
            ->where('project_messages.project_id', $project->id)
            ->orderByDesc('project_messages.id')
            ->limit(40)
            ->get(['project_messages.id', 'users.name as user_name', 'project_messages.body', 'project_messages.created_at'])
            ->reverse()
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function storeProjectChat(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $data = $request->validate(['body' => ['required', 'string', 'max:1000']]);
        $id = DB::table('project_messages')->insertGetId([
            'project_id' => $project->id,
            'user_id' => $request->user()->id,
            'body' => $data['body'],
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['id' => $id], 201);
    }

    public function createPublicBoardLink(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $token = Str::random(24);
        DB::table('public_board_links')->insert([
            'project_id' => $project->id,
            'token' => $token,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['token' => $token, 'path' => '/api/public/boards/' . $token], 201);
    }

    public function publicBoardShow(string $token): JsonResponse
    {
        $link = DB::table('public_board_links')
            ->where('token', $token)
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->first();
        abort_unless($link, 404, 'Link board publik tidak aktif atau sudah kedaluwarsa.');

        $project = Project::findOrFail($link->project_id);
        $board = Board::where('project_id', $project->id)->first();
        $columns = $board ? Column::where('board_id', $board->id)->orderBy('position')->get(['id', 'name', 'color']) : collect();
        $tasks = Task::where('project_id', $project->id)->get(['id', 'column_id', 'task_number', 'title', 'priority', 'due_date']);

        return response()->json([
            'project' => ['name' => $project->name, 'key' => $project->key],
            'columns' => $columns,
            'tasks' => $tasks,
        ]);
    }

    public function updateAvailability(Request $request): JsonResponse
    {
        $data = $request->validate([
            'status_message' => ['nullable', 'string', 'max:120'],
            'out_of_office_until' => ['nullable', 'date'],
            'preferred_locale' => ['nullable', 'in:id,en'],
        ]);
        $request->user()->update($data);

        return response()->json(['message' => 'Status diperbarui.']);
    }

    // === PILLAR 4: Whiteboard Sticky Notes & Convert to Task ===
    public function whiteboardNotes(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $notes = DB::table('whiteboard_notes')->where('project_id', $project->id)->latest('id')->get();

        return response()->json(['data' => $notes]);
    }

    public function storeWhiteboardNote(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'content' => ['nullable', 'string'],
            'color' => ['nullable', 'string', 'max:24'],
        ]);
        $id = DB::table('whiteboard_notes')->insertGetId([
            'project_id' => $project->id,
            'author_id' => $request->user()->id,
            'title' => $data['title'],
            'content' => $data['content'] ?? '',
            'color' => $data['color'] ?? '#FEF3C7',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['id' => $id], 201);
    }

    public function destroyWhiteboardNote(Request $request, int $noteId): JsonResponse
    {
        $note = DB::table('whiteboard_notes')->where('id', $noteId)->first();
        abort_unless($note, 404);
        $project = Project::findOrFail($note->project_id);
        $this->authorizeProjectMember($request, $project);
        DB::table('whiteboard_notes')->where('id', $noteId)->delete();

        return response()->json(['message' => 'Catatan dihapus.']);
    }

    public function convertNoteToTask(Request $request, int $noteId): JsonResponse
    {
        $note = DB::table('whiteboard_notes')->where('id', $noteId)->first();
        abort_unless($note, 404);
        $project = Project::findOrFail($note->project_id);
        $this->authorizeProjectMember($request, $project);

        $board = Board::where('project_id', $project->id)->first();
        $col = $board ? Column::where('board_id', $board->id)->orderBy('position')->first() : null;
        abort_unless($col, 422, 'Project belum memiliki kolom.');

        $nextNum = ((int) Task::withTrashed()->where('project_id', $project->id)->max('task_number')) + 1;
        $task = Task::create([
            'project_id' => $project->id,
            'board_id' => $board->id,
            'column_id' => $col->id,
            'task_number' => $nextNum,
            'title' => $note->title,
            'description' => $note->content,
            'priority' => 'medium',
            'status' => Str::slug($col->name, '_'),
            'position' => Task::where('column_id', $col->id)->count(),
            'issue_type' => 'task',
        ]);

        return response()->json(['task_key' => $project->key . '-' . $task->task_number], 201);
    }

    // === PILLAR 5: AI Smart Helpers (Local Deterministic Engine — No External Key Needed) ===
    public function aiBreakdown(Request $request): JsonResponse
    {
        $data = $request->validate(['prompt' => ['required', 'string', 'max:500']]);
        $topic = trim($data['prompt']);

        return response()->json([
            'epic_title' => 'Epic: ' . Str::limit($topic, 60),
            'estimated_points' => 13,
            'stories' => [
                ['title' => "Riset & spesifikasi teknis: {$topic}", 'points' => 2],
                ['title' => "Skema database & endpoint API: {$topic}", 'points' => 3],
                ['title' => "Implementasi komponen UI/UX: {$topic}", 'points' => 5],
                ['title' => "QA testing, edge cases & rilis: {$topic}", 'points' => 3],
            ],
        ]);
    }

    public function aiSprintSummary(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $tasks = Task::where('project_id', $project->id)->with('column:id,name')->get();
        $total = $tasks->count();
        $done = $tasks->filter(fn (Task $t) => $this->isDoneColumnName($t->column?->name))->count();
        $urgent = $tasks->where('priority', 'urgent')->count();
        $pct = $total > 0 ? round(($done / $total) * 100) : 0;

        $md = "# Ringkasan Eksekutif: {$project->name}\n\n"
            . "- **Progress Keseluruhan:** {$done}/{$total} task selesai ({$pct}%)\n"
            . "- **Total Story Points:** " . (int) $tasks->sum('story_points') . " pts\n"
            . "- **Item Urgent / Perlu Perhatian:** {$urgent} task\n"
            . "- **Rekomendasi:** Prioritaskan penyelesaian item Urgent dan tinjau bottleneck pada kolom aktif.";

        return response()->json(['summary' => $md]);
    }

    public function aiDuplicateCheck(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $data = $request->validate(['title' => ['required', 'string']]);
        $keywords = collect(explode(' ', strtolower($data['title'])))
            ->filter(fn ($w) => strlen($w) >= 4)
            ->take(4);

        $matches = [];
        if ($keywords->isNotEmpty()) {
            $query = Task::where('project_id', $project->id);
            $query->where(function ($q) use ($keywords) {
                foreach ($keywords as $kw) {
                    $q->orWhere('title', 'like', "%$kw%");
                }
            });
            $matches = $query->limit(5)->get()->map(fn (Task $t) => [
                'task_key' => $project->key . '-' . $t->task_number,
                'title' => $t->title,
            ]);
        }

        return response()->json(['matches' => $matches]);
    }

    // === PILLAR 6: OKR/Goals, Project Budget, Timesheet & Full JSON Export ===
    public function goals(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);

        return response()->json([
            'data' => DB::table('goals')->where('workspace_id', $workspace->id)->latest('id')->get(),
        ]);
    }

    public function storeGoal(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'target_value' => ['required', 'numeric', 'min:1'],
            'current_value' => ['nullable', 'numeric', 'min:0'],
            'unit' => ['nullable', 'string', 'max:24'],
            'due_date' => ['nullable', 'date'],
        ]);
        $id = DB::table('goals')->insertGetId([
            'workspace_id' => $workspace->id,
            'title' => $data['title'],
            'target_value' => $data['target_value'],
            'current_value' => $data['current_value'] ?? 0,
            'unit' => $data['unit'] ?? '%',
            'due_date' => $data['due_date'] ?? null,
            'status' => 'on_track',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['id' => $id], 201);
    }

    public function budgetAndTimesheet(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $budget = DB::table('workspace_budgets')->where('project_id', $project->id)->first();
        $totalMinutes = (int) TimeEntry::whereIn('task_id', Task::where('project_id', $project->id)->pluck('id'))->sum('duration_minutes');
        $billableMinutes = (int) TimeEntry::whereIn('task_id', Task::where('project_id', $project->id)->pluck('id'))
            ->where('is_billable', true)
            ->sum('duration_minutes');

        return response()->json([
            'budget' => $budget ?: ['budget_hours' => 100, 'budget_amount' => 0, 'currency' => 'IDR'],
            'total_hours' => round($totalMinutes / 60, 2),
            'billable_hours' => round($billableMinutes / 60, 2),
        ]);
    }

    public function upsertBudget(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'budget_hours' => ['required', 'numeric', 'min:0'],
            'budget_amount' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'max:8'],
        ]);
        $existingBudget = DB::table('workspace_budgets')->where('project_id', $project->id)->exists();
        $payload = [
            'budget_hours' => $data['budget_hours'],
            'budget_amount' => $data['budget_amount'] ?? 0,
            'currency' => $data['currency'] ?? 'IDR',
            'updated_at' => now(),
        ];
        if ($existingBudget) {
            DB::table('workspace_budgets')->where('project_id', $project->id)->update($payload);
        } else {
            DB::table('workspace_budgets')->insert($payload + [
                'project_id' => $project->id,
                'created_at' => now(),
            ]);
        }

        return response()->json(['message' => 'Budget diperbarui.']);
    }

    public function exportWorkspaceJson(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $projectIds = Project::where('workspace_id', $workspace->id)->pluck('id');

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'workspace' => $workspace->only(['id', 'name', 'slug', 'plan']),
            'projects' => Project::whereIn('id', $projectIds)->get(),
            'tasks' => Task::whereIn('project_id', $projectIds)->get(),
            'goals' => DB::table('goals')->where('workspace_id', $workspace->id)->get(),
        ]);
    }

    // === PILLAR 7: Sessions, API Tokens, Custom Roles, Plan Quotas ===
    public function securitySummary(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);
        $tokens = $request->user()->tokens()->get(['id', 'name', 'last_used_at', 'created_at']);
        $customRoles = DB::table('custom_roles')->where('workspace_id', $workspace->id)->get()
            ->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'permissions' => json_decode($r->permissions, true) ?? []]);

        $plan = strtolower($workspace->plan ?? 'free');
        $limits = match ($plan) {
            'team', 'enterprise' => ['projects' => 100, 'members' => 100],
            'pro' => ['projects' => 25, 'members' => 25],
            default => ['projects' => 5, 'members' => 10],
        };

        return response()->json([
            'tokens' => $tokens,
            'custom_roles' => $customRoles,
            'quota' => [
                'plan' => $workspace->plan ?? 'Free',
                'projects_used' => Project::where('workspace_id', $workspace->id)->count(),
                'projects_limit' => $limits['projects'],
                'members_used' => $workspace->members()->count(),
                'members_limit' => $limits['members'],
            ],
        ]);
    }

    public function createApiToken(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:80']]);
        $token = $request->user()->createToken($data['name'])->plainTextToken;

        return response()->json(['token' => $token, 'name' => $data['name']], 201);
    }

    public function revokeApiToken(Request $request, int $tokenId): JsonResponse
    {
        $request->user()->tokens()->where('id', $tokenId)->delete();

        return response()->json(['message' => 'Token dicabut.']);
    }

    public function storeCustomRole(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'permissions' => ['required', 'array'],
        ]);
        $id = DB::table('custom_roles')->insertGetId([
            'workspace_id' => $workspace->id,
            'name' => $data['name'],
            'permissions' => json_encode($data['permissions']),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['id' => $id], 201);
    }

    private function authorizeProjectMember(Request $request, Project $project): void
    {
        abort_unless(
            $project->workspace->members()->where('users.id', $request->user()->id)->exists(),
            403,
            'Akses ditolak.'
        );
    }

    private function authorizeProjectManager(Request $request, Project $project): void
    {
        $role = $project->workspace->roleFor($request->user());
        abort_unless(in_array($role, ['owner', 'project_manager'], true), 403, 'Hanya Owner atau Project Manager yang diizinkan.');
    }

    private function authorizeWorkspaceMember(Request $request, Workspace $workspace): void
    {
        abort_unless(
            $workspace->members()->where('users.id', $request->user()->id)->exists(),
            403,
            'Akses ditolak.'
        );
    }

    private function authorizeWorkspaceManager(Request $request, Workspace $workspace): void
    {
        $role = $workspace->roleFor($request->user());
        abort_unless(in_array($role, ['owner', 'project_manager'], true), 403, 'Hanya Owner atau Project Manager yang diizinkan.');
    }

    private function isDoneColumnName(?string $name): bool
    {
        $normalized = strtolower(trim($name ?? ''));
        if ($normalized === '') {
            return false;
        }

        return in_array($normalized, ['done', 'completed', 'selesai', 'shipped', 'closed', 'published', 'handoff'], true);
    }
}
