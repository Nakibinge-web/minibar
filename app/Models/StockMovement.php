<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockMovement extends Model
{
    use HasFactory;

    protected $fillable = [
        'bottle_id',
        'user_id',
        'movement_type',
        'quantity_change',
        'previous_stock',
        'new_stock',
        'reference_id',
        'notes'
    ];

    protected $casts = [
        'quantity_change' => 'integer',
        'previous_stock' => 'integer',
        'new_stock' => 'integer'
    ];

    /**
     * The attributes that should be validated
     */
    public static function rules(): array
    {
        return [
            'bottle_id' => 'required|exists:bottles,id',
            'user_id' => 'required|exists:users,id',
            'movement_type' => 'required|in:sale,restock,adjustment',
            'quantity_change' => 'required|integer',
            'previous_stock' => 'required|integer|min:0',
            'new_stock' => 'required|integer|min:0',
            'reference_id' => 'nullable|integer',
            'notes' => 'nullable|string|max:1000'
        ];
    }

    /**
     * Boot the model and add model events
     */
    protected static function boot()
    {
        parent::boot();

        // Validate stock calculation consistency before saving
        static::saving(function ($stockMovement) {
            $expectedNewStock = $stockMovement->previous_stock + $stockMovement->quantity_change;
            
            if ($stockMovement->new_stock !== $expectedNewStock) {
                throw new \InvalidArgumentException(
                    "Stock calculation inconsistency. Expected: {$expectedNewStock}, Got: {$stockMovement->new_stock}"
                );
            }

            // Validate movement type constraints
            if ($stockMovement->movement_type === 'sale' && $stockMovement->quantity_change > 0) {
                throw new \InvalidArgumentException("Sale movements must have negative quantity change");
            }

            if ($stockMovement->movement_type === 'restock' && $stockMovement->quantity_change < 0) {
                throw new \InvalidArgumentException("Restock movements must have positive quantity change");
            }
        });
    }

    /**
     * Get the bottle associated with this stock movement
     */
    public function bottle(): BelongsTo
    {
        return $this->belongsTo(Bottle::class);
    }

    /**
     * Get the user who made this stock movement
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Scope to filter by movement type
     */
    public function scopeOfType($query, string $type)
    {
        return $query->where('movement_type', $type);
    }

    /**
     * Scope to filter by date range
     */
    public function scopeBetweenDates($query, string $from, string $to)
    {
        return $query->whereBetween('created_at', [$from, $to]);
    }

    /**
     * Get formatted movement description
     */
    public function getDescriptionAttribute(): string
    {
        $action = match($this->movement_type) {
            'sale' => 'Sold',
            'restock' => 'Restocked',
            'adjustment' => 'Adjusted',
            default => 'Unknown'
        };

        $quantity = abs($this->quantity_change);
        return "{$action} {$quantity} units";
    }
}
