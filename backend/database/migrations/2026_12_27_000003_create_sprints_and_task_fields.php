<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('sprints')) {
            Schema::create('sprints', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_id')->constrained()->cascadeOnDelete();
                $table->string('name');
                $table->text('goal')->nullable();
                $table->enum('status', ['planned', 'active', 'completed'])->default('planned');
                $table->date('start_date')->nullable();
                $table->date('end_date')->nullable();
                $table->timestamps();
            });
        }

        Schema::table('tasks', function (Blueprint $table) {
            if (! Schema::hasColumn('tasks', 'sprint_id')) {
                $table->foreignId('sprint_id')->nullable()->after('milestone_id')->constrained()->nullOnDelete();
            }
            if (! Schema::hasColumn('tasks', 'issue_type')) {
                $table->enum('issue_type', ['epic', 'story', 'task', 'bug'])->default('task')->after('priority');
            }
            if (! Schema::hasColumn('tasks', 'story_points')) {
                $table->unsignedTinyInteger('story_points')->nullable()->after('estimated_minutes');
            }
            if (! Schema::hasColumn('tasks', 'completed_at')) {
                $table->timestamp('completed_at')->nullable()->after('position');
            }
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (Schema::hasColumn('tasks', 'sprint_id')) {
                $table->dropConstrainedForeignId('sprint_id');
            }
            foreach (['issue_type', 'story_points', 'completed_at'] as $col) {
                if (Schema::hasColumn('tasks', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::dropIfExists('sprints');
    }
};
