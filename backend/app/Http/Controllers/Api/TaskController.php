<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Column;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    public function board(Request $request, Project $project): JsonResponse
    {
        $this->authorizeMember($request, $project);

        $board = $project->boards()
            ->where('is_default', true)
            ->with([
                'columns' => fn ($q) => $q->orderBy('position'),
                'columns.tasks' => fn ($q) => $q->orderBy('position')
                    ->with(['assignees:id,name,email,avatar_url', 'labels', 'subtasks', 'comments.author:id,name']),
            ])
            ->firstOrFail();

        return response()->json([
            'project' => $project,
            'board' => $board,
        ]);
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $this->authorizeMember($request, $project);

        $data = $request->validate([
            'column_id' => ['required', 'exists:columns,id'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority' => ['nullable', 'in:low,medium,high,urgent'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
        ]);

        $column = Column::with('board')->findOrFail($data['column_id']);
        abort_unless($column->board->project_id === $project->id, 422, 'Kolom tidak sesuai dengan project.');

        $nextNumber = (int) ($project->tasks()->withTrashed()->max('task_number') ?? 0) + 1;
        $position = (int) ($column->tasks()->max('position') ?? -1) + 1;

        $task = Task::create([
            'project_id' => $project->id,
            'board_id' => $column->board_id,
            'column_id' => $column->id,
            'task_number' => $nextNumber,
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'priority' => $data['priority'] ?? 'medium',
            'status' => strtolower(str_replace(' ', '_', $column->name)),
            'start_date' => $data['start_date'] ?? null,
            'due_date' => $data['due_date'] ?? null,
            'position' => $position,
            'created_by' => $request->user()->id,
        ]);

        $task->assignees()->syncWithoutDetaching([$request->user()->id]);

        Activity::create([
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'actor_id' => $request->user()->id,
            'action' => 'membuat task baru',
            'metadata' => ['task_key' => $project->key . '-' . $task->task_number],
            'created_at' => now(),
        ]);

        return response()->json(['data' => $task->load(['assignees:id,name,email', 'labels', 'subtasks'])], 201);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $this->authorizeMember($request, $task->project);

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority' => ['sometimes', 'in:low,medium,high,urgent'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'assignee_ids' => ['sometimes', 'array'],
            'assignee_ids.*' => ['integer', 'exists:users,id'],
            'label_ids' => ['sometimes', 'array'],
            'label_ids.*' => ['integer', 'exists:labels,id'],
        ]);

        $task->update(collect($data)->except(['assignee_ids', 'label_ids'])->toArray());

        if (array_key_exists('assignee_ids', $data)) {
            $task->assignees()->sync($data['assignee_ids']);
        }

        if (array_key_exists('label_ids', $data)) {
            $task->labels()->sync($data['label_ids']);
        }

        return response()->json(['data' => $task->load(['assignees:id,name,email', 'labels', 'subtasks'])]);
    }

    public function move(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $this->authorizeMember($request, $project);

        $data = $request->validate([
            'column_id' => ['required', 'exists:columns,id'],
            'position' => ['nullable', 'integer', 'min:0'],
        ]);

        $targetColumn = Column::with('board')->findOrFail($data['column_id']);
        abort_unless($targetColumn->board->project_id === $project->id, 422, 'Kolom tujuan berbeda project.');

        $task->update([
            'column_id' => $targetColumn->id,
            'position' => $data['position'] ?? 0,
            'status' => strtolower(str_replace(' ', '_', $targetColumn->name)),
        ]);

        Activity::create([
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'actor_id' => $request->user()->id,
            'action' => 'memindahkan ke ' . $targetColumn->name,
            'metadata' => ['column_id' => $targetColumn->id],
            'created_at' => now(),
        ]);

        return response()->json(['data' => $task]);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $role = $project->workspace->roleFor($request->user());
        abort_unless(
            in_array($role, ['owner', 'project_manager'], true) || $task->created_by === $request->user()->id,
            403,
            'Kamu tidak memiliki izin untuk menghapus task ini.'
        );

        $task->delete();

        return response()->json(['message' => 'Task berhasil dihapus.']);
    }

    public function storeComment(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $this->authorizeMember($request, $project);

        $data = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
            'parent_id' => ['nullable', 'exists:comments,id'],
            'mentions' => ['nullable', 'array'],
        ]);

        $comment = Comment::create([
            'task_id' => $task->id,
            'user_id' => $request->user()->id,
            'parent_id' => $data['parent_id'] ?? null,
            'body' => $data['body'],
            'mentions' => $data['mentions'] ?? [],
        ]);

        Activity::create([
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'actor_id' => $request->user()->id,
            'action' => 'berkomentar pada task',
            'metadata' => ['comment_id' => $comment->id],
            'created_at' => now(),
        ]);

        return response()->json(['data' => $comment->load('author:id,name,email')], 201);
    }

    private function authorizeMember(Request $request, Project $project): void
    {
        $isMember = $project->workspace
            ->members()
            ->where('users.id', $request->user()->id)
            ->exists();

        abort_unless($isMember, 403, 'Akses ditolak: kamu bukan anggota workspace project ini.');
    }
}
