<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (! Schema::hasColumn('tasks', 'parent_id')) {
                $table->foreignId('parent_id')->nullable()->after('project_id')->constrained('tasks')->nullOnDelete();
            }
            if (! Schema::hasColumn('tasks', 'cover_color')) {
                $table->string('cover_color', 32)->nullable()->after('priority');
            }
            if (! Schema::hasColumn('tasks', 'recurrence_rule')) {
                $table->string('recurrence_rule', 32)->nullable()->after('due_date');
            }
            if (! Schema::hasColumn('tasks', 'custom_fields')) {
                $table->json('custom_fields')->nullable()->after('story_points');
            }
            if (! Schema::hasColumn('tasks', 'version_tag')) {
                $table->string('version_tag', 64)->nullable()->after('story_points');
            }
            if (! Schema::hasColumn('tasks', 'pr_url')) {
                $table->string('pr_url', 255)->nullable()->after('version_tag');
            }
        });

        if (! Schema::hasTable('docs')) {
            Schema::create('docs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('title', 180);
                $table->string('category', 64)->default('General');
                $table->longText('content')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('custom_fields')) {
            Schema::create('custom_fields', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->string('name', 80);
                $table->string('field_type', 24)->default('text');
                $table->json('options')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('saved_views')) {
            Schema::create('saved_views', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('name', 80);
                $table->json('filters');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('releases')) {
            Schema::create('releases', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->string('name', 80);
                $table->string('status', 24)->default('planned');
                $table->date('release_date')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('webhook_endpoints')) {
            Schema::create('webhook_endpoints', function (Blueprint $table) {
                $table->id();
                $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
                $table->string('name', 120);
                $table->string('target_url', 255);
                $table->string('event_type', 64)->default('all');
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('intake_forms')) {
            Schema::create('intake_forms', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->string('token', 64)->unique();
                $table->string('title', 140);
                $table->text('description')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('intake_forms');
        Schema::dropIfExists('webhook_endpoints');
        Schema::dropIfExists('releases');
        Schema::dropIfExists('saved_views');
        Schema::dropIfExists('custom_fields');
        Schema::dropIfExists('docs');

        Schema::table('tasks', function (Blueprint $table) {
            foreach (['pr_url', 'version_tag', 'custom_fields', 'recurrence_rule', 'cover_color'] as $col) {
                if (Schema::hasColumn('tasks', $col)) {
                    $table->dropColumn($col);
                }
            }
            if (Schema::hasColumn('tasks', 'parent_id')) {
                $table->dropConstrainedForeignId('parent_id');
            }
        });
    }
};
