<?php

namespace App\Services;

use App\Concerns\ManagesTransactions;
use App\Models\Bottle;
use App\Models\StockMovement;
use App\Models\User;
use App\Exceptions\StockOperationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class StockMovementService
{
    use ManagesTransactions;
    
    protected AlertService $alertService;

    public function __construct(AlertService $alertService)
    {
        $this->alertService = $alertService;
    }

    /**
     * Record a stock movement with audit trail and transaction safety
     *
     * @param int $bottleId
     * @param int $userId
     * @param string $movementType
     * @param int $quantityChange
     * @param int|null $referenceId
     * @param string|null $notes
     * @return StockMovement
     * @throws ModelNotFoundException
     * @throws InvalidArgumentException
     * @throws StockOperationException
     */
    public function recordStockMovement(
        int $bottleId,
        int $userId,
        string $movementType,
        int $quantityChange,
        ?int $referenceId = null,
        ?string $notes = null
    ): StockMovement {
        // Validate movement type
        $validMovementTypes = ['sale', 'restock', 'adjustment'];
        if (!in_array($movementType, $validMovementTypes)) {
            throw new InvalidArgumentException("Invalid movement type: {$movementType}");
        }

        // Validate quantity change based on movement type
        if ($movementType === 'sale' && $quantityChange > 0) {
            throw new InvalidArgumentException("Sale movements must have negative quantity change");
        }
        
        if ($movementType === 'restock' && $quantityChange < 0) {
            throw new InvalidArgumentException("Restock movements must have positive quantity change");
        }

        try {
            return DB::transaction(function () use (
                $bottleId,
                $userId,
                $movementType,
                $quantityChange,
                $referenceId,
                $notes
            ) {
                // Lock the bottle row for update to prevent race conditions
                $bottle = Bottle::lockForUpdate()->findOrFail($bottleId);
                
                // Verify user exists
                User::findOrFail($userId);
                
                $previousStock = $bottle->current_stock;
                $newStock = $previousStock + $quantityChange;
                
                // Prevent negative stock levels
                if ($newStock < 0) {
                    throw new StockOperationException(
                        $movementType,
                        $bottleId,
                        "Insufficient stock for operation",
                        [
                            'current_stock' => $previousStock,
                            'requested_change' => $quantityChange,
                            'resulting_stock' => $newStock,
                        ]
                    );
                }
                
                // Create stock movement record
                $stockMovement = StockMovement::create([
                    'bottle_id' => $bottleId,
                    'user_id' => $userId,
                    'movement_type' => $movementType,
                    'quantity_change' => $quantityChange,
                    'previous_stock' => $previousStock,
                    'new_stock' => $newStock,
                    'reference_id' => $referenceId,
                    'notes' => $notes,
                ]);
                
                // Update bottle stock level
                $bottle->update(['current_stock' => $newStock]);
                
                // Check and update alerts after stock change
                $this->alertService->checkAndUpdateAlerts($bottleId);
                
                return $stockMovement;
            });
        } catch (\Exception $e) {
            if ($e instanceof StockOperationException || $e instanceof InvalidArgumentException) {
                throw $e;
            }
            throw new StockOperationException(
                $movementType,
                $bottleId,
                'Failed to record stock movement: ' . $e->getMessage(),
                ['quantity_change' => $quantityChange]
            );
        }
    }

    /**
     * Record a sale movement (negative quantity change)
     *
     * @param int $bottleId
     * @param int $userId
     * @param int $quantitySold
     * @param int|null $transactionId
     * @return StockMovement
     */
    public function recordSale(int $bottleId, int $userId, int $quantitySold, ?int $transactionId = null): StockMovement
    {
        return $this->recordStockMovement(
            $bottleId,
            $userId,
            'sale',
            -abs($quantitySold), // Ensure negative value
            $transactionId,
            "Sale of {$quantitySold} units"
        );
    }

    /**
     * Record a restock movement (positive quantity change)
     *
     * @param int $bottleId
     * @param int $userId
     * @param int $quantityAdded
     * @param string|null $notes
     * @return StockMovement
     */
    public function recordRestock(int $bottleId, int $userId, int $quantityAdded, ?string $notes = null): StockMovement
    {
        return $this->recordStockMovement(
            $bottleId,
            $userId,
            'restock',
            abs($quantityAdded), // Ensure positive value
            null,
            $notes ?? "Restocked {$quantityAdded} units"
        );
    }

    /**
     * Record a stock adjustment (can be positive or negative)
     *
     * @param int $bottleId
     * @param int $userId
     * @param int $quantityChange
     * @param string|null $notes
     * @return StockMovement
     */
    public function recordAdjustment(int $bottleId, int $userId, int $quantityChange, ?string $notes = null): StockMovement
    {
        $adjustmentType = $quantityChange >= 0 ? 'increase' : 'decrease';
        
        return $this->recordStockMovement(
            $bottleId,
            $userId,
            'adjustment',
            $quantityChange,
            null,
            $notes ?? "Stock adjustment ({$adjustmentType}): {$quantityChange} units"
        );
    }

    /**
     * Get stock movement history for a bottle with optional filtering
     *
     * @param int $bottleId
     * @param string|null $movementType
     * @param int $limit
     * @return \Illuminate\Database\Eloquent\Collection
     */
    public function getStockHistory(int $bottleId, ?string $movementType = null, int $limit = 50)
    {
        $query = StockMovement::with(['bottle', 'user'])
            ->where('bottle_id', $bottleId)
            ->orderBy('created_at', 'desc');

        if ($movementType) {
            $query->where('movement_type', $movementType);
        }

        return $query->limit($limit)->get();
    }

    /**
     * Get all stock movements with optional filtering
     *
     * @param string|null $movementType
     * @param int|null $userId
     * @param string|null $dateFrom
     * @param string|null $dateTo
     * @param int $limit
     * @return \Illuminate\Database\Eloquent\Collection
     */
    public function getAllStockMovements(
        ?string $movementType = null,
        ?int $userId = null,
        ?string $dateFrom = null,
        ?string $dateTo = null,
        int $limit = 100
    ) {
        $query = StockMovement::with(['bottle', 'user'])
            ->orderBy('created_at', 'desc');

        if ($movementType) {
            $query->where('movement_type', $movementType);
        }

        if ($userId) {
            $query->where('user_id', $userId);
        }

        if ($dateFrom) {
            $query->where('created_at', '>=', $dateFrom);
        }

        if ($dateTo) {
            $query->where('created_at', '<=', $dateTo);
        }

        return $query->limit($limit)->get();
    }

    /**
     * Validate stock consistency for a bottle
     *
     * @param int $bottleId
     * @return bool
     */
    public function validateStockConsistency(int $bottleId): bool
    {
        $bottle = Bottle::findOrFail($bottleId);
        
        // Get all stock movements for this bottle in chronological order
        $movements = StockMovement::where('bottle_id', $bottleId)
            ->orderBy('created_at', 'asc')
            ->get();

        if ($movements->isEmpty()) {
            // No movements, stock should be whatever is currently set
            return true;
        }

        // Calculate expected stock based on movements
        $expectedStock = $movements->first()->previous_stock;
        
        foreach ($movements as $movement) {
            if ($movement->previous_stock !== $expectedStock) {
                return false;
            }
            
            $expectedStock += $movement->quantity_change;
            
            if ($movement->new_stock !== $expectedStock) {
                return false;
            }
        }

        // Final check: current bottle stock should match last movement's new_stock
        return $bottle->current_stock === $movements->last()->new_stock;
    }
}