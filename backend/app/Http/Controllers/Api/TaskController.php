<?php

namespace App\Http\Controllers\Api;

use App\Events\TaskBoardUpdated;
use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\AppNotification;
use App\Models\Column;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Subtask;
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

        $this->broadcastBoard($project->id, 'task.created', ['task_id' => $task->id]);

        return response()->json(['data' => $task->load(['assignees:id,name,email', 'labels', 'subtasks'])], 201);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $this->authorizeMember($request, $project);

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

        $oldAssignees = $task->assignees()->pluck('users.id')->all();
        $task->update(collect($data)->except(['assignee_ids', 'label_ids'])->toArray());

        if (array_key_exists('assignee_ids', $data)) {
            $task->assignees()->sync($data['assignee_ids']);
            $added = array_diff($data['assignee_ids'], $oldAssignees);
            foreach ($added as $userId) {
                if ((int) $userId !== (int) $request->user()->id) {
                    AppNotification::create([
                        'workspace_id' => $project->workspace_id,
                        'user_id' => $userId,
                        'type' => 'task_assigned',
                        'title' => 'Task baru ditugaskan',
                        'body' => $request->user()->name . ' menugaskan kamu pada ' . $project->key . '-' . $task->task_number . ' (' . $task->title . ').',
                        'data' => ['task_id' => $task->id],
                        'created_at' => now(),
                    ]);
                }
            }
        }

        if (array_key_exists('label_ids', $data)) {
            $task->labels()->sync($data['label_ids']);
        }

        $this->broadcastBoard($project->id, 'task.updated', ['task_id' => $task->id]);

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

        $this->broadcastBoard($project->id, 'task.moved', [
            'task_id' => $task->id,
            'column_id' => $targetColumn->id,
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

        $taskId = $task->id;
        $task->delete();

        $this->broadcastBoard($project->id, 'task.deleted', ['task_id' => $taskId]);

        return response()->json(['message' => 'Task berhasil dihapus.']);
    }

    public function storeSubtask(Request $request, Task $task): JsonResponse
    {
        $this->authorizeMember($request, $task->project);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
        ]);

        $position = (int) ($task->subtasks()->max('position') ?? -1) + 1;
        $subtask = Subtask::create([
            'task_id' => $task->id,
            'title' => $data['title'],
            'is_completed' => false,
            'position' => $position,
        ]);

        $this->broadcastBoard($task->project_id, 'subtask.created', ['task_id' => $task->id]);

        return response()->json(['data' => $subtask], 201);
    }

    public function toggleSubtask(Request $request, Subtask $subtask): JsonResponse
    {
        $this->authorizeMember($request, $subtask->task->project);

        $next = ! $subtask->is_completed;
        $subtask->update([
            'is_completed' => $next,
            'completed_by' => $next ? $request->user()->id : null,
            'completed_at' => $next ? now() : null,
        ]);

        $this->broadcastBoard($subtask->task->project_id, 'subtask.toggled', ['task_id' => $subtask->task_id]);

        return response()->json(['data' => $subtask]);
    }

    public function destroySubtask(Request $request, Subtask $subtask): JsonResponse
    {
        $projectId = $subtask->task->project_id;
        $this->authorizeMember($request, $subtask->task->project);
        $subtask->delete();

        $this->broadcastBoard($projectId, 'subtask.deleted', ['task_id' => $subtask->task_id]);

        return response()->json(['message' => 'Subtask dihapus.']);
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

        foreach ($task->assignees()->pluck('users.id') as $assigneeId) {
            if ((int) $assigneeId !== (int) $request->user()->id) {
                AppNotification::create([
                    'workspace_id' => $project->workspace_id,
                    'user_id' => $assigneeId,
                    'type' => 'comment_added',
                    'title' => 'Komentar baru di ' . $project->key . '-' . $task->task_number,
                    'body' => $request->user()->name . ': ' . mb_strimwidth($data['body'], 0, 90, '...'),
                    'data' => ['task_id' => $task->id, 'comment_id' => $comment->id],
                    'created_at' => now(),
                ]);
            }
        }

        $this->broadcastBoard($project->id, 'comment.added', ['task_id' => $task->id]);

        return response()->json(['data' => $comment->load('author:id,name,email')], 201);
    }

    private function broadcastBoard(int $projectId, string $eventType, array $payload = []): void
    {
        try {
            broadcast(new TaskBoardUpdated($projectId, $eventType, $payload));
        } catch (\Throwable) {
            // Jangan gagalkan request API jika server Reverb sedang offline
        }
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
