<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserPreference extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'preference_key',
        'preference_value',
        'preference_type'
    ];

    protected $casts = [
        'preference_value' => 'array',
    ];

    /**
     * Get the user that owns this preference
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Scope to filter preferences by type
     */
    public function scopeOfType($query, string $type)
    {
        return $query->where('preference_type', $type);
    }

    /**
     * Scope to filter preferences by key
     */
    public function scopeWithKey($query, string $key)
    {
        return $query->where('preference_key', $key);
    }

    /**
     * Get preference value with default fallback
     */
    public function getValueWithDefault($default = null)
    {
        return $this->preference_value ?? $default;
    }
}
