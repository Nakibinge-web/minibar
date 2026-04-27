<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Carbon\Carbon;

class LowStockAlert extends Model
{
    use HasFactory;

    protected $fillable = [
        'bottle_id',
        'threshold_level',
        'current_stock',
        'alert_status',
        'resolved_at'
    ];

    protected $casts = [
        'threshold_level' => 'integer',
        'current_stock' => 'integer',
        'resolved_at' => 'datetime'
    ];

    /**
     * Get the bottle associated with this alert
     */
    public function bottle(): BelongsTo
    {
        return $this->belongsTo(Bottle::class);
    }

    /**
     * Check if this alert is currently active
     */
    public function isActive(): bool
    {
        return $this->alert_status === 'active';
    }

    /**
     * Check if this alert has been resolved
     */
    public function isResolved(): bool
    {
        return $this->alert_status === 'resolved';
    }

    /**
     * Get the age of this alert in hours
     */
    public function getAgeInHours(): float
    {
        $endTime = $this->isResolved() ? $this->resolved_at : Carbon::now();
        return $this->created_at->diffInHours($endTime);
    }

    /**
     * Get the number of days this alert has been active
     */
    public function getDaysActive(): int
    {
        $endTime = $this->isResolved() ? $this->resolved_at : Carbon::now();
        return (int) $this->created_at->diffInDays($endTime);
    }

    /**
     * Get the severity level based on how far below threshold the stock is
     */
    public function getSeverityLevel(): string
    {
        if ($this->current_stock <= 0) {
            return 'critical';
        }
        
        $percentageBelow = (($this->threshold_level - $this->current_stock) / $this->threshold_level) * 100;
        
        if ($percentageBelow >= 75) {
            return 'high';
        } elseif ($percentageBelow >= 50) {
            return 'medium';
        } else {
            return 'low';
        }
    }

    /**
     * Scope to get only active alerts
     */
    public function scopeActive($query)
    {
        return $query->where('alert_status', 'active');
    }

    /**
     * Scope to get only resolved alerts
     */
    public function scopeResolved($query)
    {
        return $query->where('alert_status', 'resolved');
    }

    /**
     * Scope to get alerts by severity level
     */
    public function scopeBySeverity($query, string $severity)
    {
        // This is a complex scope that would need to be implemented with raw SQL
        // For now, we'll filter in the application layer
        return $query;
    }
}
