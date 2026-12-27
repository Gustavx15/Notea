<?php

namespace App\Http\Controllers\Api;

use App\Events\TaskBoardUpdated;
use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\AuditLog;
use App\Models\Board;
use App\Models\Column;
use App\Models\Dependency;
use App\Models\Label;
use App\Models\Project;
use App\Models\Sprint;
use App\Models\Task;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlanningController extends Controller
{
    // --- Multi-Board ---
    public function boards(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        return response()->json(['data' => $project->boards()->orderByDesc('is_default')->orderBy('id')->get()]);
    }

    public function storeBoard(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate(['name' => ['required', 'string', 'max:100']]);

        $board = Board::create([
            'project_id' => $project->id,
            'name' => $data['name'],
            'is_default' => false,
        ]);

        foreach ([
            ['name' => 'Backlog', 'color' => '#64748b'],
            ['name' => 'To Do', 'color' => '#3b82f6'],
            ['name' => 'In Progress', 'color' => '#f59e0b'],
            ['name' => 'Done', 'color' => '#10b981'],
        ] as $idx => $col) {
            Column::create([
                'board_id' => $board->id,
                'name' => $col['name'],
                'color' => $col['color'],
                'position' => $idx,
            ]);
        }

        return response()->json(['data' => $board->load('columns')], 201);
    }

    // --- Custom Columns & WIP Limit ---
    public function storeColumn(Request $request, Board $board): JsonResponse
    {
        $project = $board->project;
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'color' => ['nullable', 'string', 'max:20'],
            'wip_limit' => ['nullable', 'integer', 'min:1', 'max:999'],
        ]);

        $position = (int) ($board->columns()->max('position') ?? -1) + 1;
        $column = Column::create([
            'board_id' => $board->id,
            'name' => $data['name'],
            'color' => $data['color'] ?? '#64748b',
            'position' => $position,
            'wip_limit' => $data['wip_limit'] ?? null,
        ]);

        $this->broadcastBoard($project->id, 'column.created');
        return response()->json(['data' => $column], 201);
    }

    public function updateColumn(Request $request, Column $column): JsonResponse
    {
        $project = $column->board->project;
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'color' => ['sometimes', 'string', 'max:20'],
            'wip_limit' => ['nullable', 'integer', 'min:1', 'max:999'],
            'position' => ['sometimes', 'integer', 'min:0'],
        ]);

        $column->update($data);
        $this->broadcastBoard($project->id, 'column.updated');
        return response()->json(['data' => $column]);
    }

    public function destroyColumn(Request $request, Column $column): JsonResponse
    {
        $board = $column->board;
        $project = $board->project;
        $this->authorizeProjectManager($request, $project);

        abort_if($board->columns()->count() <= 1, 422, 'Minimal harus tersisa satu kolom di board.');
        abort_if($column->tasks()->count() > 0, 422, 'Pindahkan semua task dari kolom ini sebelum menghapus.');

        $column->delete();
        $this->broadcastBoard($project->id, 'column.deleted');
        return response()->json(['message' => 'Kolom dihapus.']);
    }

    // --- Labels CRUD ---
    public function storeLabel(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'color' => ['required', 'string', 'max:20'],
        ]);

        $label = Label::create([
            'workspace_id' => $workspace->id,
            'name' => $data['name'],
            'color' => $data['color'],
        ]);

        return response()->json(['data' => $label], 201);
    }

    public function updateLabel(Request $request, Label $label): JsonResponse
    {
        $workspace = Workspace::findOrFail($label->workspace_id);
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:50'],
            'color' => ['sometimes', 'string', 'max:20'],
        ]);

        $label->update($data);
        return response()->json(['data' => $label]);
    }

    public function destroyLabel(Request $request, Label $label): JsonResponse
    {
        $workspace = Workspace::findOrFail($label->workspace_id);
        $this->authorizeWorkspaceManager($request, $workspace);
        $label->delete();
        return response()->json(['message' => 'Label dihapus.']);
    }

    // --- Sprints ---
    public function sprints(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $sprints = Sprint::where('project_id', $project->id)
            ->orderByRaw("FIELD(status, 'active', 'planned', 'completed')")
            ->latest()
            ->get();

        return response()->json(['data' => $sprints]);
    }

    public function storeSprint(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'goal' => ['nullable', 'string', 'max:500'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
        ]);

        $sprint = Sprint::create([
            'project_id' => $project->id,
            'name' => $data['name'],
            'goal' => $data['goal'] ?? null,
            'status' => 'planned',
            'start_date' => $data['start_date'] ?? null,
            'end_date' => $data['end_date'] ?? null,
        ]);

        return response()->json(['data' => $sprint], 201);
    }

    public function updateSprint(Request $request, Sprint $sprint): JsonResponse
    {
        $project = $sprint->project;
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'goal' => ['nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'in:planned,active,completed'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
        ]);

        if (($data['status'] ?? null) === 'active') {
            Sprint::where('project_id', $project->id)
                ->where('id', '!=', $sprint->id)
                ->where('status', 'active')
                ->update(['status' => 'planned']);
        }

        $sprint->update($data);
        $this->broadcastBoard($project->id, 'sprint.updated');
        return response()->json(['data' => $sprint]);
    }

    public function destroySprint(Request $request, Sprint $sprint): JsonResponse
    {
        $project = $sprint->project;
        $this->authorizeProjectManager($request, $project);
        $sprint->delete();
        $this->broadcastBoard($project->id, 'sprint.deleted');
        return response()->json(['message' => 'Sprint dihapus.']);
    }

    // --- Task Dependencies ---
    public function dependencies(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $deps = Dependency::where('task_id', $task->id)
            ->with('dependsOn:id,task_number,title,project_id')
            ->get()
            ->map(fn (Dependency $d) => [
                'id' => $d->id,
                'task_id' => $d->task_id,
                'depends_on_task_id' => $d->depends_on_task_id,
                'type' => $d->type,
                'target_key' => $task->project->key . '-' . ($d->dependsOn?->task_number ?? $d->depends_on_task_id),
                'target_title' => $d->dependsOn?->title ?? 'Task',
            ]);

        return response()->json(['data' => $deps]);
    }

    public function storeDependency(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $data = $request->validate([
            'depends_on_task_id' => ['required', 'integer', 'exists:tasks,id'],
            'type' => ['required', 'in:blocks,relates_to'],
        ]);

        abort_if((int) $data['depends_on_task_id'] === (int) $task->id, 422, 'Task tidak bisa bergantung pada dirinya sendiri.');

        $target = Task::findOrFail($data['depends_on_task_id']);
        abort_unless($target->project_id === $task->project_id, 422, 'Relasi task harus dalam project yang sama.');

        $dep = Dependency::firstOrCreate([
            'task_id' => $task->id,
            'depends_on_task_id' => $target->id,
        ], [
            'type' => $data['type'],
        ]);

        return response()->json([
            'data' => [
                'id' => $dep->id,
                'task_id' => $dep->task_id,
                'depends_on_task_id' => $dep->depends_on_task_id,
                'type' => $dep->type,
                'target_key' => $task->project->key . '-' . $target->task_number,
                'target_title' => $target->title,
            ],
        ], 201);
    }

    public function destroyDependency(Request $request, Dependency $dependency): JsonResponse
    {
        $this->authorizeProjectMember($request, $dependency->task->project);
        $dependency->delete();
        return response()->json(['message' => 'Dependency dihapus.']);
    }

    // --- Archive / Trash ---
    public function trashedTasks(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $items = Task::onlyTrashed()
            ->where('project_id', $project->id)
            ->latest('deleted_at')
            ->get()
            ->map(fn (Task $t) => [
                'id' => $t->id,
                'task_key' => $project->key . '-' . $t->task_number,
                'title' => $t->title,
                'priority' => $t->priority,
                'issue_type' => $t->issue_type,
                'deleted_at' => optional($t->deleted_at)->toIso8601String(),
            ]);

        return response()->json(['data' => $items]);
    }

    public function restoreTask(Request $request, int $taskId): JsonResponse
    {
        $task = Task::onlyTrashed()->findOrFail($taskId);
        $project = $task->project;
        $this->authorizeProjectManager($request, $project);

        $task->restore();
        AuditLog::create([
            'workspace_id' => $project->workspace_id,
            'actor_id' => $request->user()->id,
            'event' => 'task.restored',
            'target_type' => 'task',
            'target_id' => $task->id,
            'ip_address' => $request->ip(),
            'created_at' => now(),
        ]);
        Activity::create([
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'actor_id' => $request->user()->id,
            'action' => 'memulihkan task dari arsip',
            'created_at' => now(),
        ]);

        $this->broadcastBoard($project->id, 'task.restored', ['task_id' => $task->id]);
        return response()->json(['message' => 'Task dipulihkan.']);
    }

    public function forceDeleteTask(Request $request, int $taskId): JsonResponse
    {
        $task = Task::onlyTrashed()->findOrFail($taskId);
        $project = $task->project;
        $this->authorizeProjectManager($request, $project);
        $task->forceDelete();

        AuditLog::create([
            'workspace_id' => $project->workspace_id,
            'actor_id' => $request->user()->id,
            'event' => 'task.force_deleted',
            'target_type' => 'task',
            'target_id' => $taskId,
            'ip_address' => $request->ip(),
            'created_at' => now(),
        ]);

        return response()->json(['message' => 'Task dihapus permanen.']);
    }

    private function broadcastBoard(int $projectId, string $eventType, array $payload = []): void
    {
        try {
            broadcast(new TaskBoardUpdated($projectId, $eventType, $payload));
        } catch (\Throwable) {
        }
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

    private function authorizeWorkspaceManager(Request $request, Workspace $workspace): void
    {
        $role = $workspace->roleFor($request->user());
        abort_unless(in_array($role, ['owner', 'project_manager'], true), 403, 'Hanya Owner atau Project Manager yang diizinkan.');
    }
}
