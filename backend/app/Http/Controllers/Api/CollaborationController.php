<?php

namespace App\Http\Controllers\Api;

use App\Events\TaskBoardUpdated;
use App\Http\Controllers\Controller;
use App\Models\Attachment;
use App\Models\Comment;
use App\Models\Milestone;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CollaborationController extends Controller
{
    // --- Milestones ---
    public function milestones(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        return response()->json([
            'data' => Milestone::where('project_id', $project->id)
                ->orderBy('due_date')
                ->get(),
        ]);
    }

    public function storeMilestone(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'due_date' => ['nullable', 'date'],
        ]);

        $milestone = Milestone::create([
            'project_id' => $project->id,
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'due_date' => $data['due_date'] ?? null,
            'status' => 'pending',
        ]);

        return response()->json(['data' => $milestone], 201);
    }

    public function updateMilestone(Request $request, Milestone $milestone): JsonResponse
    {
        $this->authorizeProjectManager($request, $milestone->project);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'due_date' => ['nullable', 'date'],
            'status' => ['sometimes', 'in:pending,reached'],
        ]);

        $milestone->update($data);
        return response()->json(['data' => $milestone]);
    }

    public function destroyMilestone(Request $request, Milestone $milestone): JsonResponse
    {
        $this->authorizeProjectManager($request, $milestone->project);
        $milestone->delete();
        return response()->json(['message' => 'Milestone dihapus.']);
    }

    // --- Project File Hub ---
    public function projectAttachments(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $items = Attachment::where('project_id', $project->id)
            ->with(['uploader:id,name', 'task:id,task_number,title'])
            ->latest()
            ->get()
            ->map(fn (Attachment $a) => [
                'id' => $a->id,
                'task_id' => $a->task_id,
                'task_key' => $a->task ? ($project->key . '-' . $a->task->task_number) : null,
                'task_title' => $a->task?->title,
                'file_name' => $a->file_name,
                'mime_type' => $a->mime_type,
                'file_size' => $a->file_size,
                'uploaded_by' => $a->uploader?->name ?? 'User',
                'created_at' => optional($a->created_at)->toIso8601String(),
            ]);

        return response()->json(['data' => $items]);
    }

    // --- Edit & Delete Comment ---
    public function updateComment(Request $request, Comment $comment): JsonResponse
    {
        abort_unless((int) $comment->user_id === (int) $request->user()->id, 403, 'Hanya penulis komentar yang bisa mengedit.');
        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);
        $comment->update(['body' => $data['body']]);

        $this->broadcastBoard($comment->task->project_id, 'comment.updated');
        return response()->json(['data' => $comment->load('author:id,name,email')]);
    }

    public function destroyComment(Request $request, Comment $comment): JsonResponse
    {
        $project = $comment->task->project;
        $role = $project->workspace->roleFor($request->user());
        abort_unless(
            (int) $comment->user_id === (int) $request->user()->id || in_array($role, ['owner', 'project_manager'], true),
            403,
            'Tidak memiliki izin menghapus komentar ini.'
        );

        $comment->delete();
        $this->broadcastBoard($project->id, 'comment.deleted');
        return response()->json(['message' => 'Komentar dihapus.']);
    }

    private function broadcastBoard(int $projectId, string $eventType): void
    {
        try {
            broadcast(new TaskBoardUpdated($projectId, $eventType));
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
}
