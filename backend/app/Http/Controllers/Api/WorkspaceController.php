<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\Board;
use App\Models\Column;
use App\Models\Project;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkspaceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $workspaces = $request->user()
            ->workspaces()
            ->withCount(['members', 'projects'])
            ->get();

        return response()->json(['data' => $workspaces]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $workspace = DB::transaction(function () use ($request, $data) {
            $slug = Str::slug($data['name']) . '-' . Str::lower(Str::random(5));

            $ws = Workspace::create([
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'owner_id' => $request->user()->id,
            ]);

            $ws->members()->attach($request->user()->id, [
                'role' => 'owner',
                'joined_at' => now(),
            ]);

            return $ws->loadCount(['members', 'projects']);
        });

        return response()->json(['data' => $workspace], 201);
    }

    public function projects(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);

        $projects = $workspace->projects()
            ->withCount('tasks')
            ->latest()
            ->get();

        return response()->json(['data' => $projects]);
    }

    public function storeProject(Request $request, Workspace $workspace): JsonResponse
    {
        $role = $workspace->roleFor($request->user());
        abort_unless(
            in_array($role, ['owner', 'project_manager'], true),
            403,
            'Hanya Owner atau Project Manager yang bisa membuat project.'
        );

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'key' => ['required', 'string', 'max:10', 'alpha_num'],
            'description' => ['nullable', 'string', 'max:500'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $project = DB::transaction(function () use ($request, $workspace, $data) {
            $proj = Project::create([
                'workspace_id' => $workspace->id,
                'name' => $data['name'],
                'key' => Str::upper($data['key']),
                'description' => $data['description'] ?? null,
                'color' => $data['color'] ?? '#6366f1',
                'created_by' => $request->user()->id,
            ]);

            $proj->members()->attach($request->user()->id, ['role' => 'manager']);

            $board = Board::create([
                'project_id' => $proj->id,
                'name' => 'Default Board',
                'is_default' => true,
            ]);

            $defaultColumns = [
                ['name' => 'Backlog', 'color' => '#64748b', 'position' => 0],
                ['name' => 'To Do', 'color' => '#3b82f6', 'position' => 1],
                ['name' => 'In Progress', 'color' => '#f59e0b', 'position' => 2],
                ['name' => 'Review', 'color' => '#a855f7', 'position' => 3],
                ['name' => 'Done', 'color' => '#10b981', 'position' => 4],
            ];

            foreach ($defaultColumns as $col) {
                Column::create([
                    'board_id' => $board->id,
                    ...$col,
                ]);
            }

            return $proj->load('boards.columns');
        });

        return response()->json(['data' => $project], 201);
    }

    public function members(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);

        $members = $workspace->members()
            ->select('users.id', 'users.name', 'users.email', 'users.avatar_url')
            ->get()
            ->map(fn ($user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'avatar_url' => $user->avatar_url,
                'role' => $user->pivot->role,
            ]);

        return response()->json(['data' => $members]);
    }

    public function labels(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);

        $labels = $workspace->labels()
            ->select('id', 'name', 'color', 'project_id')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $labels]);
    }

    public function activities(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);

        $activities = $workspace->activities()
            ->with(['actor:id,name,email', 'task:id,task_number,project_id', 'task.project:id,key'])
            ->limit(25)
            ->get()
            ->map(function ($activity) {
                $taskKey = null;
                if ($activity->task && $activity->task->project) {
                    $taskKey = $activity->task->project->key . '-' . $activity->task->task_number;
                } elseif (isset($activity->metadata['task_key'])) {
                    $taskKey = $activity->metadata['task_key'];
                }

                return [
                    'id' => $activity->id,
                    'actor_id' => $activity->actor_id,
                    'actor_name' => $activity->actor?->name ?? 'User',
                    'action' => $activity->action,
                    'task_key' => $taskKey,
                    'created_at' => optional($activity->created_at)->toIso8601String(),
                ];
            });

        return response()->json(['data' => $activities]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $notifications = AppNotification::where('user_id', $request->user()->id)
            ->latest('created_at')
            ->limit(30)
            ->get();

        return response()->json(['data' => $notifications]);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        AppNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['message' => 'Semua notifikasi ditandai dibaca.']);
    }

    private function authorizeWorkspaceMember(Request $request, Workspace $workspace): void
    {
        abort_unless(
            $workspace->members()->where('users.id', $request->user()->id)->exists(),
            403,
            'Kamu bukan anggota workspace ini.'
        );
    }
}
