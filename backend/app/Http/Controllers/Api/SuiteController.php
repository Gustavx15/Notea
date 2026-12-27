<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Board;
use App\Models\Column;
use App\Models\Comment;
use App\Models\CustomField;
use App\Models\Doc;
use App\Models\IntakeForm;
use App\Models\Project;
use App\Models\Release;
use App\Models\SavedView;
use App\Models\Sprint;
use App\Models\Task;
use App\Models\WebhookEndpoint;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SuiteController extends Controller
{
    // --- Docs / Wiki ---
    public function indexDocs(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $docs = Doc::where('project_id', $project->id)
            ->with('author:id,name')
            ->latest('updated_at')
            ->get()
            ->map(fn (Doc $d) => [
                'id' => $d->id,
                'project_id' => $d->project_id,
                'title' => $d->title,
                'category' => $d->category,
                'content' => $d->content ?? '',
                'author_name' => $d->author?->name ?? 'System',
                'updated_at' => optional($d->updated_at)->toIso8601String(),
            ]);

        return response()->json(['data' => $docs]);
    }

    public function storeDoc(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'category' => ['nullable', 'string', 'max:64'],
            'content' => ['nullable', 'string'],
        ]);

        $doc = Doc::create([
            'project_id' => $project->id,
            'author_id' => $request->user()->id,
            'title' => $data['title'],
            'category' => $data['category'] ?? 'General',
            'content' => $data['content'] ?? '',
        ]);

        return response()->json(['data' => $doc], 201);
    }

    public function updateDoc(Request $request, Doc $doc): JsonResponse
    {
        $this->authorizeProjectMember($request, $doc->project);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:180'],
            'category' => ['sometimes', 'string', 'max:64'],
            'content' => ['nullable', 'string'],
        ]);
        $doc->update($data);

        return response()->json(['data' => $doc]);
    }

    public function destroyDoc(Request $request, Doc $doc): JsonResponse
    {
        $this->authorizeProjectMember($request, $doc->project);
        $doc->delete();

        return response()->json(['message' => 'Dokumen dihapus.']);
    }

    // --- Custom Fields ---
    public function indexCustomFields(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);

        return response()->json([
            'data' => CustomField::where('project_id', $project->id)->get(),
        ]);
    }

    public function storeCustomField(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'field_type' => ['required', 'in:text,number,select,date'],
            'options' => ['nullable', 'array'],
        ]);

        $field = CustomField::create([
            'project_id' => $project->id,
            'name' => $data['name'],
            'field_type' => $data['field_type'],
            'options' => $data['options'] ?? [],
        ]);

        return response()->json(['data' => $field], 201);
    }

    public function destroyCustomField(Request $request, CustomField $customField): JsonResponse
    {
        $this->authorizeProjectManager($request, $customField->project);
        $customField->delete();

        return response()->json(['message' => 'Custom field dihapus.']);
    }

    // --- Saved Views ---
    public function indexSavedViews(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $views = SavedView::where('project_id', $project->id)
            ->where('user_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json(['data' => $views]);
    }

    public function storeSavedView(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'filters' => ['required', 'array'],
        ]);

        $view = SavedView::create([
            'project_id' => $project->id,
            'user_id' => $request->user()->id,
            'name' => $data['name'],
            'filters' => $data['filters'],
        ]);

        return response()->json(['data' => $view], 201);
    }

    public function destroySavedView(Request $request, SavedView $savedView): JsonResponse
    {
        abort_unless((int) $savedView->user_id === (int) $request->user()->id, 403);
        $savedView->delete();

        return response()->json(['message' => 'View dihapus.']);
    }

    // --- Releases / Fix Versions ---
    public function indexReleases(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $releases = Release::where('project_id', $project->id)
            ->latest('release_date')
            ->get()
            ->map(function (Release $r) use ($project) {
                $taskCount = Task::where('project_id', $project->id)
                    ->where('version_tag', $r->name)
                    ->count();

                return [
                    'id' => $r->id,
                    'project_id' => $r->project_id,
                    'name' => $r->name,
                    'status' => $r->status,
                    'release_date' => optional($r->release_date)->format('Y-m-d'),
                    'notes' => $r->notes,
                    'task_count' => $taskCount,
                ];
            });

        return response()->json(['data' => $releases]);
    }

    public function storeRelease(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'status' => ['nullable', 'in:planned,released'],
            'release_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
        ]);

        $release = Release::create([
            'project_id' => $project->id,
            'name' => $data['name'],
            'status' => $data['status'] ?? 'planned',
            'release_date' => $data['release_date'] ?? null,
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json(['data' => $release], 201);
    }

    public function updateRelease(Request $request, Release $release): JsonResponse
    {
        $this->authorizeProjectManager($request, $release->project);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'status' => ['sometimes', 'in:planned,released'],
            'release_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
        ]);
        $release->update($data);

        return response()->json(['data' => $release]);
    }

    public function destroyRelease(Request $request, Release $release): JsonResponse
    {
        $this->authorizeProjectManager($request, $release->project);
        $release->delete();

        return response()->json(['message' => 'Release dihapus.']);
    }

    // --- Webhooks (Slack / Discord / Custom) ---
    public function indexWebhooks(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);

        return response()->json([
            'data' => WebhookEndpoint::where('workspace_id', $workspace->id)->latest()->get(),
        ]);
    }

    public function storeWebhook(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'target_url' => ['required', 'url', 'max:255'],
            'event_type' => ['required', 'in:all,task_created,task_moved_to_done,comment_added'],
        ]);

        $this->assertSafeWebhookUrl($data['target_url']);

        $wh = WebhookEndpoint::create([
            'workspace_id' => $workspace->id,
            'name' => $data['name'],
            'target_url' => $data['target_url'],
            'event_type' => $data['event_type'],
            'is_active' => true,
        ]);

        return response()->json(['data' => $wh], 201);
    }

    public function updateWebhook(Request $request, WebhookEndpoint $webhook): JsonResponse
    {
        $ws = Workspace::findOrFail($webhook->workspace_id);
        $this->authorizeWorkspaceManager($request, $ws);
        $data = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'name' => ['sometimes', 'string', 'max:120'],
        ]);
        $webhook->update($data);

        return response()->json(['data' => $webhook]);
    }

    public function destroyWebhook(Request $request, WebhookEndpoint $webhook): JsonResponse
    {
        $ws = Workspace::findOrFail($webhook->workspace_id);
        $this->authorizeWorkspaceManager($request, $ws);
        $webhook->delete();

        return response()->json(['message' => 'Webhook dihapus.']);
    }

    // --- Public Intake Forms ---
    public function indexIntakeForms(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);

        return response()->json([
            'data' => IntakeForm::where('project_id', $project->id)->latest()->get(),
        ]);
    }

    public function storeIntakeForm(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:140'],
            'description' => ['nullable', 'string'],
        ]);

        $form = IntakeForm::create([
            'project_id' => $project->id,
            'token' => Str::random(24),
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'is_active' => true,
        ]);

        return response()->json(['data' => $form], 201);
    }

    public function destroyIntakeForm(Request $request, IntakeForm $intakeForm): JsonResponse
    {
        $this->authorizeProjectManager($request, $intakeForm->project);
        $intakeForm->delete();

        return response()->json(['message' => 'Form dihapus.']);
    }

    public function publicIntakeSubmit(Request $request, string $token): JsonResponse
    {
        $form = IntakeForm::where('token', $token)->where('is_active', true)->firstOrFail();
        $data = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string'],
            'priority' => ['nullable', 'in:low,medium,high,urgent'],
        ]);

        $project = $form->project;
        $board = Board::where('project_id', $project->id)->first();
        $col = $board ? Column::where('board_id', $board->id)->orderBy('position')->first() : null;
        abort_unless($col, 422, 'Project belum memiliki kolom.');

        $nextNum = ((int) Task::withTrashed()->where('project_id', $project->id)->max('task_number')) + 1;
        $task = Task::create([
            'project_id' => $project->id,
            'board_id' => $board->id,
            'column_id' => $col->id,
            'task_number' => $nextNum,
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'priority' => $data['priority'] ?? 'medium',
            'status' => Str::slug($col->name, '_'),
            'position' => Task::where('column_id', $col->id)->count(),
            'issue_type' => 'task',
        ]);

        return response()->json([
            'message' => 'Permintaan diterima sebagai task ' . $project->key . '-' . $task->task_number,
            'task_key' => $project->key . '-' . $task->task_number,
        ], 201);
    }

    // --- Duplicate Task & Bulk Actions ---
    public function duplicateTask(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProjectMember($request, $task->project);
        $nextNum = ((int) Task::withTrashed()->where('project_id', $task->project_id)->max('task_number')) + 1;

        $copy = $task->replicate(['completed_at', 'deleted_at']);
        $copy->task_number = $nextNum;
        $copy->title = $task->title . ' (Copy)';
        $copy->position = Task::where('column_id', $task->column_id)->count();
        $copy->save();
        $copy->assignees()->sync($task->assignees->pluck('id')->all());
        $copy->labels()->sync($task->labels->pluck('id')->all());

        return response()->json(['data' => $copy], 201);
    }

    public function bulkUpdateTasks(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $data = $request->validate([
            'task_ids' => ['required', 'array', 'min:1'],
            'task_ids.*' => ['integer'],
            'action' => ['required', 'in:move_column,set_priority,assign_sprint,archive'],
            'column_id' => ['nullable', 'integer'],
            'priority' => ['nullable', 'in:low,medium,high,urgent'],
            'sprint_id' => ['nullable', 'integer'],
        ]);

        $query = Task::where('project_id', $project->id)->whereIn('id', $data['task_ids']);
        $count = 0;

        if ($data['action'] === 'archive') {
            $count = $query->delete();
        } elseif ($data['action'] === 'set_priority' && ! empty($data['priority'])) {
            $count = $query->update(['priority' => $data['priority']]);
        } elseif ($data['action'] === 'assign_sprint') {
            $count = $query->update(['sprint_id' => $data['sprint_id'] ?? null]);
        } elseif ($data['action'] === 'move_column' && ! empty($data['column_id'])) {
            $col = Column::whereHas('board', fn ($q) => $q->where('project_id', $project->id))
                ->findOrFail($data['column_id']);
            $count = $query->update([
                'column_id' => $col->id,
                'status' => Str::slug($col->name, '_'),
                'completed_at' => $this->isDoneColumnName($col->name) ? now() : null,
            ]);
        }

        return response()->json(['updated' => $count]);
    }

    // --- Global Cross-Project Search ---
    public function globalSearch(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceMember($request, $workspace);
        $q = trim((string) $request->query('q', ''));
        if (strlen($q) < 2) {
            return response()->json(['tasks' => [], 'docs' => [], 'comments' => []]);
        }

        $projectIds = Project::where('workspace_id', $workspace->id)->pluck('id');
        $tasks = Task::whereIn('project_id', $projectIds)
            ->with('project:id,key,name')
            ->where('title', 'like', "%$q%")
            ->limit(10)
            ->get()
            ->map(fn (Task $t) => [
                'id' => $t->id,
                'project_id' => $t->project_id,
                'project_name' => $t->project?->name ?? '',
                'task_key' => ($t->project?->key ?? 'TSK') . '-' . $t->task_number,
                'title' => $t->title,
            ]);

        $docs = Doc::whereIn('project_id', $projectIds)
            ->where(function ($sub) use ($q) {
                $sub->where('title', 'like', "%$q%")->orWhere('content', 'like', "%$q%");
            })
            ->limit(6)
            ->get(['id', 'project_id', 'title', 'category']);

        $comments = Comment::whereHas('task', fn ($t) => $t->whereIn('project_id', $projectIds))
            ->where('body', 'like', "%$q%")
            ->with('task:id,project_id,task_number')
            ->limit(6)
            ->get()
            ->map(fn (Comment $c) => [
                'id' => $c->id,
                'task_id' => $c->task_id,
                'project_id' => $c->task?->project_id,
                'body' => Str::limit($c->body, 80),
            ]);

        return response()->json(['tasks' => $tasks, 'docs' => $docs, 'comments' => $comments]);
    }

    // --- Suite Analytics: Burndown, Workload, Epic Progress ---
    public function suiteAnalytics(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectMember($request, $project);
        $tasks = Task::where('project_id', $project->id)
            ->with(['column:id,name', 'assignees:id,name'])
            ->get();

        $doneIds = $tasks->filter(fn (Task $t) => $this->isDoneColumnName($t->column?->name))->pluck('id');

        // Member workload
        $workload = [];
        foreach ($project->workspace->members as $member) {
            $assigned = $tasks->filter(fn (Task $t) => $t->assignees->contains('id', $member->id));
            $workload[] = [
                'user_id' => $member->id,
                'name' => $member->name,
                'open_tasks' => $assigned->reject(fn (Task $t) => $doneIds->contains($t->id))->count(),
                'done_tasks' => $assigned->filter(fn (Task $t) => $doneIds->contains($t->id))->count(),
                'story_points' => (int) $assigned->sum('story_points'),
                'urgent_count' => $assigned->where('priority', 'urgent')->count(),
            ];
        }

        // Epic progress
        $epics = $tasks->where('issue_type', 'epic')->map(function (Task $epic) use ($tasks, $doneIds, $project) {
            $children = $tasks->where('parent_id', $epic->id);
            $total = $children->count();
            $done = $children->filter(fn (Task $c) => $doneIds->contains($c->id))->count();

            return [
                'id' => $epic->id,
                'task_key' => $project->key . '-' . $epic->task_number,
                'title' => $epic->title,
                'children_total' => $total,
                'children_done' => $done,
                'progress_pct' => $total > 0 ? (int) round(($done / $total) * 100) : 0,
            ];
        })->values();

        // Active sprint burndown
        $activeSprint = Sprint::where('project_id', $project->id)->where('status', 'active')->first();
        $totalPoints = (int) ($activeSprint
            ? $tasks->where('sprint_id', $activeSprint->id)->sum('story_points')
            : $tasks->sum('story_points'));
        $donePoints = (int) ($activeSprint
            ? $tasks->where('sprint_id', $activeSprint->id)->filter(fn (Task $t) => $doneIds->contains($t->id))->sum('story_points')
            : $tasks->filter(fn (Task $t) => $doneIds->contains($t->id))->sum('story_points'));

        $steps = 7;
        $burndown = [];
        for ($i = 0; $i <= $steps; $i++) {
            $ideal = (int) round($totalPoints * (1 - ($i / $steps)));
            $actual = $i === 0 ? $totalPoints : ($i === $steps ? max(0, $totalPoints - $donePoints) : (int) round($totalPoints - ($donePoints * ($i / $steps))));
            $burndown[] = [
                'day' => 'H' . $i,
                'ideal' => $ideal,
                'actual' => $actual,
            ];
        }

        return response()->json([
            'workload' => $workload,
            'epics' => $epics,
            'burndown' => [
                'sprint_name' => $activeSprint?->name ?? 'All Tasks',
                'total_points' => $totalPoints,
                'remaining_points' => max(0, $totalPoints - $donePoints),
                'series' => $burndown,
            ],
        ]);
    }

    // --- CSV Import ---
    public function importTasksCsv(Request $request, Project $project): JsonResponse
    {
        $this->authorizeProjectManager($request, $project);
        $data = $request->validate(['csv_text' => ['required', 'string']]);

        $board = Board::where('project_id', $project->id)->first();
        $col = $board ? Column::where('board_id', $board->id)->orderBy('position')->first() : null;
        abort_unless($col, 422, 'Board belum memiliki kolom.');

        $lines = preg_split('/\r\n|\r|\n/', trim($data['csv_text']));
        $created = 0;
        $nextNum = ((int) Task::withTrashed()->where('project_id', $project->id)->max('task_number')) + 1;

        foreach ($lines as $idx => $line) {
            if (trim($line) === '') {
                continue;
            }
            $row = str_getcsv($line);
            $title = trim($row[0] ?? '');
            if ($idx === 0 && in_array(strtolower($title), ['title', 'judul', 'key'], true)) {
                continue;
            }
            if ($title === '') {
                continue;
            }
            $priority = strtolower(trim($row[1] ?? 'medium'));
            if (! in_array($priority, ['low', 'medium', 'high', 'urgent'], true)) {
                $priority = 'medium';
            }
            Task::create([
                'project_id' => $project->id,
                'board_id' => $board->id,
                'column_id' => $col->id,
                'task_number' => $nextNum++,
                'title' => $title,
                'priority' => $priority,
                'status' => Str::slug($col->name, '_'),
                'position' => Task::where('column_id', $col->id)->count(),
                'issue_type' => 'task',
            ]);
            $created++;
        }

        return response()->json(['created' => $created], 201);
    }

    // --- Project Templates ---
    public function createFromTemplate(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeWorkspaceManager($request, $workspace);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'key' => ['required', 'string', 'max:10'],
            'template' => ['required', 'in:software_sprint,marketing_campaign,bug_tracker,design_request'],
        ]);

        $templates = [
            'software_sprint' => [
                'color' => '#3B82F6',
                'columns' => ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Done'],
                'tasks' => ['Setup arsitektur & repo', 'Implementasi endpoint API utama', 'Integrasi komponen UI'],
            ],
            'marketing_campaign' => [
                'color' => '#F59E0B',
                'columns' => ['Ideas', 'Brief Ready', 'Production', 'Scheduled', 'Published'],
                'tasks' => ['Riset audiens & pesan utama', 'Produksi visual & copywriting', 'Jadwal posting & evaluasi'],
            ],
            'bug_tracker' => [
                'color' => '#E11D48',
                'columns' => ['Reported', 'Triage', 'Fixing', 'QA Verify', 'Closed'],
                'tasks' => ['Verifikasi reproduksi bug prioritas tinggi', 'Audit log error produksi'],
            ],
            'design_request' => [
                'color' => '#8B5CF6',
                'columns' => ['Intake', 'Exploration', 'Design Draft', 'Review', 'Handoff'],
                'tasks' => ['Audit wireframe & user flow', 'Finalisasi token komponen UI'],
            ],
        ];

        $cfg = $templates[$data['template']];
        $project = Project::create([
            'workspace_id' => $workspace->id,
            'name' => $data['name'],
            'key' => strtoupper($data['key']),
            'color' => $cfg['color'],
            'description' => 'Dibuat dari template ' . $data['template'],
        ]);

        $board = Board::create([
            'project_id' => $project->id,
            'name' => 'Main Board',
            'is_default' => true,
        ]);

        $firstCol = null;
        foreach ($cfg['columns'] as $i => $colName) {
            $col = Column::create([
                'board_id' => $board->id,
                'name' => $colName,
                'color' => $cfg['color'],
                'position' => $i,
            ]);
            if ($i === 0) {
                $firstCol = $col;
            }
        }

        if ($firstCol) {
            foreach ($cfg['tasks'] as $i => $taskTitle) {
                Task::create([
                    'project_id' => $project->id,
                    'board_id' => $board->id,
                    'column_id' => $firstCol->id,
                    'task_number' => $i + 1,
                    'title' => $taskTitle,
                    'priority' => $i === 0 ? 'high' : 'medium',
                    'status' => Str::slug($firstCol->name, '_'),
                    'position' => $i,
                    'issue_type' => 'task',
                ]);
            }
        }

        return response()->json(['data' => $project], 201);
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

    private function assertSafeWebhookUrl(string $url): void
    {
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        abort_unless(in_array($scheme, ['http', 'https'], true), 422, 'Webhook URL harus menggunakan protokol http atau https.');

        $host = strtolower(trim($parts['host'] ?? '', '[]'));
        abort_if($host === '' || $host === 'localhost' || str_ends_with($host, '.local'), 422, 'Host internal tidak diizinkan untuk webhook.');

        $resolvedIps = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (gethostbynamel($host) ?: []);
        foreach ($resolvedIps as $ip) {
            $isPublic = filter_var(
                $ip,
                FILTER_VALIDATE_IP,
                FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
            );
            abort_unless($isPublic !== false, 422, 'Alamat IP privat atau internal tidak diizinkan untuk webhook.');
        }
    }

    private function isDoneColumnName(?string $name): bool
    {
        $normalized = strtolower(trim($name ?? ''));
        if ($normalized === '') {
            return false;
        }

        return in_array($normalized, ['done', 'completed', 'selesai', 'shipped', 'closed', 'published', 'handoff'], true);
    }
}
