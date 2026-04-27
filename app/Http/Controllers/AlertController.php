<?php

namespace App\Http\Controllers;

use App\Http\Requests\Alert\BulkThresholdUpdateRequest;
use App\Http\Requests\Alert\ThresholdUpdateRequest;
use App\Models\LowStockAlert;
use App\Models\Bottle;
use App\Services\AlertService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AlertController extends Controller
{
    protected AlertService $alertService;

    public function __construct(AlertService $alertService)
    {
        $this->alertService = $alertService;
    }

    /**
     * Display a listing of alerts with filtering options.
     */
    public function index(Request $request): Response
    {
        $query = LowStockAlert::with('bottle');

        // Search by bottle name
        if ($request->filled('search')) {
            $search = $request->get('search');
            $query->whereHas('bottle', function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('type', 'like', "%{$search}%");
            });
        }

        // Filter by status
        if ($request->filled('status')) {
            $query->where('alert_status', $request->get('status'));
        }

        // Filter by bottle
        if ($request->filled('bottle_id')) {
            $query->where('bottle_id', $request->get('bottle_id'));
        }

        // Filter by severity (this would need to be calculated)
        $severity = $request->get('severity');

        // Sort functionality
        $sortField = $request->get('sort', 'created_at');
        $sortDirection = $request->get('direction', 'desc');
        
        $allowedSortFields = ['created_at', 'resolved_at', 'alert_status', 'current_stock', 'threshold_level'];
        if (in_array($sortField, $allowedSortFields)) {
            $query->orderBy($sortField, $sortDirection);
        }

        $alerts = $query->paginate(15)->withQueryString();

        // Add severity level and days active to each alert
        $alerts->getCollection()->transform(function ($alert) {
            $alert->severity = $alert->getSeverityLevel();
            $alert->days_active = $alert->getDaysActive();
            return $alert;
        });

        // Filter by severity if requested (done after pagination for simplicity)
        if ($severity) {
            $alerts->setCollection($alerts->getCollection()->filter(function ($alert) use ($severity) {
                return $alert->severity === $severity;
            }));
        }

        // Get bottles for filter dropdown
        $bottles = Bottle::select('id', 'name')->orderBy('name')->get();

        // Get alert statistics
        $statistics = $this->alertService->getAlertStatistics();

        return Inertia::render('alerts/index', [
            'alerts' => $alerts,
            'bottles' => $bottles,
            'statistics' => $statistics,
            'filters' => $request->only(['search', 'status', 'bottle_id', 'severity', 'sort', 'direction']),
        ]);
    }

    /**
     * Get alerts data for API consumption.
     */
    public function api(Request $request): JsonResponse
    {
        $status = $request->get('status');
        $bottleId = $request->get('bottle_id');
        $limit = $request->get('limit', 100);

        $alerts = $this->alertService->getAllAlerts($status, $bottleId, $limit);

        // Add severity level to each alert
        $alerts->transform(function ($alert) {
            $alert->severity = $alert->getSeverityLevel();
            return $alert;
        });

        return response()->json([
            'success' => true,
            'data' => $alerts,
            'count' => $alerts->count(),
        ]);
    }

    /**
     * Get only active alerts.
     */
    public function active(): JsonResponse
    {
        $activeAlerts = $this->alertService->getActiveAlerts();

        // Add severity level to each alert
        $activeAlerts->transform(function ($alert) {
            $alert->severity = $alert->getSeverityLevel();
            return $alert;
        });

        return response()->json([
            'success' => true,
            'data' => $activeAlerts,
            'count' => $activeAlerts->count(),
        ]);
    }

    /**
     * Generate new low stock alerts.
     */
    public function generate(Request $request): JsonResponse
    {
        $bottleId = $request->get('bottle_id');
        
        $generatedAlerts = $this->alertService->generateLowStockAlerts($bottleId);

        return response()->json([
            'success' => true,
            'message' => "Generated {$generatedAlerts->count()} new alert(s).",
            'data' => $generatedAlerts,
        ]);
    }

    /**
     * Resolve alerts that should be resolved.
     */
    public function resolve(Request $request): JsonResponse
    {
        $bottleId = $request->get('bottle_id');
        
        $resolvedAlerts = $this->alertService->resolveAlerts($bottleId);

        return response()->json([
            'success' => true,
            'message' => "Resolved {$resolvedAlerts->count()} alert(s).",
            'data' => $resolvedAlerts,
        ]);
    }

    /**
     * Manually resolve a specific alert.
     */
    public function resolveAlert(LowStockAlert $alert): JsonResponse
    {
        if ($alert->isResolved()) {
            return response()->json([
                'success' => false,
                'message' => 'Alert is already resolved.',
            ], 422);
        }

        $resolvedAlert = $this->alertService->resolveAlert($alert->id);

        return response()->json([
            'success' => true,
            'message' => 'Alert resolved successfully.',
            'data' => $resolvedAlert,
        ]);
    }

    /**
     * Run comprehensive alert check for all bottles.
     */
    public function checkAll(): JsonResponse
    {
        $result = $this->alertService->runComprehensiveAlertCheck();

        return response()->json([
            'success' => true,
            'message' => "Alert check completed. Generated: {$result['generated_count']}, Resolved: {$result['resolved_count']}",
            'data' => $result,
        ]);
    }

    /**
     * Get alert statistics.
     */
    public function statistics(): JsonResponse
    {
        $statistics = $this->alertService->getAlertStatistics();

        return response()->json([
            'success' => true,
            'data' => $statistics,
        ]);
    }

    /**
     * Update threshold for a specific bottle.
     */
    public function updateThreshold(ThresholdUpdateRequest $request, Bottle $bottle): JsonResponse
    {
        $result = $this->alertService->updateBottleThreshold(
            $bottle->id,
            $request->get('threshold')
        );

        return response()->json([
            'success' => true,
            'message' => 'Threshold updated successfully.',
            'data' => $result,
        ]);
    }

    /**
     * Get threshold configuration page.
     */
    public function thresholds(): Response
    {
        $bottles = Bottle::select('id', 'name', 'type', 'current_stock', 'low_stock_threshold')
            ->orderBy('name')
            ->get();

        return Inertia::render('alerts/thresholds', [
            'bottles' => $bottles,
        ]);
    }

    /**
     * Update multiple bottle thresholds at once.
     */
    public function updateMultipleThresholds(BulkThresholdUpdateRequest $request): JsonResponse
    {
        $results = [];
        $successCount = 0;
        $errorCount = 0;

        foreach ($request->get('thresholds') as $thresholdData) {
            try {
                $result = $this->alertService->updateBottleThreshold(
                    $thresholdData['bottle_id'],
                    $thresholdData['threshold']
                );
                $results[] = $result;
                $successCount++;
            } catch (\Exception $e) {
                $results[] = [
                    'bottle_id' => $thresholdData['bottle_id'],
                    'error' => $e->getMessage(),
                ];
                $errorCount++;
            }
        }

        return response()->json([
            'success' => $errorCount === 0,
            'message' => "Updated {$successCount} threshold(s) successfully" . 
                        ($errorCount > 0 ? " with {$errorCount} error(s)." : "."),
            'data' => $results,
        ]);
    }

    /**
     * Show the specified alert.
     */
    public function show(LowStockAlert $alert): Response
    {
        $alert->load('bottle');
        $alert->severity = $alert->getSeverityLevel();

        return Inertia::render('alerts/show', [
            'alert' => $alert,
        ]);
    }
}