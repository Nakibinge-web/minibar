<?php

namespace App\Http\Controllers;

use App\Concerns\ManagesTransactions;
use App\Http\Requests\Transaction\SaleRequest;
use App\Models\Bottle;
use App\Models\Transaction;
use App\Services\TransactionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class SalesController extends Controller
{
    use ManagesTransactions;
    
    protected TransactionService $transactionService;

    public function __construct(TransactionService $transactionService)
    {
        $this->transactionService = $transactionService;
    }

    /**
     * Display the sales management interface
     */
    public function index(): Response
    {
        return Inertia::render('sales/index', [
            'bottles' => Bottle::where('current_stock', '>', 0)
                ->orderBy('name')
                ->get(['id', 'name', 'type', 'size', 'selling_price', 'current_stock']),
            'allBottles' => Bottle::orderBy('name')->get(['id', 'name']),
            'users' => \App\Models\User::orderBy('name')->get(['id', 'name']),
        ]);
    }

    /**
     * Record a new sale transaction (supports multiple bottles)
     */
    public function store(SaleRequest $request): JsonResponse
    {
        try {
            $items = $request->validated('items');
            $transactionDate = $request->validated('transaction_date') ? 
                new \DateTime($request->validated('transaction_date')) : null;
            $discountAmount = (float) ($request->validated('discount_amount') ?? 0);

            $transactions = $this->transactionService->recordBulkSale(
                $items,
                Auth::id(),
                $transactionDate,
                $discountAmount
            );

            // Load relationships for all transactions
            foreach ($transactions as $transaction) {
                $transaction->load(['bottle', 'user']);
            }

            return response()->json([
                'success' => true,
                'message' => count($transactions) === 1 
                    ? 'Sale recorded successfully' 
                    : count($transactions) . ' sales recorded successfully',
                'data' => $transactions,
            ], 201);

        } catch (\InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'code' => 'VALIDATION_ERROR'
            ], 422);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to record sale transaction',
                'code' => 'TRANSACTION_ERROR'
            ], 500);
        }
    }

    /**
     * Display transaction history with filtering
     */
    public function history(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'bottle_id' => 'nullable|integer|exists:bottles,id',
            'user_id' => 'nullable|integer|exists:users,id',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'limit' => 'nullable|integer|min:1|max:1000',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100',
        ]);

        try {
            // Use pagination if requested
            if (isset($filters['page']) || isset($filters['per_page'])) {
                $perPage = $filters['per_page'] ?? 15;
                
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
                
                $transactions = $query->paginate($perPage);
                
                return response()->json([
                    'success' => true,
                    'data' => $transactions,
                ]);
            }

            // Use collection-based filtering for non-paginated requests
            $transactions = $this->transactionService->getTransactionHistory($filters);

            return response()->json([
                'success' => true,
                'data' => $transactions,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve transaction history',
                'code' => 'RETRIEVAL_ERROR'
            ], 500);
        }
    }

    /**
     * Get sales summary for a date range
     */
    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
        ]);

        try {
            $summary = $this->transactionService->getSalesSummary(
                $validated['start_date'],
                $validated['end_date']
            );

            return response()->json([
                'success' => true,
                'data' => $summary,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate sales summary',
                'code' => 'SUMMARY_ERROR'
            ], 500);
        }
    }

    /**
     * Get top selling bottles for a date range
     */
    public function topSelling(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'limit' => 'nullable|integer|min:1|max:50',
        ]);

        try {
            $topSelling = $this->transactionService->getTopSellingBottles(
                $validated['start_date'],
                $validated['end_date'],
                $validated['limit'] ?? 10
            );

            return response()->json([
                'success' => true,
                'data' => $topSelling,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve top selling bottles',
                'code' => 'TOP_SELLING_ERROR'
            ], 500);
        }
    }

    /**
     * Validate stock availability for a potential sale
     */
    public function validateStock(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bottle_id' => 'required|integer|exists:bottles,id',
            'quantity' => 'required|integer|min:1',
        ]);

        try {
            $isAvailable = $this->transactionService->validateStockAvailability(
                $validated['bottle_id'],
                $validated['quantity']
            );

            $availableStock = $this->transactionService->getAvailableStock(
                $validated['bottle_id']
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'is_available' => $isAvailable,
                    'available_stock' => $availableStock,
                    'requested_quantity' => $validated['quantity'],
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to validate stock availability',
                'code' => 'STOCK_VALIDATION_ERROR'
            ], 500);
        }
    }

    /**
     * Calculate potential profit for a sale without recording it
     */
    public function calculateProfit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bottle_id' => 'required|integer|exists:bottles,id',
            'quantity' => 'required|integer|min:1',
        ]);

        try {
            $profitCalculation = $this->transactionService->calculatePotentialProfit(
                $validated['bottle_id'],
                $validated['quantity']
            );

            return response()->json([
                'success' => true,
                'data' => $profitCalculation,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to calculate potential profit',
                'code' => 'PROFIT_CALCULATION_ERROR'
            ], 500);
        }
    }

    /**
     * Update a transaction's quantity, discount, and date
     */
    public function update(Request $request, Transaction $transaction): JsonResponse
    {
        $validated = $request->validate([
            'quantity'         => 'required|integer|min:1|max:1000',
            'discount_amount'  => 'nullable|numeric|min:0',
            'transaction_date' => 'nullable|date|before_or_equal:now',
        ]);

        try {
            $bottle = $transaction->bottle;
            $quantity = $validated['quantity'];
            $discountAmount = (float) ($validated['discount_amount'] ?? 0);

            // Stock check: allow the original quantity back, then check new quantity
            $stockAvailable = $bottle->current_stock + $transaction->quantity;
            if ($quantity > $stockAvailable) {
                return response()->json([
                    'success' => false,
                    'message' => "Only {$stockAvailable} units available.",
                ], 422);
            }

            $unitPrice = $transaction->unit_price;
            $totalAmount = \App\Models\Transaction::calculateTotalAmount($unitPrice, $quantity, $discountAmount);
            $profitAmount = \App\Models\Transaction::calculateProfitAmount(
                $bottle->selling_price,
                $bottle->purchase_price,
                $quantity,
                $discountAmount
            );

            // Adjust stock: reverse old quantity, apply new quantity
            $stockDiff = $transaction->quantity - $quantity;
            $bottle->increment('current_stock', $stockDiff);

            $transaction->update([
                'quantity'         => $quantity,
                'discount_amount'  => $discountAmount,
                'total_amount'     => $totalAmount,
                'profit_amount'    => $profitAmount,
                'transaction_date' => now(),
            ]);

            $transaction->load(['bottle', 'user']);

            return response()->json([
                'success' => true,
                'message' => 'Transaction updated successfully.',
                'data'    => $transaction,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update transaction.',
            ], 500);
        }
    }

    /**
     * Delete a transaction and restore stock
     */
    public function destroy(Transaction $transaction): JsonResponse
    {
        try {
            // Restore stock
            $transaction->bottle->increment('current_stock', $transaction->quantity);
            $transaction->delete();

            return response()->json([
                'success' => true,
                'message' => 'Transaction deleted successfully.',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete transaction.',
            ], 500);
        }
    }

    /**
     * Show a specific transaction
     */
    public function show(Transaction $transaction): JsonResponse
    {
        try {
            $transaction->load(['bottle', 'user']);

            return response()->json([
                'success' => true,
                'data' => $transaction,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve transaction details',
                'code' => 'RETRIEVAL_ERROR'
            ], 500);
        }
    }

    /**
     * Get recent transactions for dashboard display
     */
    public function recent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'limit' => 'nullable|integer|min:1|max:50',
        ]);

        try {
            $transactions = $this->transactionService->getTransactionHistory([
                'limit' => $validated['limit'] ?? 10,
            ]);

            return response()->json([
                'success' => true,
                'data' => $transactions,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve recent transactions',
                'code' => 'RETRIEVAL_ERROR'
            ], 500);
        }
    }
}