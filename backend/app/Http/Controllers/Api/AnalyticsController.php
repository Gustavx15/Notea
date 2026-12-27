<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    public function summary(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless(
            $workspace->members()->where('users.id', $request->user()->id)->exists(),
            403,
            'Kamu bukan anggota workspace ini.'
        );

        $projectIds = $workspace->projects()->pluck('id');
        $tasks = Task::whereIn('project_id', $projectIds)
            ->with(['column:id,name,color', 'assignees:id,name'])
            ->get();

        $totalTasks = $tasks->count();
        $completedTasks = $tasks->filter(fn ($t) => strtolower($t->column?->name ?? '') === 'done')->count();
        $overdueTasks = $tasks->filter(function ($t) {
            $isDone = strtolower($t->column?->name ?? '') === 'done';
            return ! $isDone && $t->due_date && $t->due_date->isPast();
        })->count();

        $completionRate = $totalTasks > 0 ? round(($completedTasks / $totalTasks) * 100) : 0;

        $byPriority = [
            'urgent' => $tasks->where('priority', 'urgent')->count(),
            'high' => $tasks->where('priority', 'high')->count(),
            'medium' => $tasks->where('priority', 'medium')->count(),
            'low' => $tasks->where('priority', 'low')->count(),
        ];

        $byStatus = $tasks->groupBy(fn ($t) => $t->column?->name ?? 'Lainnya')
            ->map(fn ($group, $name) => [
                'name' => $name,
                'color' => $group->first()->column?->color ?? '#64748b',
                'count' => $group->count(),
            ])
            ->values();

        $workload = $workspace->members()
            ->select('users.id', 'users.name')
            ->get()
            ->map(function ($member) use ($tasks) {
                $assigned = $tasks->filter(fn ($t) => $t->assignees->contains('id', $member->id));
                $done = $assigned->filter(fn ($t) => strtolower($t->column?->name ?? '') === 'done')->count();

                return [
                    'user_id' => $member->id,
                    'name' => $member->name,
                    'total' => $assigned->count(),
                    'done' => $done,
                ];
            })
            ->sortByDesc('total')
            ->values();

        return response()->json([
            'data' => [
                'total_projects' => $projectIds->count(),
                'total_tasks' => $totalTasks,
                'completed_tasks' => $completedTasks,
                'overdue_tasks' => $overdueTasks,
                'completion_rate' => $completionRate,
                'by_priority' => $byPriority,
                'by_status' => $byStatus,
                'workload' => $workload,
            ],
        ]);
    }
}
