<?php

namespace App\Http\Controllers;

use App\Concerns\ManagesTransactions;
use App\Http\Requests\Inventory\BottleStoreRequest;
use App\Http\Requests\Inventory\BottleUpdateRequest;
use App\Models\Bottle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    use ManagesTransactions;
    /**
     * Display a listing of bottles with search and filtering.
     */
    public function index(Request $request): Response
    {
        $query = Bottle::query();

        // Search functionality
        if ($request->filled('search')) {
            $search = $request->get('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('type', 'like', "%{$search}%")
                  ->orWhere('size', 'like', "%{$search}%");
            });
        }

        // Filter by type
        if ($request->filled('type')) {
            $query->where('type', $request->get('type'));
        }

        // Filter by low stock
        if ($request->boolean('low_stock_only')) {
            $query->whereRaw('current_stock <= low_stock_threshold');
        }

        // Sort functionality
        $sortField = $request->get('sort', 'name');
        $sortDirection = $request->get('direction', 'asc');
        
        $allowedSortFields = ['name', 'type', 'size', 'purchase_price', 'selling_price', 'current_stock', 'created_at'];
        if (in_array($sortField, $allowedSortFields)) {
            $query->orderBy($sortField, $sortDirection);
        }

        $bottles = $query->paginate(15)->withQueryString();

        // Get unique types for filter dropdown
        $types = Bottle::distinct()->pluck('type')->sort()->values();

        return Inertia::render('inventory/index', [
            'bottles' => $bottles,
            'types' => $types,
            'filters' => $request->only(['search', 'type', 'low_stock_only', 'sort', 'direction']) ?: [],
        ]);
    }

    /**
     * Show the form for creating a new bottle.
     */
    public function create(): Response
    {
        return Inertia::render('inventory/create');
    }

    /**
     * Store a newly created bottle in storage.
     */
    public function store(BottleStoreRequest $request): JsonResponse
    {
        $bottle = Bottle::create($request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Bottle created successfully.',
            'data' => $bottle->load(['transactions', 'stockMovements', 'lowStockAlerts']),
        ], 201);
    }

    /**
     * Display the specified bottle.
     */
    public function show(Bottle $bottle): Response
    {
        $bottle->load([
            'transactions' => function ($query) {
                $query->with('user')->latest()->take(10);
            },
            'stockMovements' => function ($query) {
                $query->with('user')->latest()->take(10);
            },
            'lowStockAlerts' => function ($query) {
                $query->latest();
            }
        ]);

        return Inertia::render('inventory/show', [
            'bottle' => $bottle,
        ]);
    }

    /**
     * Show the form for editing the specified bottle.
     */
    public function edit(Bottle $bottle): Response
    {
        return Inertia::render('inventory/edit', [
            'bottle' => $bottle,
        ]);
    }

    /**
     * Update the specified bottle in storage.
     */
    public function update(BottleUpdateRequest $request, Bottle $bottle): JsonResponse
    {
        try {
            // Use optimistic locking if version is provided
            if ($request->has('version')) {
                $bottle->updateWithLock(
                    $request->except('version'),
                    $request->input('version')
                );
            } else {
                // Fallback to regular update if no version provided
                $bottle->update($request->validated());
            }

            return response()->json([
                'success' => true,
                'message' => 'Bottle updated successfully.',
                'data' => Bottle::with(['transactions', 'stockMovements', 'lowStockAlerts'])->find($bottle->id),
            ]);
        } catch (\App\Exceptions\ConcurrencyException $e) {
            return response()->json([
                'success' => false,
                'message' => 'The bottle has been modified by another user. Please refresh and try again.',
                'code' => 'CONCURRENCY_CONFLICT',
                'data' => [
                    'expected_version' => $e->getExpectedVersion(),
                    'actual_version' => $e->getActualVersion(),
                ]
            ], 409);
        }
    }

    /**
     * Remove the specified bottle from storage.
     */
    public function destroy(Bottle $bottle): \Illuminate\Http\RedirectResponse|\Illuminate\Http\JsonResponse
    {
        if ($bottle->transactions()->exists()) {
            if (request()->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete bottle with existing transactions.',
                ], 422);
            }
            return back()->withErrors(['delete' => 'Cannot delete bottle with existing transactions.']);
        }

        $name = $bottle->name;
        $bottle->delete();

        return redirect()->route('inventory.index')
            ->with('success', "{$name} has been deleted successfully.");
    }

    /**
     * Get bottles data for API consumption.
     */
    public function api(Request $request): JsonResponse
    {
        $query = Bottle::query();

        // Search functionality
        if ($request->filled('search')) {
            $search = $request->get('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('type', 'like', "%{$search}%")
                  ->orWhere('size', 'like', "%{$search}%");
            });
        }

        // Filter by type
        if ($request->filled('type')) {
            $query->where('type', $request->get('type'));
        }

        // Filter by low stock
        if ($request->boolean('low_stock_only')) {
            $query->whereRaw('current_stock <= low_stock_threshold');
        }

        // Sort functionality
        $sortField = $request->get('sort', 'name');
        $sortDirection = $request->get('direction', 'asc');
        
        $allowedSortFields = ['name', 'type', 'size', 'purchase_price', 'selling_price', 'current_stock', 'created_at'];
        if (in_array($sortField, $allowedSortFields)) {
            $query->orderBy($sortField, $sortDirection);
        }

        $bottles = $query->paginate($request->get('per_page', 15));

        return response()->json([
            'success' => true,
            'data' => $bottles,
        ]);
    }

    /**
     * Get low stock bottles for alerts.
     */
    public function lowStock(): JsonResponse
    {
        $lowStockBottles = Bottle::whereRaw('current_stock <= low_stock_threshold')
            ->orderBy('current_stock', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $lowStockBottles,
            'count' => $lowStockBottles->count(),
        ]);
    }
}