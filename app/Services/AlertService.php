<?php

namespace App\Services;

use App\Models\Bottle;
use App\Models\LowStockAlert;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class AlertService
{
    /**
     * Generate low stock alerts for bottles that are below their threshold
     *
     * @param int|null $bottleId Optional specific bottle ID to check
     * @return Collection Collection of generated alerts
     */
    public function generateLowStockAlerts(?int $bottleId = null): Collection
    {
        $query = Bottle::query();
        
        if ($bottleId) {
            $query->where('id', $bottleId);
        }
        
        // Get bottles that are low on stock and don't have active alerts
        $lowStockBottles = $query->whereRaw('current_stock <= low_stock_threshold')
            ->whereDoesntHave('lowStockAlerts', function ($alertQuery) {
                $alertQuery->where('alert_status', 'active');
            })
            ->get();

        $generatedAlerts = new Collection();

        foreach ($lowStockBottles as $bottle) {
            $alert = $this->createAlert($bottle);
            $generatedAlerts->push($alert);
        }

        return $generatedAlerts;
    }

    /**
     * Create a low stock alert for a specific bottle
     *
     * @param Bottle $bottle
     * @return LowStockAlert
     */
    public function createAlert(Bottle $bottle): LowStockAlert
    {
        return LowStockAlert::create([
            'bottle_id' => $bottle->id,
            'threshold_level' => $bottle->low_stock_threshold,
            'current_stock' => $bottle->current_stock,
            'alert_status' => 'active',
        ]);
    }

    /**
     * Resolve low stock alerts for bottles that are now above their threshold
     *
     * @param int|null $bottleId Optional specific bottle ID to check
     * @return Collection Collection of resolved alerts
     */
    public function resolveAlerts(?int $bottleId = null): Collection
    {
        $query = LowStockAlert::with('bottle')
            ->where('alert_status', 'active');
        
        if ($bottleId) {
            $query->where('bottle_id', $bottleId);
        }

        $activeAlerts = $query->get();
        $resolvedAlerts = new Collection();

        foreach ($activeAlerts as $alert) {
            // Check if the bottle's current stock is now above the threshold
            if ($alert->bottle->current_stock > $alert->threshold_level) {
                $alert->update([
                    'alert_status' => 'resolved',
                    'resolved_at' => Carbon::now(),
                ]);
                $resolvedAlerts->push($alert);
            }
        }

        return $resolvedAlerts;
    }

    /**
     * Check and update alerts for a specific bottle after stock changes
     *
     * @param int $bottleId
     * @return array Array with 'generated' and 'resolved' alert collections
     */
    public function checkAndUpdateAlerts(int $bottleId): array
    {
        return DB::transaction(function () use ($bottleId) {
            // First resolve any existing alerts if stock is now sufficient
            $resolvedAlerts = $this->resolveAlerts($bottleId);
            
            // Then generate new alerts if stock is low
            $generatedAlerts = $this->generateLowStockAlerts($bottleId);
            
            return [
                'generated' => $generatedAlerts,
                'resolved' => $resolvedAlerts,
            ];
        });
    }

    /**
     * Get all active low stock alerts
     *
     * @return Collection
     */
    public function getActiveAlerts(): Collection
    {
        return LowStockAlert::with('bottle')
            ->where('alert_status', 'active')
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Get all alerts (active and resolved) with optional filtering
     *
     * @param string|null $status Filter by alert status ('active' or 'resolved')
     * @param int|null $bottleId Filter by bottle ID
     * @param int $limit Maximum number of results
     * @return Collection
     */
    public function getAllAlerts(?string $status = null, ?int $bottleId = null, int $limit = 100): Collection
    {
        $query = LowStockAlert::with('bottle')
            ->orderBy('created_at', 'desc');

        if ($status) {
            $query->where('alert_status', $status);
        }

        if ($bottleId) {
            $query->where('bottle_id', $bottleId);
        }

        return $query->limit($limit)->get();
    }

    /**
     * Update threshold for a specific bottle and check for alerts
     *
     * @param int $bottleId
     * @param int $newThreshold
     * @return array Array with bottle update result and alert changes
     */
    public function updateBottleThreshold(int $bottleId, int $newThreshold): array
    {
        return DB::transaction(function () use ($bottleId, $newThreshold) {
            $bottle = Bottle::findOrFail($bottleId);
            $oldThreshold = $bottle->low_stock_threshold;
            
            // Update the bottle's threshold
            $bottle->update(['low_stock_threshold' => $newThreshold]);
            
            // Check and update alerts based on new threshold
            $alertChanges = $this->checkAndUpdateAlerts($bottleId);
            
            return [
                'bottle' => $bottle->fresh(),
                'old_threshold' => $oldThreshold,
                'new_threshold' => $newThreshold,
                'alert_changes' => $alertChanges,
            ];
        });
    }

    /**
     * Get alert statistics
     *
     * @return array
     */
    public function getAlertStatistics(): array
    {
        $activeCount = LowStockAlert::where('alert_status', 'active')->count();
        $resolvedCount = LowStockAlert::where('alert_status', 'resolved')->count();
        $totalCount = $activeCount + $resolvedCount;

        // Get bottles that are currently low on stock but don't have alerts yet
        $unalertedLowStockCount = Bottle::whereRaw('current_stock <= low_stock_threshold')
            ->whereDoesntHave('lowStockAlerts', function ($query) {
                $query->where('alert_status', 'active');
            })
            ->count();

        return [
            'active_alerts' => $activeCount,
            'resolved_alerts' => $resolvedCount,
            'total_alerts' => $totalCount,
            'unalerted_low_stock' => $unalertedLowStockCount,
        ];
    }

    /**
     * Manually resolve a specific alert
     *
     * @param int $alertId
     * @return LowStockAlert
     */
    public function resolveAlert(int $alertId): LowStockAlert
    {
        $alert = LowStockAlert::findOrFail($alertId);
        
        $alert->update([
            'alert_status' => 'resolved',
            'resolved_at' => Carbon::now(),
        ]);

        return $alert->fresh();
    }

    /**
     * Run a comprehensive alert check for all bottles
     * This method should be called periodically (e.g., via scheduled job)
     *
     * @return array Summary of alert operations
     */
    public function runComprehensiveAlertCheck(): array
    {
        return DB::transaction(function () {
            // First resolve any alerts that should be resolved
            $resolvedAlerts = $this->resolveAlerts();
            
            // Then generate new alerts for low stock bottles
            $generatedAlerts = $this->generateLowStockAlerts();
            
            return [
                'generated_count' => $generatedAlerts->count(),
                'resolved_count' => $resolvedAlerts->count(),
                'generated_alerts' => $generatedAlerts,
                'resolved_alerts' => $resolvedAlerts,
                'statistics' => $this->getAlertStatistics(),
            ];
        });
    }
}