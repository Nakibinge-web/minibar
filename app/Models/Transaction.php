<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use InvalidArgumentException;

class Transaction extends Model
{
    use HasFactory;

    protected $fillable = [
        'bottle_id',
        'user_id',
        'quantity',
        'unit_price',
        'total_amount',
        'discount_amount',
        'profit_amount',
        'transaction_date'
    ];

    protected $casts = [
        'quantity' => 'integer',
        'unit_price' => 'decimal:2',
        'total_amount' => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'profit_amount' => 'decimal:2',
        'transaction_date' => 'datetime'
    ];

    /**
     * Get the bottle that was sold in this transaction
     */
    public function bottle(): BelongsTo
    {
        return $this->belongsTo(Bottle::class);
    }

    /**
     * Get the user who made this transaction
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Calculate total amount based on unit price, quantity, and optional discount
     */
    public static function calculateTotalAmount(float $unitPrice, int $quantity, float $discountAmount = 0): float
    {
        if ($unitPrice < 0) {
            throw new InvalidArgumentException('Unit price cannot be negative');
        }
        if ($quantity <= 0) {
            throw new InvalidArgumentException('Quantity must be positive');
        }
        if ($discountAmount < 0) {
            throw new InvalidArgumentException('Discount cannot be negative');
        }

        return round(max(0, ($unitPrice * $quantity) - $discountAmount), 2);
    }

    /**
     * Calculate profit amount based on selling price, purchase price, quantity, and optional discount
     */
    public static function calculateProfitAmount(float $sellingPrice, float $purchasePrice, int $quantity, float $discountAmount = 0): float
    {
        if ($sellingPrice < 0 || $purchasePrice < 0) {
            throw new InvalidArgumentException('Prices cannot be negative');
        }
        if ($quantity <= 0) {
            throw new InvalidArgumentException('Quantity must be positive');
        }

        $profitPerUnit = $sellingPrice - $purchasePrice;
        return round(max(0, ($profitPerUnit * $quantity) - $discountAmount), 2);
    }

    /**
     * Get the profit per unit for this transaction
     *
     * @return float
     */
    public function getProfitPerUnitAttribute(): float
    {
        if ($this->quantity <= 0) {
            return 0;
        }

        return round($this->profit_amount / $this->quantity, 2);
    }

    /**
     * Get the profit margin percentage for this transaction
     *
     * @return float
     */
    public function getProfitMarginPercentageAttribute(): float
    {
        if ($this->unit_price <= 0) {
            return 0;
        }

        $profitPerUnit = $this->profit_per_unit;
        return round(($profitPerUnit / $this->unit_price) * 100, 2);
    }

    /**
     * Check if this transaction is profitable
     *
     * @return bool
     */
    public function isProfitable(): bool
    {
        return $this->profit_amount > 0;
    }

    /**
     * Scope to filter transactions by date range
     *
     * @param \Illuminate\Database\Eloquent\Builder $query
     * @param string $startDate
     * @param string $endDate
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeDateRange($query, string $startDate, string $endDate)
    {
        return $query->whereBetween('transaction_date', [$startDate, $endDate]);
    }

    /**
     * Scope to filter transactions by bottle
     *
     * @param \Illuminate\Database\Eloquent\Builder $query
     * @param int $bottleId
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeForBottle($query, int $bottleId)
    {
        return $query->where('bottle_id', $bottleId);
    }

    /**
     * Scope to filter transactions by user
     *
     * @param \Illuminate\Database\Eloquent\Builder $query
     * @param int $userId
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeForUser($query, int $userId)
    {
        return $query->where('user_id', $userId);
    }

    /**
     * Scope to order transactions chronologically
     *
     * @param \Illuminate\Database\Eloquent\Builder $query
     * @param string $direction
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeChronological($query, string $direction = 'desc')
    {
        return $query->orderBy('transaction_date', $direction);
    }
}
