<?php

namespace App\Services;

use App\Concerns\ManagesTransactions;
use App\Models\Bottle;
use App\Models\Transaction;
use App\Models\User;
use App\Exceptions\InsufficientStockException;
use App\Exceptions\TransactionException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class TransactionService
{
    use ManagesTransactions;
    
    protected StockMovementService $stockMovementService;

    public function __construct(StockMovementService $stockMovementService)
    {
        $this->stockMovementService = $stockMovementService;
    }

    /**
     * Record a sales transaction with automatic stock validation and profit calculation
     *
     * @param int $bottleId
     * @param int $userId
     * @param int $quantity
     * @param \DateTime|null $transactionDate
     * @return Transaction
     * @throws InvalidArgumentException
     * @throws InsufficientStockException
     * @throws TransactionException
     * @throws ModelNotFoundException
     */
    public function recordSale(int $bottleId, int $userId, int $quantity, ?\DateTime $transactionDate = null): Transaction
    {
        // Validate inputs
        if ($quantity <= 0) {
            throw new InvalidArgumentException('Quantity must be positive');
        }

        // Get bottle and validate existence
        $bottle = Bottle::findOrFail($bottleId);
        
        // Validate user exists
        User::findOrFail($userId);

        // Validate stock availability
        if ($bottle->current_stock < $quantity) {
            throw new InsufficientStockException($bottleId, $quantity, $bottle->current_stock);
        }

        // Use current timestamp if no transaction date provided
        $transactionDate = $transactionDate ?? now();

        // Calculate amounts using the bottle's current selling price
        $unitPrice = $bottle->selling_price;
        $totalAmount = Transaction::calculateTotalAmount($unitPrice, $quantity);
        $profitAmount = Transaction::calculateProfitAmount(
            $bottle->selling_price,
            $bottle->purchase_price,
            $quantity
        );

        // Use database transaction to ensure data consistency
        try {
            return DB::transaction(function () use (
                $bottleId,
                $userId,
                $quantity,
                $unitPrice,
                $totalAmount,
                $profitAmount,
                $transactionDate,
                $bottle
            ) {
                // Create the transaction record
                $transaction = Transaction::create([
                    'bottle_id' => $bottleId,
                    'user_id' => $userId,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'total_amount' => $totalAmount,
                    'profit_amount' => $profitAmount,
                    'transaction_date' => $transactionDate,
                ]);

                // Record stock movement
                $this->stockMovementService->recordSale(
                    $bottleId,
                    $userId,
                    $quantity,
                    $transaction->id
                );

                return $transaction;
            });
        } catch (\Exception $e) {
            if ($e instanceof InsufficientStockException) {
                throw $e;
            }
            throw new TransactionException(
                'Failed to record transaction: ' . $e->getMessage(),
                [
                    'bottle_id' => $bottleId,
                    'user_id' => $userId,
                    'quantity' => $quantity,
                ],
                'TRANSACTION_FAILED'
            );
        }
    }
    /**
     * Record multiple sales transactions in a single operation
     *
     * @param array $items Array of items with bottle_id and quantity
     * @param int $userId
     * @param \DateTime|null $transactionDate
     * @return array Array of created transactions
     * @throws InvalidArgumentException
     * @throws InsufficientStockException
     * @throws TransactionException
     */
    public function recordBulkSale(array $items, int $userId, ?\DateTime $transactionDate = null, float $discountAmount = 0): array
    {
        if (empty($items)) {
            throw new InvalidArgumentException('At least one item is required');
        }

        User::findOrFail($userId);

        $transactionDate = $transactionDate ?? now();

        $bottles = [];
        foreach ($items as $item) {
            if (!isset($item['bottle_id']) || !isset($item['quantity'])) {
                throw new InvalidArgumentException('Each item must have bottle_id and quantity');
            }
            if ($item['quantity'] <= 0) {
                throw new InvalidArgumentException('Quantity must be positive');
            }

            $bottle = Bottle::findOrFail($item['bottle_id']);

            if ($bottle->current_stock < $item['quantity']) {
                throw new InsufficientStockException(
                    $item['bottle_id'],
                    $item['quantity'],
                    $bottle->current_stock
                );
            }

            $bottles[$item['bottle_id']] = $bottle;
        }

        // Pre-calculate each item's subtotal for proportional discount distribution
        $itemSubtotals = [];
        $grandTotal = 0;
        foreach ($items as $item) {
            $subtotal = $bottles[$item['bottle_id']]->selling_price * $item['quantity'];
            $itemSubtotals[$item['bottle_id']] = $subtotal;
            $grandTotal += $subtotal;
        }

        try {
            return DB::transaction(function () use ($items, $userId, $transactionDate, $bottles, $discountAmount, $itemSubtotals, $grandTotal) {
                $transactions = [];

                foreach ($items as $item) {
                    $bottle = $bottles[$item['bottle_id']];
                    $quantity = $item['quantity'];

                    // Distribute discount proportionally by item subtotal
                    $itemDiscount = $grandTotal > 0
                        ? round(($itemSubtotals[$item['bottle_id']] / $grandTotal) * $discountAmount, 2)
                        : 0;

                    $unitPrice = $bottle->selling_price;
                    $totalAmount = Transaction::calculateTotalAmount($unitPrice, $quantity, $itemDiscount);
                    $profitAmount = Transaction::calculateProfitAmount(
                        $bottle->selling_price,
                        $bottle->purchase_price,
                        $quantity,
                        $itemDiscount
                    );

                    $transaction = Transaction::create([
                        'bottle_id' => $item['bottle_id'],
                        'user_id' => $userId,
                        'quantity' => $quantity,
                        'unit_price' => $unitPrice,
                        'total_amount' => $totalAmount,
                        'discount_amount' => $itemDiscount,
                        'profit_amount' => $profitAmount,
                        'transaction_date' => $transactionDate,
                    ]);

                    $this->stockMovementService->recordSale(
                        $item['bottle_id'],
                        $userId,
                        $quantity,
                        $transaction->id
                    );

                    $transactions[] = $transaction;
                }

                return $transactions;
            });
        } catch (\Exception $e) {
            if ($e instanceof InsufficientStockException || $e instanceof InvalidArgumentException) {
                throw $e;
            }
            throw new TransactionException(
                'Failed to record bulk transaction: ' . $e->getMessage(),
                ['items' => $items, 'user_id' => $userId],
                'BULK_TRANSACTION_FAILED'
            );
        }
    }


    /**
     * Validate stock availability for a potential sale
     *
     * @param int $bottleId
     * @param int $quantity
     * @return bool
     * @throws ModelNotFoundException
     */
    public function validateStockAvailability(int $bottleId, int $quantity): bool
    {
        $bottle = Bottle::findOrFail($bottleId);
        return $bottle->current_stock >= $quantity;
    }

    /**
     * Get available stock for a bottle
     *
     * @param int $bottleId
     * @return int
     * @throws ModelNotFoundException
     */
    public function getAvailableStock(int $bottleId): int
    {
        $bottle = Bottle::findOrFail($bottleId);
        return $bottle->current_stock;
    }

    /**
     * Calculate potential profit for a sale without recording it
     *
     * @param int $bottleId
     * @param int $quantity
     * @return array
     * @throws ModelNotFoundException
     */
    public function calculatePotentialProfit(int $bottleId, int $quantity): array
    {
        $bottle = Bottle::findOrFail($bottleId);
        
        $totalAmount = Transaction::calculateTotalAmount($bottle->selling_price, $quantity);
        $profitAmount = Transaction::calculateProfitAmount(
            $bottle->selling_price,
            $bottle->purchase_price,
            $quantity
        );

        return [
            'unit_price' => $bottle->selling_price,
            'total_amount' => $totalAmount,
            'profit_amount' => $profitAmount,
            'profit_per_unit' => $bottle->selling_price - $bottle->purchase_price,
            'profit_margin_percentage' => $bottle->selling_price > 0 
                ? round((($bottle->selling_price - $bottle->purchase_price) / $bottle->selling_price) * 100, 2)
                : 0,
        ];
    }

    /**
     * Get transaction history with optional filtering
     *
     * @param array $filters
     * @return \Illuminate\Database\Eloquent\Collection
     */
    public function getTransactionHistory(array $filters = [])
    {
        $query = Transaction::with(['bottle', 'user'])->chronological();

        // Apply filters
        if (isset($filters['bottle_id'])) {
            $query->forBottle($filters['bottle_id']);
        }

        if (isset($filters['user_id'])) {
            $query->forUser($filters['user_id']);
        }

        if (isset($filters['start_date']) && isset($filters['end_date'])) {
            $query->dateRange($filters['start_date'], $filters['end_date']);
        }

        if (isset($filters['limit'])) {
            $query->limit($filters['limit']);
        }

        return $query->get();
    }

    /**
     * Get sales summary for a date range
     *
     * @param string $startDate
     * @param string $endDate
     * @return array
     */
    public function getSalesSummary(string $startDate, string $endDate): array
    {
        $transactions = Transaction::dateRange($startDate, $endDate)->get();

        return [
            'total_transactions' => $transactions->count(),
            'total_revenue' => $transactions->sum('total_amount'),
            'total_profit' => $transactions->sum('profit_amount'),
            'total_items_sold' => $transactions->sum('quantity'),
            'average_transaction_value' => $transactions->count() > 0 
                ? round($transactions->sum('total_amount') / $transactions->count(), 2)
                : 0,
        ];
    }

    /**
     * Get top selling bottles for a date range
     *
     * @param string $startDate
     * @param string $endDate
     * @param int $limit
     * @return \Illuminate\Support\Collection
     */
    public function getTopSellingBottles(string $startDate, string $endDate, int $limit = 10)
    {
        return Transaction::with('bottle')
            ->dateRange($startDate, $endDate)
            ->select('bottle_id', DB::raw('SUM(quantity) as total_sold'), DB::raw('SUM(total_amount) as total_revenue'))
            ->groupBy('bottle_id')
            ->orderBy('total_sold', 'desc')
            ->limit($limit)
            ->get();
    }
}