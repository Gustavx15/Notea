<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Activity;
use App\Models\AppNotification;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MemberController extends Controller
{
    public function invitations(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeMember($request, $workspace);

        $invitations = WorkspaceInvitation::where('workspace_id', $workspace->id)
            ->whereNull('accepted_at')
            ->with('inviter:id,name')
            ->latest()
            ->get()
            ->map(fn (WorkspaceInvitation $inv) => [
                'id' => $inv->id,
                'email' => $inv->email,
                'role' => $inv->role,
                'invited_by' => $inv->inviter?->name ?? 'Admin',
                'expires_at' => optional($inv->expires_at)->toIso8601String(),
                'created_at' => optional($inv->created_at)->toIso8601String(),
            ]);

        return response()->json(['data' => $invitations]);
    }

    public function invite(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeManager($request, $workspace);

        $data = $request->validate([
            'email' => ['required', 'email', 'max:180'],
            'role' => ['required', 'in:owner,project_manager,member'],
        ]);

        // Jika user dengan email tersebut sudah ada, langsung tambahkan sebagai anggota aktif
        $existingUser = User::where('email', $data['email'])->first();
        if ($existingUser) {
            $alreadyMember = $workspace->members()->where('users.id', $existingUser->id)->exists();
            if ($alreadyMember) {
                return response()->json(['message' => 'Pengguna ini sudah tergabung di workspace.'], 422);
            }

            $workspace->members()->attach($existingUser->id, [
                'role' => $data['role'],
                'joined_at' => now(),
            ]);

            AppNotification::create([
                'workspace_id' => $workspace->id,
                'user_id' => $existingUser->id,
                'type' => 'workspace_invited',
                'title' => 'Ditambahkan ke workspace ' . $workspace->name,
                'body' => $request->user()->name . ' menambahkan kamu sebagai ' . $data['role'] . '.',
                'created_at' => now(),
            ]);

            Activity::create([
                'workspace_id' => $workspace->id,
                'actor_id' => $request->user()->id,
                'action' => 'menambahkan ' . $existingUser->name . ' ke workspace',
                'created_at' => now(),
            ]);

            return response()->json([
                'status' => 'added',
                'message' => $existingUser->name . ' langsung ditambahkan ke workspace.',
            ], 201);
        }

        $invitation = WorkspaceInvitation::create([
            'workspace_id' => $workspace->id,
            'email' => $data['email'],
            'role' => $data['role'],
            'token' => Str::random(48),
            'invited_by' => $request->user()->id,
            'expires_at' => now()->addDays(7),
        ]);

        Activity::create([
            'workspace_id' => $workspace->id,
            'actor_id' => $request->user()->id,
            'action' => 'mengundang ' . $data['email'] . ' (' . $data['role'] . ')',
            'created_at' => now(),
        ]);

        return response()->json([
            'status' => 'invited',
            'message' => 'Undangan berhasil dibuat untuk ' . $data['email'] . '.',
            'data' => $invitation,
        ], 201);
    }

    public function cancelInvitation(Request $request, Workspace $workspace, WorkspaceInvitation $invitation): JsonResponse
    {
        $this->authorizeManager($request, $workspace);
        abort_unless($invitation->workspace_id === $workspace->id, 404);
        $invitation->delete();

        return response()->json(['message' => 'Undangan dibatalkan.']);
    }

    public function updateRole(Request $request, Workspace $workspace, User $user): JsonResponse
    {
        $this->authorizeOwner($request, $workspace);

        $data = $request->validate([
            'role' => ['required', 'in:owner,project_manager,member'],
        ]);

        abort_unless(
            $workspace->members()->where('users.id', $user->id)->exists(),
            404,
            'Pengguna bukan anggota workspace ini.'
        );

        abort_if(
            (int) $workspace->owner_id === (int) $user->id && $data['role'] !== 'owner',
            422,
            'Role pemilik utama workspace tidak dapat diturunkan.'
        );

        $workspace->members()->updateExistingPivot($user->id, ['role' => $data['role']]);

        Activity::create([
            'workspace_id' => $workspace->id,
            'actor_id' => $request->user()->id,
            'action' => 'mengubah role ' . $user->name . ' menjadi ' . $data['role'],
            'created_at' => now(),
        ]);

        return response()->json(['message' => 'Role anggota diperbarui.', 'role' => $data['role']]);
    }

    public function remove(Request $request, Workspace $workspace, User $user): JsonResponse
    {
        $this->authorizeOwner($request, $workspace);

        abort_if(
            (int) $workspace->owner_id === (int) $user->id,
            422,
            'Pemilik utama workspace tidak dapat dihapus.'
        );

        $workspace->members()->detach($user->id);

        Activity::create([
            'workspace_id' => $workspace->id,
            'actor_id' => $request->user()->id,
            'action' => 'mengeluarkan ' . $user->name . ' dari workspace',
            'created_at' => now(),
        ]);

        return response()->json(['message' => 'Anggota dikeluarkan dari workspace.']);
    }

    private function authorizeMember(Request $request, Workspace $workspace): void
    {
        abort_unless(
            $workspace->members()->where('users.id', $request->user()->id)->exists(),
            403,
            'Akses ditolak.'
        );
    }

    private function authorizeManager(Request $request, Workspace $workspace): void
    {
        $role = $workspace->roleFor($request->user());
        abort_unless(
            in_array($role, ['owner', 'project_manager'], true),
            403,
            'Hanya Owner atau Project Manager yang bisa mengelola anggota.'
        );
    }

    private function authorizeOwner(Request $request, Workspace $workspace): void
    {
        $role = $workspace->roleFor($request->user());
        abort_unless(
            $role === 'owner',
            403,
            'Hanya Workspace Owner yang bisa mengubah role atau mengeluarkan anggota.'
        );
    }
}
