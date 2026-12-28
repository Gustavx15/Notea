<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Automation;
use App\Models\Project;
use App\Models\Task;
use App\Models\TimeEntry;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OpsController extends Controller
{
    // --- Time Tracking ---
    public function timeEntries(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $entries = TimeEntry::where('task_id', $task->id)
            ->with('user:id,name')
            ->latest('started_at')
            ->get()
            ->map(fn (TimeEntry $e) => [
                'id' => $e->id,
                'user_name' => $e->user?->name ?? 'User',
                'started_at' => optional($e->started_at)->toIso8601String(),
                'ended_at' => optional($e->ended_at)->toIso8601String(),
                'duration_minutes' => $e->duration_minutes,
                'note' => $e->note,
            ]);

        return response()->json([
            'data' => $entries,
            'total_minutes' => $entries->sum('duration_minutes'),
        ]);
    }

    public function storeTimeEntry(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $data = $request->validate([
            'duration_minutes' => ['nullable', 'integer', 'min:0', 'max:1440'],
            'note' => ['nullable', 'string', 'max:255'],
            'start_timer' => ['nullable', 'boolean'],
        ]);

        $isTimer = (bool) ($data['start_timer'] ?? false);
        $entry = TimeEntry::create([
            'task_id' => $task->id,
            'user_id' => $request->user()->id,
            'started_at' => now(),
            'ended_at' => $isTimer ? null : now(),
            'duration_minutes' => $isTimer ? 0 : (int) ($data['duration_minutes'] ?? 0),
            'note' => $data['note'] ?? null,
        ]);

        return response()->json(['data' => $entry], 201);
    }

    public function stopTimeEntry(Request $request, TimeEntry $timeEntry): JsonResponse
    {
        abort_unless((int) $timeEntry->user_id === (int) $request->user()->id, 403);
        if (! $timeEntry->ended_at) {
            $minutes = max(1, (int) $timeEntry->started_at->diffInMinutes(now()));
            $timeEntry->update([
                'ended_at' => now(),
                'duration_minutes' => $minutes,
            ]);
        }

        return response()->json(['data' => $timeEntry]);
    }

    public function destroyTimeEntry(Request $request, TimeEntry $timeEntry): JsonResponse
    {
        $role = $timeEntry->task->project->workspace->roleFor($request->user());
        abort_unless(
            (int) $timeEntry->user_id === (int) $request->user()->id || in_array($role, ['owner', 'project_manager'], true),
            403
        );
        $timeEntry->delete();
        return response()->json(['message' => 'Log waktu dihapus.']);
    }

    // --- Workflow Automations ---
    public function automations(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);
        return response()->json([
            'data' => Automation::where('workspace_id', $workspace->id)->latest()->get(),
        ]);
    }

    public function storeAutomation(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'trigger_event' => ['required', 'in:task_moved_to_done,task_moved,task_created'],
            'action_type' => ['required', 'in:notify_assignees,log_activity'],
            'action_payload' => ['nullable', 'array'],
            'project_id' => ['nullable', 'integer', 'exists:projects,id'],
        ]);

        $rule = Automation::create([
            'workspace_id' => $workspace->id,
            'project_id' => $data['project_id'] ?? null,
            'name' => $data['name'],
            'trigger_event' => $data['trigger_event'],
            'action_type' => $data['action_type'],
            'action_payload' => $data['action_payload'] ?? [],
            'is_active' => true,
        ]);

        return response()->json(['data' => $rule], 201);
    }

    public function updateAutomation(Request $request, Automation $automation): JsonResponse
    {
        $workspace = Workspace::findOrFail($automation->workspace_id);
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $automation->update($data);
        return response()->json(['data' => $automation]);
    }

    public function destroyAutomation(Request $request, Automation $automation): JsonResponse
    {
        $workspace = Workspace::findOrFail($automation->workspace_id);
        $this->authorizeWorkspaceManager($request, $workspace);
        $automation->delete();
        return response()->json(['message' => 'Automation dihapus.']);
    }

    // --- Audit Logs & Admin Summary ---
    public function auditLogs(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $logs = AuditLog::where('workspace_id', $workspace->id)
            ->with('actor:id,name')
            ->latest('created_at')
            ->limit(50)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'event' => $log->event,
                'actor_name' => $log->actor?->name ?? 'System',
                'target_type' => $log->target_type,
                'target_id' => $log->target_id,
                'created_at' => optional($log->created_at)->toIso8601String(),
            ]);

        return response()->json([
            'data' => $logs,
            'system' => $request->user()->is_super_admin ? [
                'total_users' => User::count(),
                'total_workspaces' => Workspace::count(),
                'total_projects' => Project::count(),
                'total_tasks' => Task::count(),
            ] : null,
        ]);
    }

    // --- CSV Export ---
    public function exportTasksCsv(Request $request, Project $project): StreamedResponse
    {
        $this->authorizeProjectMember($request, $project);
        $tasks = Task::where('project_id', $project->id)
            ->with(['column:id,name', 'assignees:id,name', 'sprint:id,name'])
            ->orderBy('task_number')
            ->get();

        $filename = 'notea-' . strtolower($project->key) . '-tasks.csv';

        return response()->streamDownload(function () use ($tasks, $project) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Key', 'Title', 'Type', 'Priority', 'Status', 'Story Points', 'Sprint', 'Assignees', 'Start Date', 'Due Date']);
            foreach ($tasks as $t) {
                fputcsv($out, [
                    $project->key . '-' . $t->task_number,
                    $t->title,
                    $t->issue_type ?? 'task',
                    $t->priority,
                    $t->column?->name ?? $t->status,
                    $t->story_points ?? '',
                    $t->sprint?->name ?? 'Backlog',
                    $t->assignees->pluck('name')->join(', '),
                    optional($t->start_date)->format('Y-m-d') ?? '',
                    optional($t->due_date)->format('Y-m-d') ?? '',
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    // --- Profile Update & Accept Invitation ---
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'current_password' => ['nullable', 'string'],
            'new_password' => ['nullable', 'string', 'min:8'],
        ]);

        if (! empty($data['name'])) {
            $user->name = $data['name'];
        }
        if (! empty($data['new_password'])) {
            abort_unless(
                ! empty($data['current_password']) && Hash::check($data['current_password'], $user->password),
                422,
                'Password saat ini tidak sesuai.'
            );
            $user->password = $data['new_password'];
        }
        $user->save();

        return response()->json([
            'message' => 'Profil diperbarui.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_super_admin' => $user->is_super_admin,
            ],
        ]);
    }

    public function acceptInvitation(Request $request): JsonResponse
    {
        $data = $request->validate(['token' => ['required', 'string']]);
        $inv = WorkspaceInvitation::where('token', $data['token'])
            ->whereNull('accepted_at')
            ->firstOrFail();

        abort_if($inv->expires_at && $inv->expires_at->isPast(), 422, 'Token undangan sudah kedaluwarsa.');

        $workspace = $inv->workspace;
        $workspace->members()->syncWithoutDetaching([
            $request->user()->id => ['role' => $inv->role, 'joined_at' => now()],
        ]);
        $inv->update(['accepted_at' => now()]);

        return response()->json([
            'message' => 'Berhasil bergabung ke workspace ' . $workspace->name . '.',
            'workspace_id' => $workspace->id,
        ]);
    }

    private function authorizeProjectMember(Request $request, Project $project): void
    {
        abort_unless(
            $project->workspace->members()->where('users.id', $request->user()->id)->exists(),
            403,
            'Akses ditolak.'
        );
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
}
