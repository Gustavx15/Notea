<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AttachmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

// Public health & auth
Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => 'Zanz API']));

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Protected routes (Laravel Sanctum)
Route::middleware('auth:sanctum')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });

    // Multi-workspace, projects, members, labels, activities & analytics
    Route::get('/workspaces', [WorkspaceController::class, 'index']);
    Route::post('/workspaces', [WorkspaceController::class, 'store']);
    Route::get('/workspaces/{workspace}/projects', [WorkspaceController::class, 'projects']);
    Route::post('/workspaces/{workspace}/projects', [WorkspaceController::class, 'storeProject']);
    Route::get('/workspaces/{workspace}/members', [WorkspaceController::class, 'members']);
    Route::get('/workspaces/{workspace}/labels', [WorkspaceController::class, 'labels']);
    Route::get('/workspaces/{workspace}/activities', [WorkspaceController::class, 'activities']);
    Route::get('/workspaces/{workspace}/analytics', [AnalyticsController::class, 'summary']);

    // Member invitations & RBAC role management
    Route::get('/workspaces/{workspace}/invitations', [MemberController::class, 'invitations']);
    Route::post('/workspaces/{workspace}/invitations', [MemberController::class, 'invite']);
    Route::delete('/workspaces/{workspace}/invitations/{invitation}', [MemberController::class, 'cancelInvitation']);
    Route::patch('/workspaces/{workspace}/members/{user}/role', [MemberController::class, 'updateRole']);
    Route::delete('/workspaces/{workspace}/members/{user}', [MemberController::class, 'remove']);

    // Notifications
    Route::get('/notifications', [WorkspaceController::class, 'notifications']);
    Route::post('/notifications/read-all', [WorkspaceController::class, 'markAllNotificationsRead']);

    // Kanban Board, Task CRUD, Subtasks, Comments & Attachments
    Route::get('/projects/{project}/board', [TaskController::class, 'board']);
    Route::post('/projects/{project}/tasks', [TaskController::class, 'store']);
    Route::patch('/tasks/{task}', [TaskController::class, 'update']);
    Route::patch('/tasks/{task}/move', [TaskController::class, 'move']);
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
    Route::post('/tasks/{task}/subtasks', [TaskController::class, 'storeSubtask']);
    Route::patch('/subtasks/{subtask}/toggle', [TaskController::class, 'toggleSubtask']);
    Route::delete('/subtasks/{subtask}', [TaskController::class, 'destroySubtask']);
    Route::post('/tasks/{task}/comments', [TaskController::class, 'storeComment']);

    // Attachments (file upload/download/delete)
    Route::get('/tasks/{task}/attachments', [AttachmentController::class, 'index']);
    Route::post('/tasks/{task}/attachments', [AttachmentController::class, 'store']);
    Route::get('/attachments/{attachment}/download', [AttachmentController::class, 'download']);
    Route::delete('/attachments/{attachment}', [AttachmentController::class, 'destroy']);
});
