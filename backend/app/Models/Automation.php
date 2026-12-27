<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Automation extends Model
{
    protected $fillable = [
        'workspace_id',
        'project_id',
        'name',
        'trigger_event',
        'conditions',
        'action_type',
        'action_payload',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'conditions' => 'array',
            'action_payload' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
