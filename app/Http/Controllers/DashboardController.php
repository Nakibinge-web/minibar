<?php

namespace App\Http\Controllers;

use App\Services\ReportService;
use App\Services\AlertService;
use App\Services\UserPreferenceService;
use App\Models\Bottle;
use App\Models\Transaction;
use App\Models\LowStockAlert;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    protected ReportService $reportService;
    protected AlertService $alertService;
    protected UserPreferenceService $userPreferenceService;

    public function __construct(ReportService $reportService, AlertService $alertService, UserPreferenceService $userPreferenceService)
    {
        $this->reportService = $reportService;
        $this->alertService = $alertService;
        $this->userPreferenceService = $userPreferenceService;
    }

    /**
     * Display the main dashboard with key metrics and summaries
     *
     * @param Request $request
     * @return Response
     */
    public function index(Request $request): Response
    {
        // Get user preferences
        $userPreferences = $this->userPreferenceService->getDashboardPreferences($request->user()->id);
        
        // Get dashboard metrics for the configured period
        $days = $userPreferences['dashboard_period'] ?? 30;
        $dashboardData = $this->getDashboardMetrics($days);

        return Inertia::render('Dashboard/Index', [
            'dashboardData' => $dashboardData,
            'userPreferences' => $userPreferences,
            'selectedPeriod' => $days,
        ]);
    }

    /**
     * Get comprehensive dashboard metrics
     *
     * @param int $days
     * @return array
     */
    public function getDashboardMetrics(int $days = 30): array
    {
        // Get current stock levels and alerts
        $stockMetrics = $this->getCurrentStockMetrics();
        
        // Get recent sales data
        $salesMetrics = $this->getRecentSalesMetrics($days);
        
        // Get profit summaries
        $profitMetrics = $this->getProfitSummaries($days);
        
        // Get active alerts
        $alertMetrics = $this->getAlertMetrics();
        
        // Get key performance indicators
        $kpiMetrics = $this->getKPIMetrics($days);
        
        // Get trend analysis
        $trendMetrics = $this->getTrendAnalysis($days);

        return [
            'stock_metrics' => $stockMetrics,
            'sales_metrics' => $salesMetrics,
            'profit_metrics' => $profitMetrics,
            'alert_metrics' => $alertMetrics,
            'kpi_metrics' => $kpiMetrics,
            'trend_metrics' => $trendMetrics,
            'last_updated' => Carbon::now()->toISOString(),
        ];
    }

    /**
     * Get current stock level metrics
     *
     * @return array
     */
    protected function getCurrentStockMetrics(): array
    {
        $totalBottles = Bottle::count();
        $totalStockValue = Bottle::sum(DB::raw('current_stock * purchase_price'));
        $totalRetailValue = Bottle::sum(DB::raw('current_stock * selling_price'));
        $lowStockCount = Bottle::whereRaw('current_stock <= low_stock_threshold')->count();
        $outOfStockCount = Bottle::where('current_stock', 0)->count();
        
        // Get bottles with highest and lowest stock
        $highestStockBottle = Bottle::orderBy('current_stock', 'desc')->first();
        $lowestStockBottle = Bottle::where('current_stock', '>', 0)
            ->orderBy('current_stock', 'asc')
            ->first();

        return [
            'total_bottles' => $totalBottles,
            'total_stock_value' => round($totalStockValue, 2),
            'total_retail_value' => round($totalRetailValue, 2),
            'potential_profit' => round($totalRetailValue - $totalStockValue, 2),
            'low_stock_count' => $lowStockCount,
            'out_of_stock_count' => $outOfStockCount,
            'stock_health_percentage' => $totalBottles > 0 
                ? round((($totalBottles - $lowStockCount) / $totalBottles) * 100, 1) 
                : 100,
            'highest_stock_bottle' => $highestStockBottle,
            'lowest_stock_bottle' => $lowestStockBottle,
        ];
    }

    /**
     * Get recent sales metrics
     *
     * @param int $days
     * @return array
     */
    protected function getRecentSalesMetrics(int $days): array
    {
        $endDate = Carbon::now();
        $startDate = Carbon::now()->subDays($days);

        $salesData = Transaction::whereBetween('transaction_date', [$startDate, $endDate])
            ->selectRaw('
                COUNT(*) as total_transactions,
                SUM(total_amount) as total_revenue,
                SUM(quantity) as total_items_sold,
                AVG(total_amount) as avg_transaction_value,
                MIN(transaction_date) as first_transaction,
                MAX(transaction_date) as last_transaction
            ')
            ->first();

        // Get today's sales
        $todaysSales = Transaction::whereDate('transaction_date', Carbon::today())
            ->selectRaw('
                COUNT(*) as today_transactions,
                SUM(total_amount) as today_revenue,
                SUM(quantity) as today_items_sold
            ')
            ->first();

        // Get recent transactions for display
        $recentTransactions = Transaction::with(['bottle', 'user'])
            ->orderBy('transaction_date', 'desc')
            ->limit(10)
            ->get();

        return [
            'period_days' => $days,
            'total_transactions' => $salesData->total_transactions ?? 0,
            'total_revenue' => round($salesData->total_revenue ?? 0, 2),
            'total_items_sold' => $salesData->total_items_sold ?? 0,
            'avg_transaction_value' => round($salesData->avg_transaction_value ?? 0, 2),
            'transactions_per_day' => $days > 0 
                ? round(($salesData->total_transactions ?? 0) / $days, 1) 
                : 0,
            'revenue_per_day' => $days > 0 
                ? round(($salesData->total_revenue ?? 0) / $days, 2) 
                : 0,
            'today_transactions' => $todaysSales->today_transactions ?? 0,
            'today_revenue' => round($todaysSales->today_revenue ?? 0, 2),
            'today_items_sold' => $todaysSales->today_items_sold ?? 0,
            'recent_transactions' => $recentTransactions,
        ];
    }

    /**
     * Get profit summary metrics
     *
     * @param int $days
     * @return array
     */
    protected function getProfitSummaries(int $days): array
    {
        $endDate = Carbon::now();
        $startDate = Carbon::now()->subDays($days);

        $profitData = Transaction::whereBetween('transaction_date', [$startDate, $endDate])
            ->selectRaw('
                SUM(profit_amount) as total_profit,
                AVG(profit_amount) as avg_profit_per_transaction,
                SUM(total_amount) as total_revenue
            ')
            ->first();

        $totalProfit = $profitData->total_profit ?? 0;
        $totalRevenue = $profitData->total_revenue ?? 0;
        $profitMargin = $totalRevenue > 0 ? ($totalProfit / $totalRevenue) * 100 : 0;

        // Get today's profit
        $todaysProfit = Transaction::whereDate('transaction_date', Carbon::today())
            ->sum('profit_amount');

        // Get most profitable transaction
        $mostProfitableTransaction = Transaction::with(['bottle', 'user'])
            ->whereBetween('transaction_date', [$startDate, $endDate])
            ->orderBy('profit_amount', 'desc')
            ->first();

        return [
            'period_days' => $days,
            'total_profit' => round($totalProfit, 2),
            'avg_profit_per_transaction' => round($profitData->avg_profit_per_transaction ?? 0, 2),
            'profit_margin_percentage' => round($profitMargin, 2),
            'profit_per_day' => $days > 0 ? round($totalProfit / $days, 2) : 0,
            'today_profit' => round($todaysProfit, 2),
            'most_profitable_transaction' => $mostProfitableTransaction,
        ];
    }

    /**
     * Get alert metrics and highlighting
     *
     * @return array
     */
    protected function getAlertMetrics(): array
    {
        $alertStats = $this->alertService->getAlertStatistics();
        $activeAlerts = $this->alertService->getActiveAlerts();
        
        // Categorize alerts by severity
        $criticalAlerts = $activeAlerts->filter(function ($alert) {
            return $alert->getSeverityLevel() === 'critical';
        });
        
        $highAlerts = $activeAlerts->filter(function ($alert) {
            return $alert->getSeverityLevel() === 'high';
        });

        return [
            'active_alerts_count' => $alertStats['active_alerts'],
            'critical_alerts_count' => $criticalAlerts->count(),
            'high_alerts_count' => $highAlerts->count(),
            'unalerted_low_stock_count' => $alertStats['unalerted_low_stock'],
            'active_alerts' => $activeAlerts->take(10), // Limit for dashboard display
            'critical_alerts' => $criticalAlerts->take(5),
            'alert_health_status' => $this->calculateAlertHealthStatus($alertStats),
        ];
    }

    /**
     * Calculate alert health status
     *
     * @param array $alertStats
     * @return string
     */
    protected function calculateAlertHealthStatus(array $alertStats): string
    {
        $activeAlerts = $alertStats['active_alerts'];
        $unalertedLowStock = $alertStats['unalerted_low_stock'];
        $totalIssues = $activeAlerts + $unalertedLowStock;

        if ($totalIssues === 0) {
            return 'excellent';
        } elseif ($totalIssues <= 3) {
            return 'good';
        } elseif ($totalIssues <= 10) {
            return 'warning';
        } else {
            return 'critical';
        }
    }

    /**
     * Get key performance indicators
     *
     * @param int $days
     * @return array
     */
    protected function getKPIMetrics(int $days): array
    {
        // Get analytics data from ReportService
        $analytics = $this->reportService->getDashboardAnalytics($days);
        
        // Calculate additional KPIs
        $totalBottles = Bottle::count();
        $activeBottles = Bottle::where('current_stock', '>', 0)->count();
        $bottleUtilization = $totalBottles > 0 ? ($activeBottles / $totalBottles) * 100 : 0;

        return [
            'revenue_growth' => $analytics['growth_metrics']['revenue_growth_percentage'],
            'profit_growth' => $analytics['growth_metrics']['profit_growth_percentage'],
            'transaction_growth' => $analytics['growth_metrics']['transaction_growth_percentage'],
            'bottle_utilization_percentage' => round($bottleUtilization, 1),
            'avg_items_per_transaction' => $analytics['current_period']['totals']['transactions'] > 0
                ? round($analytics['current_period']['totals']['items_sold'] / $analytics['current_period']['totals']['transactions'], 1)
                : 0,
            'top_selling_bottle' => $analytics['top_performers']['top_selling_bottles']->first(),
            'most_profitable_bottle' => $analytics['top_performers']['most_profitable_bottles']->first(),
        ];
    }

    /**
     * Get trend analysis data
     *
     * @param int $days
     * @return array
     */
    protected function getTrendAnalysis(int $days): array
    {
        $endDate = Carbon::now();
        $startDate = Carbon::now()->subDays($days);

        // Get daily trend data
        $dailyTrend = $this->reportService->getDailyBreakdown($startDate, $endDate);
        
        // Calculate trend direction for key metrics
        $trendDirection = $this->calculateTrendDirection($dailyTrend);

        return [
            'daily_trend' => $dailyTrend,
            'trend_direction' => $trendDirection,
            'peak_sales_day' => $this->findPeakSalesDay($dailyTrend),
            'sales_pattern' => $this->analyzeSalesPattern($dailyTrend),
        ];
    }

    /**
     * Calculate trend direction for metrics
     *
     * @param array $dailyTrend
     * @return array
     */
    protected function calculateTrendDirection(array $dailyTrend): array
    {
        if (count($dailyTrend) < 2) {
            return [
                'revenue' => 'stable',
                'profit' => 'stable',
                'transactions' => 'stable',
            ];
        }

        $recent = array_slice($dailyTrend, -7); // Last 7 days
        $earlier = array_slice($dailyTrend, 0, min(7, count($dailyTrend) - 7)); // Previous 7 days

        $recentAvgRevenue = collect($recent)->avg('revenue');
        $earlierAvgRevenue = collect($earlier)->avg('revenue') ?: $recentAvgRevenue;

        $recentAvgProfit = collect($recent)->avg('profit');
        $earlierAvgProfit = collect($earlier)->avg('profit') ?: $recentAvgProfit;

        $recentAvgTransactions = collect($recent)->avg('transaction_count');
        $earlierAvgTransactions = collect($earlier)->avg('transaction_count') ?: $recentAvgTransactions;

        return [
            'revenue' => $this->getTrendDirection($earlierAvgRevenue, $recentAvgRevenue),
            'profit' => $this->getTrendDirection($earlierAvgProfit, $recentAvgProfit),
            'transactions' => $this->getTrendDirection($earlierAvgTransactions, $recentAvgTransactions),
        ];
    }

    /**
     * Determine trend direction between two values
     *
     * @param float $oldValue
     * @param float $newValue
     * @return string
     */
    protected function getTrendDirection(float $oldValue, float $newValue): string
    {
        $threshold = 0.05; // 5% threshold for considering it stable
        
        if ($oldValue == 0) {
            return $newValue > 0 ? 'up' : 'stable';
        }

        $changePercentage = abs(($newValue - $oldValue) / $oldValue);
        
        if ($changePercentage < $threshold) {
            return 'stable';
        }
        
        return $newValue > $oldValue ? 'up' : 'down';
    }

    /**
     * Find the peak sales day from trend data
     *
     * @param array $dailyTrend
     * @return array|null
     */
    protected function findPeakSalesDay(array $dailyTrend): ?array
    {
        if (empty($dailyTrend)) {
            return null;
        }

        return collect($dailyTrend)->sortByDesc('revenue')->first();
    }

    /**
     * Analyze sales pattern from daily trend
     *
     * @param array $dailyTrend
     * @return string
     */
    protected function analyzeSalesPattern(array $dailyTrend): string
    {
        if (count($dailyTrend) < 7) {
            return 'insufficient_data';
        }

        $revenues = collect($dailyTrend)->pluck('revenue')->toArray();
        $average = array_sum($revenues) / count($revenues);
        $variance = array_sum(array_map(function($x) use ($average) { 
            return pow($x - $average, 2); 
        }, $revenues)) / count($revenues);
        
        $standardDeviation = sqrt($variance);
        $coefficientOfVariation = $average > 0 ? ($standardDeviation / $average) : 0;

        if ($coefficientOfVariation < 0.2) {
            return 'consistent';
        } elseif ($coefficientOfVariation < 0.5) {
            return 'moderate_variation';
        } else {
            return 'high_variation';
        }
    }

    /**
     * Get real-time dashboard data (for AJAX updates)
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getRealTimeData(Request $request)
    {
        $days = $request->get('days', 30);
        $metrics = $this->getDashboardMetrics($days);

        return response()->json([
            'success' => true,
            'data' => $metrics,
            'timestamp' => Carbon::now()->toISOString(),
        ]);
    }

    /**
     * Get dashboard data for a specific date range
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getDateRangeData(Request $request)
    {
        $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
        ]);

        $startDate = Carbon::parse($request->start_date);
        $endDate = Carbon::parse($request->end_date);
        $days = $startDate->diffInDays($endDate) + 1;

        // Get custom metrics for the specified date range
        $customMetrics = [
            'sales_metrics' => $this->getCustomRangeSalesMetrics($startDate, $endDate),
            'profit_metrics' => $this->getCustomRangeProfitMetrics($startDate, $endDate),
            'trend_metrics' => $this->getCustomRangeTrendMetrics($startDate, $endDate),
        ];

        return response()->json([
            'success' => true,
            'data' => $customMetrics,
            'period' => [
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate->format('Y-m-d'),
                'days' => $days,
            ],
        ]);
    }

    /**
     * Get sales metrics for custom date range
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @return array
     */
    protected function getCustomRangeSalesMetrics(Carbon $startDate, Carbon $endDate): array
    {
        $salesData = Transaction::whereBetween('transaction_date', [$startDate, $endDate])
            ->selectRaw('
                COUNT(*) as total_transactions,
                SUM(total_amount) as total_revenue,
                SUM(quantity) as total_items_sold,
                AVG(total_amount) as avg_transaction_value
            ')
            ->first();

        $days = $startDate->diffInDays($endDate) + 1;

        return [
            'total_transactions' => $salesData->total_transactions ?? 0,
            'total_revenue' => round($salesData->total_revenue ?? 0, 2),
            'total_items_sold' => $salesData->total_items_sold ?? 0,
            'avg_transaction_value' => round($salesData->avg_transaction_value ?? 0, 2),
            'transactions_per_day' => $days > 0 
                ? round(($salesData->total_transactions ?? 0) / $days, 1) 
                : 0,
            'revenue_per_day' => $days > 0 
                ? round(($salesData->total_revenue ?? 0) / $days, 2) 
                : 0,
        ];
    }

    /**
     * Get profit metrics for custom date range
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @return array
     */
    protected function getCustomRangeProfitMetrics(Carbon $startDate, Carbon $endDate): array
    {
        $profitData = Transaction::whereBetween('transaction_date', [$startDate, $endDate])
            ->selectRaw('
                SUM(profit_amount) as total_profit,
                AVG(profit_amount) as avg_profit_per_transaction,
                SUM(total_amount) as total_revenue
            ')
            ->first();

        $totalProfit = $profitData->total_profit ?? 0;
        $totalRevenue = $profitData->total_revenue ?? 0;
        $profitMargin = $totalRevenue > 0 ? ($totalProfit / $totalRevenue) * 100 : 0;
        $days = $startDate->diffInDays($endDate) + 1;

        return [
            'total_profit' => round($totalProfit, 2),
            'avg_profit_per_transaction' => round($profitData->avg_profit_per_transaction ?? 0, 2),
            'profit_margin_percentage' => round($profitMargin, 2),
            'profit_per_day' => $days > 0 ? round($totalProfit / $days, 2) : 0,
        ];
    }

    /**
     * Get trend metrics for custom date range
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @return array
     */
    protected function getCustomRangeTrendMetrics(Carbon $startDate, Carbon $endDate): array
    {
        $dailyTrend = $this->reportService->getDailyBreakdown($startDate, $endDate);
        
        return [
            'daily_trend' => $dailyTrend,
            'peak_sales_day' => $this->findPeakSalesDay($dailyTrend),
            'sales_pattern' => $this->analyzeSalesPattern($dailyTrend),
        ];
    }

    /**
     * Get user dashboard preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getPreferences(Request $request)
    {
        try {
            $preferences = $this->userPreferenceService->getDashboardPreferences($request->user()->id);
            
            return response()->json([
                'success' => true,
                'preferences' => $preferences,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update user dashboard preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function updatePreferences(Request $request)
    {
        $request->validate([
            'preferences' => 'required|array',
        ]);

        try {
            $updatedPreferences = $this->userPreferenceService->setMultipleUserPreferences(
                $request->user()->id,
                $request->preferences,
                'dashboard'
            );

            return response()->json([
                'success' => true,
                'message' => 'Preferences updated successfully',
                'preferences' => $updatedPreferences,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update dashboard layout preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function updateLayout(Request $request)
    {
        $request->validate([
            'layout' => 'required|array',
        ]);

        try {
            $updatedLayout = $this->userPreferenceService->updateDashboardLayout(
                $request->user()->id,
                $request->layout
            );

            return response()->json([
                'success' => true,
                'message' => 'Dashboard layout updated successfully',
                'layout' => $updatedLayout->preference_value,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update dashboard layout',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update widget preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function updateWidget(Request $request)
    {
        $request->validate([
            'widget_name' => 'required|string',
            'widget_config' => 'required|array',
        ]);

        try {
            $updatedWidget = $this->userPreferenceService->updateWidgetPreferences(
                $request->user()->id,
                $request->widget_name,
                $request->widget_config
            );

            return response()->json([
                'success' => true,
                'message' => 'Widget preferences updated successfully',
                'widget_config' => $updatedWidget->preference_value,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update widget preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Reset dashboard preferences to defaults
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function resetPreferences(Request $request)
    {
        try {
            $this->userPreferenceService->resetPreferencesToDefaults($request->user()->id, 'dashboard');
            $defaultPreferences = $this->userPreferenceService->getDashboardPreferences($request->user()->id);

            return response()->json([
                'success' => true,
                'message' => 'Dashboard preferences reset to defaults',
                'preferences' => $defaultPreferences,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to reset preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Export user dashboard preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function exportPreferences(Request $request)
    {
        try {
            $preferences = $this->userPreferenceService->exportUserPreferences($request->user()->id, 'dashboard');

            return response()->json([
                'success' => true,
                'preferences' => $preferences,
                'exported_at' => Carbon::now()->toISOString(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to export preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Import user dashboard preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function importPreferences(Request $request)
    {
        $request->validate([
            'preferences' => 'required|array',
            'overwrite' => 'boolean',
        ]);

        try {
            $importedPreferences = $this->userPreferenceService->importUserPreferences(
                $request->user()->id,
                $request->preferences,
                $request->get('overwrite', false)
            );

            return response()->json([
                'success' => true,
                'message' => 'Preferences imported successfully',
                'imported_count' => $importedPreferences->count(),
                'preferences' => $importedPreferences,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to import preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get default dashboard preferences
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getDefaultPreferences(Request $request)
    {
        try {
            $defaultPreferences = $this->userPreferenceService->getDefaultPreferences('dashboard');

            return response()->json([
                'success' => true,
                'default_preferences' => $defaultPreferences,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve default preferences',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}