<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AttachmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CollaborationController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\OpsController;
use App\Http\Controllers\Api\PlanningController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => 'Zanz API']));

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::patch('/auth/profile', [OpsController::class, 'updateProfile']);
    Route::post('/invitations/accept', [OpsController::class, 'acceptInvitation']);

    Route::get('/workspaces', [WorkspaceController::class, 'index']);
    Route::post('/workspaces', [WorkspaceController::class, 'store']);
    Route::get('/workspaces/{workspace}/projects', [WorkspaceController::class, 'projects']);
    Route::post('/workspaces/{workspace}/projects', [WorkspaceController::class, 'storeProject']);
    Route::get('/workspaces/{workspace}/members', [WorkspaceController::class, 'members']);
    Route::get('/workspaces/{workspace}/labels', [WorkspaceController::class, 'labels']);
    Route::post('/workspaces/{workspace}/labels', [PlanningController::class, 'storeLabel']);
    Route::get('/workspaces/{workspace}/activities', [WorkspaceController::class, 'activities']);
    Route::get('/workspaces/{workspace}/analytics', [AnalyticsController::class, 'summary']);

    Route::get('/workspaces/{workspace}/invitations', [MemberController::class, 'invitations']);
    Route::post('/workspaces/{workspace}/invitations', [MemberController::class, 'invite']);
    Route::delete('/workspaces/{workspace}/invitations/{invitation}', [MemberController::class, 'cancelInvitation']);
    Route::patch('/workspaces/{workspace}/members/{user}/role', [MemberController::class, 'updateRole']);
    Route::delete('/workspaces/{workspace}/members/{user}', [MemberController::class, 'remove']);

    Route::get('/workspaces/{workspace}/automations', [OpsController::class, 'automations']);
    Route::post('/workspaces/{workspace}/automations', [OpsController::class, 'storeAutomation']);
    Route::patch('/automations/{automation}', [OpsController::class, 'updateAutomation']);
    Route::delete('/automations/{automation}', [OpsController::class, 'destroyAutomation']);
    Route::get('/workspaces/{workspace}/audit-logs', [OpsController::class, 'auditLogs']);

    Route::patch('/labels/{label}', [PlanningController::class, 'updateLabel']);
    Route::delete('/labels/{label}', [PlanningController::class, 'destroyLabel']);

    Route::get('/notifications', [WorkspaceController::class, 'notifications']);
    Route::post('/notifications/read-all', [WorkspaceController::class, 'markAllNotificationsRead']);

    Route::get('/projects/{project}/board', [TaskController::class, 'board']);
    Route::get('/projects/{project}/boards', [PlanningController::class, 'boards']);
    Route::post('/projects/{project}/boards', [PlanningController::class, 'storeBoard']);
    Route::post('/boards/{board}/columns', [PlanningController::class, 'storeColumn']);
    Route::patch('/columns/{column}', [PlanningController::class, 'updateColumn']);
    Route::delete('/columns/{column}', [PlanningController::class, 'destroyColumn']);

    Route::get('/projects/{project}/sprints', [PlanningController::class, 'sprints']);
    Route::post('/projects/{project}/sprints', [PlanningController::class, 'storeSprint']);
    Route::patch('/sprints/{sprint}', [PlanningController::class, 'updateSprint']);
    Route::delete('/sprints/{sprint}', [PlanningController::class, 'destroySprint']);

    Route::get('/projects/{project}/milestones', [CollaborationController::class, 'milestones']);
    Route::post('/projects/{project}/milestones', [CollaborationController::class, 'storeMilestone']);
    Route::patch('/milestones/{milestone}', [CollaborationController::class, 'updateMilestone']);
    Route::delete('/milestones/{milestone}', [CollaborationController::class, 'destroyMilestone']);

    Route::get('/projects/{project}/attachments', [CollaborationController::class, 'projectAttachments']);
    Route::get('/projects/{project}/trash', [PlanningController::class, 'trashedTasks']);
    Route::get('/projects/{project}/export-csv', [OpsController::class, 'exportTasksCsv']);

    Route::post('/projects/{project}/tasks', [TaskController::class, 'store']);
    Route::patch('/tasks/{task}', [TaskController::class, 'update']);
    Route::patch('/tasks/{task}/move', [TaskController::class, 'move']);
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
    Route::post('/tasks/{taskId}/restore', [PlanningController::class, 'restoreTask']);
    Route::delete('/tasks/{taskId}/force', [PlanningController::class, 'forceDeleteTask']);

    Route::get('/tasks/{task}/dependencies', [PlanningController::class, 'dependencies']);
    Route::post('/tasks/{task}/dependencies', [PlanningController::class, 'storeDependency']);
    Route::delete('/dependencies/{dependency}', [PlanningController::class, 'destroyDependency']);

    Route::get('/tasks/{task}/time-entries', [OpsController::class, 'timeEntries']);
    Route::post('/tasks/{task}/time-entries', [OpsController::class, 'storeTimeEntry']);
    Route::patch('/time-entries/{timeEntry}/stop', [OpsController::class, 'stopTimeEntry']);
    Route::delete('/time-entries/{timeEntry}', [OpsController::class, 'destroyTimeEntry']);

    Route::post('/tasks/{task}/subtasks', [TaskController::class, 'storeSubtask']);
    Route::patch('/subtasks/{subtask}/toggle', [TaskController::class, 'toggleSubtask']);
    Route::delete('/subtasks/{subtask}', [TaskController::class, 'destroySubtask']);

    Route::post('/tasks/{task}/comments', [TaskController::class, 'storeComment']);
    Route::patch('/comments/{comment}', [CollaborationController::class, 'updateComment']);
    Route::delete('/comments/{comment}', [CollaborationController::class, 'destroyComment']);

    Route::get('/tasks/{task}/attachments', [AttachmentController::class, 'index']);
    Route::post('/tasks/{task}/attachments', [AttachmentController::class, 'store']);
    Route::get('/attachments/{attachment}/download', [AttachmentController::class, 'download']);
    Route::delete('/attachments/{attachment}', [AttachmentController::class, 'destroy']);
});
