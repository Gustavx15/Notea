<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (! Schema::hasColumn('tasks', 'is_pinned')) {
                $table->boolean('is_pinned')->default(false)->after('priority');
            }
            if (! Schema::hasColumn('tasks', 'estimated_minutes')) {
                $table->integer('estimated_minutes')->nullable()->after('story_points');
            }
            if (! Schema::hasColumn('tasks', 'approval_status')) {
                $table->string('approval_status', 24)->nullable()->after('status');
            }
            if (! Schema::hasColumn('tasks', 'severity')) {
                $table->string('severity', 16)->nullable()->after('issue_type');
            }
            if (! Schema::hasColumn('tasks', 'environment')) {
                $table->string('environment', 64)->nullable()->after('severity');
            }
            if (! Schema::hasColumn('tasks', 'steps_to_reproduce')) {
                $table->text('steps_to_reproduce')->nullable()->after('description');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'out_of_office_until')) {
                $table->date('out_of_office_until')->nullable();
            }
            if (! Schema::hasColumn('users', 'status_message')) {
                $table->string('status_message', 120)->nullable();
            }
            if (! Schema::hasColumn('users', 'hourly_rate')) {
                $table->decimal('hourly_rate', 12, 2)->nullable();
            }
            if (! Schema::hasColumn('users', 'two_factor_enabled')) {
                $table->boolean('two_factor_enabled')->default(false);
            }
            if (! Schema::hasColumn('users', 'preferred_locale')) {
                $table->string('preferred_locale', 8)->default('id');
            }
        });

        Schema::table('time_entries', function (Blueprint $table) {
            if (! Schema::hasColumn('time_entries', 'is_billable')) {
                $table->boolean('is_billable')->default(true);
            }
        });

        if (! Schema::hasTable('goals')) {
            Schema::create('goals', function (Blueprint $table) {
                $table->id();
                $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
                $table->string('title', 160);
                $table->decimal('target_value', 12, 2)->default(100);
                $table->decimal('current_value', 12, 2)->default(0);
                $table->string('unit', 24)->default('%');
                $table->date('due_date')->nullable();
                $table->string('status', 24)->default('on_track');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('standups')) {
            Schema::create('standups', function (Blueprint $table) {
                $table->id();
                $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->text('yesterday')->nullable();
                $table->text('today');
                $table->text('blockers')->nullable();
                $table->date('entry_date');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('project_messages')) {
            Schema::create('project_messages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->text('body');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('task_watchers')) {
            Schema::create('task_watchers', function (Blueprint $table) {
                $table->id();
                $table->foreignId('task_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->timestamps();
                $table->unique(['task_id', 'user_id']);
            });
        }

        if (! Schema::hasTable('comment_reactions')) {
            Schema::create('comment_reactions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('comment_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('emoji', 16);
                $table->timestamps();
                $table->unique(['comment_id', 'user_id', 'emoji']);
            });
        }

        if (! Schema::hasTable('task_revisions')) {
            Schema::create('task_revisions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('task_id')->constrained()->cascadeOnDelete();
                $table->foreignId('editor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('title', 180);
                $table->text('description')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }

        if (! Schema::hasTable('checklist_templates')) {
            Schema::create('checklist_templates', function (Blueprint $table) {
                $table->id();
                $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
                $table->string('name', 120);
                $table->json('items');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('whiteboard_notes')) {
            Schema::create('whiteboard_notes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('title', 120);
                $table->text('content')->nullable();
                $table->string('color', 24)->default('#FEF3C7');
                $table->integer('pos_x')->default(0);
                $table->integer('pos_y')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('public_board_links')) {
            Schema::create('public_board_links', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->string('token', 64)->unique();
                $table->boolean('is_active')->default(true);
                $table->timestamp('expires_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('custom_roles')) {
            Schema::create('custom_roles', function (Blueprint $table) {
                $table->id();
                $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
                $table->string('name', 80);
                $table->json('permissions');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('workspace_budgets')) {
            Schema::create('workspace_budgets', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->unique()->constrained()->cascadeOnDelete();
                $table->decimal('budget_hours', 10, 2)->default(100);
                $table->decimal('budget_amount', 14, 2)->default(0);
                $table->string('currency', 8)->default('IDR');
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        foreach ([
            'workspace_budgets', 'custom_roles', 'public_board_links', 'whiteboard_notes',
            'checklist_templates', 'task_revisions', 'comment_reactions', 'task_watchers',
            'project_messages', 'standups', 'goals',
        ] as $tbl) {
            Schema::dropIfExists($tbl);
        }

        if (Schema::hasTable('time_entries') && Schema::hasColumn('time_entries', 'is_billable')) {
            Schema::table('time_entries', fn (Blueprint $table) => $table->dropColumn('is_billable'));
        }

        if (Schema::hasTable('users')) {
            $userCols = array_values(array_filter(
                ['out_of_office_until', 'status_message', 'hourly_rate', 'two_factor_enabled', 'preferred_locale'],
                fn (string $col) => Schema::hasColumn('users', $col)
            ));
            if ($userCols !== []) {
                Schema::table('users', fn (Blueprint $table) => $table->dropColumn($userCols));
            }
        }

        if (Schema::hasTable('tasks')) {
            $taskCols = array_values(array_filter(
                ['is_pinned', 'estimated_minutes', 'approval_status', 'severity', 'environment', 'steps_to_reproduce'],
                fn (string $col) => Schema::hasColumn('tasks', $col)
            ));
            if ($taskCols !== []) {
                Schema::table('tasks', fn (Blueprint $table) => $table->dropColumn($taskCols));
            }
        }
    }
};
