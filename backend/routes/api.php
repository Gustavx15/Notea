<?php

use App\Http\Controllers\Api\AuthController;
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

    // Multi-workspace, projects, members, labels, activities
    Route::get('/workspaces', [WorkspaceController::class, 'index']);
    Route::post('/workspaces', [WorkspaceController::class, 'store']);
    Route::get('/workspaces/{workspace}/projects', [WorkspaceController::class, 'projects']);
    Route::post('/workspaces/{workspace}/projects', [WorkspaceController::class, 'storeProject']);
    Route::get('/workspaces/{workspace}/members', [WorkspaceController::class, 'members']);
    Route::get('/workspaces/{workspace}/labels', [WorkspaceController::class, 'labels']);
    Route::get('/workspaces/{workspace}/activities', [WorkspaceController::class, 'activities']);

    // Notifications
    Route::get('/notifications', [WorkspaceController::class, 'notifications']);
    Route::post('/notifications/read-all', [WorkspaceController::class, 'markAllNotificationsRead']);

    // Kanban Board, Task CRUD, Subtasks & Comments
    Route::get('/projects/{project}/board', [TaskController::class, 'board']);
    Route::post('/projects/{project}/tasks', [TaskController::class, 'store']);
    Route::patch('/tasks/{task}', [TaskController::class, 'update']);
    Route::patch('/tasks/{task}/move', [TaskController::class, 'move']);
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
    Route::post('/tasks/{task}/subtasks', [TaskController::class, 'storeSubtask']);
    Route::patch('/subtasks/{subtask}/toggle', [TaskController::class, 'toggleSubtask']);
    Route::delete('/subtasks/{subtask}', [TaskController::class, 'destroySubtask']);
    Route::post('/tasks/{task}/comments', [TaskController::class, 'storeComment']);
});
