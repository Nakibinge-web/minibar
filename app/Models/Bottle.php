<?php

namespace App\Models;

use App\Concerns\HasOptimisticLocking;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Bottle extends Model
{
    use HasFactory, HasOptimisticLocking;

    protected $fillable = [
        'name',
        'type',
        'size',
        'purchase_price',
        'selling_price',
        'current_stock',
        'low_stock_threshold',
        'version'
    ];

    protected $casts = [
        'purchase_price' => 'decimal:2',
        'selling_price' => 'decimal:2',
        'current_stock' => 'integer',
        'low_stock_threshold' => 'integer',
        'version' => 'integer'
    ];

    protected $appends = [
        'profit_margin',
        'is_low_stock'
    ];

    /**
     * Get all transactions for this bottle
     */
    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    /**
     * Get all stock movements for this bottle
     */
    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    /**
     * Get all low stock alerts for this bottle
     */
    public function lowStockAlerts(): HasMany
    {
        return $this->hasMany(LowStockAlert::class);
    }

    /**
     * Calculate profit margin for this bottle
     */
    public function getProfitMarginAttribute(): float
    {
        return $this->selling_price - $this->purchase_price;
    }

    /**
     * Check if this bottle is currently low on stock
     */
    public function getIsLowStockAttribute(): bool
    {
        return $this->current_stock <= $this->low_stock_threshold;
    }

    /**
     * Check if this bottle is currently low on stock (method version for backwards compatibility)
     */
    public function isLowStock(): bool
    {
        return $this->is_low_stock;
    }
}
