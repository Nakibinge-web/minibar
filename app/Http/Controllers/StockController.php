<?php

namespace App\Http\Controllers;

use App\Concerns\ManagesTransactions;
use App\Http\Requests\Stock\RestockRequest;
use App\Http\Requests\Stock\StockAdjustmentRequest;
use App\Models\Bottle;
use App\Models\StockMovement;
use App\Services\StockMovementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class StockController extends Controller
{
    use ManagesTransactions;
    
    protected StockMovementService $stockMovementService;

    public function __construct(StockMovementService $stockMovementService)
    {
        $this->stockMovementService = $stockMovementService;
    }

    /**
     * Display stock management interface
     */
    public function index(Request $request): Response
    {
        $bottles = Bottle::with(['stockMovements' => function ($query) {
            $query->latest()->limit(5);
        }])
        ->when($request->search, function ($query, $search) {
            $query->where('name', 'like', "%{$search}%")
                  ->orWhere('type', 'like', "%{$search}%");
        })
        ->when($request->low_stock_only, function ($query) {
            $query->whereRaw('current_stock <= low_stock_threshold');
        })
        ->orderBy('name')
        ->paginate(20);

        return Inertia::render('stock/index', [
            'bottles' => $bottles,
            'filters' => $request->only(['search', 'low_stock_only'])
        ]);
    }

    /**
     * Show stock history for a specific bottle
     */
    public function show(Request $request, Bottle $bottle): Response
    {
        $movements = $this->stockMovementService->getStockHistory(
            $bottle->id,
            $request->movement_type,
            $request->limit ?? 50
        );

        return Inertia::render('stock/show', [
            'bottle' => $bottle,
            'movements' => $movements,
            'filters' => $request->only(['movement_type', 'limit'])
        ]);
    }

    /**
     * Restock a bottle
     */
    public function restock(RestockRequest $request): JsonResponse
    {
        try {
            $stockMovement = $this->stockMovementService->recordRestock(
                $request->bottle_id,
                Auth::id(),
                $request->quantity,
                $request->notes
            );

            $bottle = $stockMovement->bottle->fresh();

            return response()->json([
                'success' => true,
                'message' => "Successfully restocked {$request->quantity} units of {$bottle->name}",
                'data' => [
                    'stock_movement' => $stockMovement->load(['bottle', 'user']),
                    'bottle' => $bottle
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to restock: ' . $e->getMessage()
            ], 422);
        }
    }

    /**
     * Adjust stock levels (can be positive or negative)
     */
    public function adjust(StockAdjustmentRequest $request): JsonResponse
    {
        try {
            $stockMovement = $this->stockMovementService->recordAdjustment(
                $request->bottle_id,
                Auth::id(),
                $request->quantity_change,
                $request->notes
            );

            $bottle = $stockMovement->bottle->fresh();
            $adjustmentType = $request->quantity_change > 0 ? 'increased' : 'decreased';
            $quantity = abs($request->quantity_change);

            return response()->json([
                'success' => true,
                'message' => "Successfully {$adjustmentType} stock by {$quantity} units for {$bottle->name}",
                'data' => [
                    'stock_movement' => $stockMovement->load(['bottle', 'user']),
                    'bottle' => $bottle
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to adjust stock: ' . $e->getMessage()
            ], 422);
        }
    }

    /**
     * Get stock movement history with filtering
     */
    public function history(Request $request): JsonResponse
    {
        $request->validate([
            'bottle_id' => 'nullable|exists:bottles,id',
            'movement_type' => 'nullable|in:sale,restock,adjustment',
            'user_id' => 'nullable|exists:users,id',
            'date_from' => 'nullable|date',
            'date_to' => 'nullable|date|after_or_equal:date_from',
            'limit' => 'nullable|integer|min:1|max:500'
        ]);

        try {
            if ($request->bottle_id) {
                $movements = $this->stockMovementService->getStockHistory(
                    $request->bottle_id,
                    $request->movement_type,
                    $request->limit ?? 50
                );
            } else {
                $movements = $this->stockMovementService->getAllStockMovements(
                    $request->movement_type,
                    $request->user_id,
                    $request->date_from,
                    $request->date_to,
                    $request->limit ?? 100
                );
            }

            return response()->json([
                'success' => true,
                'data' => $movements
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve stock history: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Validate stock consistency for a bottle
     */
    public function validateConsistency(int $bottle_id): JsonResponse
    {
        try {
            $bottle = Bottle::findOrFail($bottle_id);
            $isConsistent = $this->stockMovementService->validateStockConsistency($bottle->id);

            return response()->json([
                'success' => true,
                'data' => [
                    'bottle_id' => $bottle->id,
                    'bottle_name' => $bottle->name,
                    'is_consistent' => $isConsistent,
                    'current_stock' => $bottle->current_stock
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to validate stock consistency: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get low stock bottles
     */
    public function lowStock(): JsonResponse
    {
        try {
            $lowStockBottles = Bottle::whereRaw('current_stock <= low_stock_threshold')
                ->with(['stockMovements' => function ($query) {
                    $query->latest()->limit(3);
                }])
                ->orderBy('current_stock', 'asc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $lowStockBottles
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve low stock bottles: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get stock summary statistics
     */
    public function summary(): JsonResponse
    {
        try {
            $totalBottles = Bottle::count();
            $lowStockCount = Bottle::whereRaw('current_stock <= low_stock_threshold')->count();
            $outOfStockCount = Bottle::where('current_stock', 0)->count();
            $totalStockValue = Bottle::selectRaw('SUM(current_stock * purchase_price) as total_value')
                ->value('total_value') ?? 0;

            $recentMovements = StockMovement::with(['bottle', 'user'])
                ->latest()
                ->limit(10)
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'total_bottles' => $totalBottles,
                    'low_stock_count' => $lowStockCount,
                    'out_of_stock_count' => $outOfStockCount,
                    'total_stock_value' => round($totalStockValue, 2),
                    'recent_movements' => $recentMovements
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve stock summary: ' . $e->getMessage()
            ], 500);
        }
    }
}