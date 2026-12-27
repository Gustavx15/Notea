<?php

namespace App\Http\Controllers\Api;

use App\Events\TaskBoardUpdated;
use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\Attachment;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttachmentController extends Controller
{
    public function index(Request $request, Task $task): JsonResponse
    {
        $this->authorizeTaskMember($request, $task);

        $items = Attachment::where('task_id', $task->id)
            ->with('uploader:id,name')
            ->latest()
            ->get()
            ->map(fn (Attachment $a) => [
                'id' => $a->id,
                'file_name' => $a->file_name,
                'mime_type' => $a->mime_type,
                'file_size' => $a->file_size,
                'uploaded_by' => $a->uploader?->name ?? 'User',
                'created_at' => optional($a->created_at)->toIso8601String(),
            ]);

        return response()->json(['data' => $items]);
    }

    public function store(Request $request, Task $task): JsonResponse
    {
        $project = $task->project;
        $this->authorizeTaskMember($request, $task);

        $request->validate([
            'file' => ['required', 'file', 'max:10240'], // 10 MB
        ]);

        $file = $request->file('file');
        $path = $file->store('attachments/' . $project->workspace_id, 'public');

        $attachment = Attachment::create([
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'uploaded_by' => $request->user()->id,
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize(),
        ]);

        Activity::create([
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'actor_id' => $request->user()->id,
            'action' => 'mengunggah lampiran ' . $attachment->file_name,
            'metadata' => ['attachment_id' => $attachment->id],
            'created_at' => now(),
        ]);

        try {
            broadcast(new TaskBoardUpdated($project->id, 'attachment.added', ['task_id' => $task->id]));
        } catch (\Throwable) {
            // abaikan jika Reverb offline
        }

        return response()->json([
            'data' => [
                'id' => $attachment->id,
                'file_name' => $attachment->file_name,
                'mime_type' => $attachment->mime_type,
                'file_size' => $attachment->file_size,
                'uploaded_by' => $request->user()->name,
                'created_at' => optional($attachment->created_at)->toIso8601String(),
            ],
        ], 201);
    }

    public function download(Request $request, Attachment $attachment): StreamedResponse
    {
        $task = $attachment->task;
        abort_unless($task, 404, 'Lampiran tidak terhubung ke task.');
        $this->authorizeTaskMember($request, $task);

        abort_unless(
            Storage::disk('public')->exists($attachment->file_path),
            404,
            'File tidak ditemukan di penyimpanan.'
        );

        return Storage::disk('public')->download($attachment->file_path, $attachment->file_name);
    }

    public function destroy(Request $request, Attachment $attachment): JsonResponse
    {
        $task = $attachment->task;
        abort_unless($task, 404);
        $this->authorizeTaskMember($request, $task);

        $role = $task->project->workspace->roleFor($request->user());
        abort_unless(
            in_array($role, ['owner', 'project_manager'], true) || $attachment->uploaded_by === $request->user()->id,
            403,
            'Kamu tidak memiliki izin untuk menghapus lampiran ini.'
        );

        if (Storage::disk('public')->exists($attachment->file_path)) {
            Storage::disk('public')->delete($attachment->file_path);
        }

        $projectId = $task->project_id;
        $taskId = $task->id;
        $attachment->delete();

        try {
            broadcast(new TaskBoardUpdated($projectId, 'attachment.deleted', ['task_id' => $taskId]));
        } catch (\Throwable) {
            // abaikan jika Reverb offline
        }

        return response()->json(['message' => 'Lampiran dihapus.']);
    }

    private function authorizeTaskMember(Request $request, Task $task): void
    {
        $isMember = $task->project->workspace
            ->members()
            ->where('users.id', $request->user()->id)
            ->exists();

        abort_unless($isMember, 403, 'Akses ditolak.');
    }
}
