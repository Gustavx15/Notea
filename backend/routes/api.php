<?php

use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AttachmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CollaborationController;
use App\Http\Controllers\Api\EnterpriseController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\OpsController;
use App\Http\Controllers\Api\PlanningController;
use App\Http\Controllers\Api\SuiteController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => 'Notea API']));
Route::post('/intake/{token}', [SuiteController::class, 'publicIntakeSubmit']);
Route::get('/public/boards/{token}', [EnterpriseController::class, 'publicBoardShow']);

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
    Route::post('/workspaces/{workspace}/projects/from-template', [SuiteController::class, 'createFromTemplate']);
    Route::get('/workspaces/{workspace}/members', [WorkspaceController::class, 'members']);
    Route::get('/workspaces/{workspace}/labels', [WorkspaceController::class, 'labels']);
    Route::post('/workspaces/{workspace}/labels', [PlanningController::class, 'storeLabel']);
    Route::get('/workspaces/{workspace}/activities', [WorkspaceController::class, 'activities']);
    Route::get('/workspaces/{workspace}/analytics', [AnalyticsController::class, 'summary']);
    Route::get('/workspaces/{workspace}/search', [SuiteController::class, 'globalSearch']);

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

    Route::get('/workspaces/{workspace}/webhooks', [SuiteController::class, 'indexWebhooks']);
    Route::post('/workspaces/{workspace}/webhooks', [SuiteController::class, 'storeWebhook']);
    Route::patch('/webhooks/{webhook}', [SuiteController::class, 'updateWebhook']);
    Route::delete('/webhooks/{webhook}', [SuiteController::class, 'destroyWebhook']);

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

    Route::get('/projects/{project}/docs', [SuiteController::class, 'indexDocs']);
    Route::post('/projects/{project}/docs', [SuiteController::class, 'storeDoc']);
    Route::patch('/docs/{doc}', [SuiteController::class, 'updateDoc']);
    Route::delete('/docs/{doc}', [SuiteController::class, 'destroyDoc']);

    Route::get('/projects/{project}/custom-fields', [SuiteController::class, 'indexCustomFields']);
    Route::post('/projects/{project}/custom-fields', [SuiteController::class, 'storeCustomField']);
    Route::delete('/custom-fields/{customField}', [SuiteController::class, 'destroyCustomField']);

    Route::get('/projects/{project}/saved-views', [SuiteController::class, 'indexSavedViews']);
    Route::post('/projects/{project}/saved-views', [SuiteController::class, 'storeSavedView']);
    Route::delete('/saved-views/{savedView}', [SuiteController::class, 'destroySavedView']);

    Route::get('/projects/{project}/releases', [SuiteController::class, 'indexReleases']);
    Route::post('/projects/{project}/releases', [SuiteController::class, 'storeRelease']);
    Route::patch('/releases/{release}', [SuiteController::class, 'updateRelease']);
    Route::delete('/releases/{release}', [SuiteController::class, 'destroyRelease']);

    Route::get('/projects/{project}/intake-forms', [SuiteController::class, 'indexIntakeForms']);
    Route::post('/projects/{project}/intake-forms', [SuiteController::class, 'storeIntakeForm']);
    Route::delete('/intake-forms/{intakeForm}', [SuiteController::class, 'destroyIntakeForm']);

    Route::get('/projects/{project}/suite-analytics', [SuiteController::class, 'suiteAnalytics']);
    Route::get('/projects/{project}/attachments', [CollaborationController::class, 'projectAttachments']);
    Route::get('/projects/{project}/trash', [PlanningController::class, 'trashedTasks']);
    Route::get('/projects/{project}/export-csv', [OpsController::class, 'exportTasksCsv']);
    Route::post('/projects/{project}/import-csv', [SuiteController::class, 'importTasksCsv']);
    Route::post('/projects/{project}/tasks/bulk', [SuiteController::class, 'bulkUpdateTasks']);

    Route::post('/projects/{project}/tasks', [TaskController::class, 'store']);
    Route::patch('/tasks/{task}', [TaskController::class, 'update']);
    Route::patch('/tasks/{task}/move', [TaskController::class, 'move']);
    Route::post('/tasks/{task}/duplicate', [SuiteController::class, 'duplicateTask']);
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

    // Enterprise Suite (All 8 Pillars)
    Route::post('/tasks/{task}/pin', [EnterpriseController::class, 'togglePin']);
    Route::post('/tasks/{task}/watch', [EnterpriseController::class, 'toggleWatch']);
    Route::patch('/tasks/{task}/approval', [EnterpriseController::class, 'setApproval']);
    Route::post('/tasks/{task}/apply-checklist', [EnterpriseController::class, 'applyChecklistTemplate']);
    Route::post('/comments/{comment}/reactions', [EnterpriseController::class, 'toggleReaction']);

    Route::get('/workspaces/{workspace}/checklist-templates', [EnterpriseController::class, 'checklistTemplates']);
    Route::post('/workspaces/{workspace}/checklist-templates', [EnterpriseController::class, 'storeChecklistTemplate']);

    Route::get('/projects/{project}/agile-metrics', [EnterpriseController::class, 'agileMetrics']);
    Route::get('/releases/{release}/changelog', [EnterpriseController::class, 'autoChangelog']);
    Route::get('/workspaces/{workspace}/standups', [EnterpriseController::class, 'standups']);
    Route::post('/workspaces/{workspace}/standups', [EnterpriseController::class, 'storeStandup']);

    Route::get('/projects/{project}/chat', [EnterpriseController::class, 'projectChat']);
    Route::post('/projects/{project}/chat', [EnterpriseController::class, 'storeProjectChat']);
    Route::post('/projects/{project}/public-link', [EnterpriseController::class, 'createPublicBoardLink']);
    Route::patch('/auth/availability', [EnterpriseController::class, 'updateAvailability']);

    Route::get('/projects/{project}/whiteboard', [EnterpriseController::class, 'whiteboardNotes']);
    Route::post('/projects/{project}/whiteboard', [EnterpriseController::class, 'storeWhiteboardNote']);
    Route::delete('/whiteboard/{noteId}', [EnterpriseController::class, 'destroyWhiteboardNote']);
    Route::post('/whiteboard/{noteId}/convert-task', [EnterpriseController::class, 'convertNoteToTask']);

    Route::post('/ai/breakdown', [EnterpriseController::class, 'aiBreakdown']);
    Route::get('/projects/{project}/ai-summary', [EnterpriseController::class, 'aiSprintSummary']);
    Route::post('/projects/{project}/ai-duplicate-check', [EnterpriseController::class, 'aiDuplicateCheck']);

    Route::get('/workspaces/{workspace}/goals', [EnterpriseController::class, 'goals']);
    Route::post('/workspaces/{workspace}/goals', [EnterpriseController::class, 'storeGoal']);
    Route::get('/projects/{project}/budget', [EnterpriseController::class, 'budgetAndTimesheet']);
    Route::post('/projects/{project}/budget', [EnterpriseController::class, 'upsertBudget']);
    Route::get('/workspaces/{workspace}/export-json', [EnterpriseController::class, 'exportWorkspaceJson']);

    Route::get('/workspaces/{workspace}/security', [EnterpriseController::class, 'securitySummary']);
    Route::post('/auth/tokens', [EnterpriseController::class, 'createApiToken']);
    Route::delete('/auth/tokens/{tokenId}', [EnterpriseController::class, 'revokeApiToken']);
    Route::post('/workspaces/{workspace}/custom-roles', [EnterpriseController::class, 'storeCustomRole']);
});
