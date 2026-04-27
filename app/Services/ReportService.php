<?php

namespace App\Services;

use App\Models\Bottle;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class ReportService
{
    /**
     * Generate daily sales report for a specific date
     *
     * @param string $date Date in Y-m-d format
     * @return array
     */
    public function getDailySalesReport(string $date): array
    {
        $startDate = Carbon::parse($date)->startOfDay();
        $endDate = Carbon::parse($date)->endOfDay();

        return $this->generateSalesReport($startDate, $endDate, 'daily');
    }

    /**
     * Generate weekly sales report for a specific week
     *
     * @param string $date Any date within the desired week
     * @return array
     */
    public function getWeeklySalesReport(string $date): array
    {
        $startDate = Carbon::parse($date)->startOfWeek();
        $endDate = Carbon::parse($date)->endOfWeek();

        return $this->generateSalesReport($startDate, $endDate, 'weekly');
    }

    /**
     * Generate monthly sales report for a specific month
     *
     * @param string $date Date in Y-m format or full date
     * @return array
     */
    public function getMonthlySalesReport(string $date): array
    {
        $startDate = Carbon::parse($date)->startOfMonth();
        $endDate = Carbon::parse($date)->endOfMonth();

        return $this->generateSalesReport($startDate, $endDate, 'monthly');
    }

    /**
     * Generate yearly sales report for a specific year
     *
     * @param string $year Year in Y format
     * @return array
     */
    public function getYearlySalesReport(string $year): array
    {
        $startDate = Carbon::parse($year . '-01-01')->startOfYear();
        $endDate = Carbon::parse($year . '-12-31')->endOfYear();

        return $this->generateSalesReport($startDate, $endDate, 'yearly');
    }

    /**
     * Generate custom date range sales report
     *
     * @param string $startDate Start date in Y-m-d format
     * @param string $endDate End date in Y-m-d format
     * @return array
     */
    public function getCustomRangeSalesReport(string $startDate, string $endDate): array
    {
        $start = Carbon::parse($startDate)->startOfDay();
        $end = Carbon::parse($endDate)->endOfDay();

        if ($start->gt($end)) {
            throw new InvalidArgumentException('Start date cannot be after end date');
        }

        return $this->generateSalesReport($start, $end, 'custom');
    }

    /**
     * Core method to generate sales reports with aggregated data
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @param string $reportType
     * @return array
     */
    protected function generateSalesReport(Carbon $startDate, Carbon $endDate, string $reportType): array
    {
        // Get all transactions in the date range
        $transactions = Transaction::with(['bottle', 'user'])
            ->whereBetween('transaction_date', [$startDate, $endDate])
            ->orderBy('transaction_date', 'desc')
            ->get();

        // Calculate basic aggregations
        $totalTransactions = $transactions->count();
        $totalRevenue = $transactions->sum('total_amount');
        $totalProfit = $transactions->sum('profit_amount');
        $totalItemsSold = $transactions->sum('quantity');

        // Calculate averages
        $averageTransactionValue = $totalTransactions > 0 
            ? round($totalRevenue / $totalTransactions, 2) 
            : 0;
        
        $averageProfit = $totalTransactions > 0 
            ? round($totalProfit / $totalTransactions, 2) 
            : 0;

        // Calculate profit margin percentage
        $profitMarginPercentage = $totalRevenue > 0 
            ? round(($totalProfit / $totalRevenue) * 100, 2) 
            : 0;

        // Get top selling bottles
        $topSellingBottles = $this->getTopSellingBottlesForPeriod($startDate, $endDate, 10);

        // Get most profitable bottles
        $mostProfitableBottles = $this->getMostProfitableBottlesForPeriod($startDate, $endDate, 10);

        // Get daily breakdown if report spans multiple days
        $dailyBreakdown = [];
        if ($startDate->diffInDays($endDate) > 0) {
            $dailyBreakdown = $this->getDailyBreakdown($startDate, $endDate);
        }

        return [
            'report_type' => $reportType,
            'period' => [
                'start_date' => $startDate->format('Y-m-d H:i:s'),
                'end_date' => $endDate->format('Y-m-d H:i:s'),
                'days_covered' => $startDate->diffInDays($endDate) + 1,
            ],
            'summary' => [
                'total_transactions' => $totalTransactions,
                'total_revenue' => round($totalRevenue, 2),
                'total_profit' => round($totalProfit, 2),
                'total_items_sold' => $totalItemsSold,
                'average_transaction_value' => $averageTransactionValue,
                'average_profit_per_transaction' => $averageProfit,
                'profit_margin_percentage' => $profitMarginPercentage,
            ],
            'top_selling_bottles' => $topSellingBottles,
            'most_profitable_bottles' => $mostProfitableBottles,
            'daily_breakdown' => $dailyBreakdown,
            'transactions' => $transactions->take(50), // Limit to recent 50 for performance
        ];
    }

    /**
     * Get top selling bottles by quantity for a specific period
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @param int $limit
     * @return Collection
     */
    public function getTopSellingBottlesForPeriod(Carbon $startDate, Carbon $endDate, int $limit = 10): Collection
    {
        return Transaction::with('bottle')
            ->whereBetween('transaction_date', [$startDate, $endDate])
            ->select(
                'bottle_id',
                DB::raw('SUM(quantity) as total_quantity_sold'),
                DB::raw('SUM(total_amount) as total_revenue'),
                DB::raw('SUM(profit_amount) as total_profit'),
                DB::raw('COUNT(*) as transaction_count')
            )
            ->groupBy('bottle_id')
            ->orderBy('total_quantity_sold', 'desc')
            ->limit($limit)
            ->get();
    }

    /**
     * Get most profitable bottles by profit amount for a specific period
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @param int $limit
     * @return Collection
     */
    public function getMostProfitableBottlesForPeriod(Carbon $startDate, Carbon $endDate, int $limit = 10): Collection
    {
        return Transaction::with('bottle')
            ->whereBetween('transaction_date', [$startDate, $endDate])
            ->select(
                'bottle_id',
                DB::raw('SUM(profit_amount) as total_profit'),
                DB::raw('SUM(total_amount) as total_revenue'),
                DB::raw('SUM(quantity) as total_quantity_sold'),
                DB::raw('COUNT(*) as transaction_count'),
                DB::raw('AVG(profit_amount / quantity) as avg_profit_per_unit')
            )
            ->groupBy('bottle_id')
            ->orderBy('total_profit', 'desc')
            ->limit($limit)
            ->get();
    }

    /**
     * Get daily breakdown of sales for a date range
     *
     * @param Carbon $startDate
     * @param Carbon $endDate
     * @return array
     */
    public function getDailyBreakdown(Carbon $startDate, Carbon $endDate): array
    {
        $dailyData = Transaction::whereBetween('transaction_date', [$startDate, $endDate])
            ->select(
                DB::raw('DATE(transaction_date) as date'),
                DB::raw('COUNT(*) as transaction_count'),
                DB::raw('SUM(total_amount) as daily_revenue'),
                DB::raw('SUM(profit_amount) as daily_profit'),
                DB::raw('SUM(quantity) as daily_items_sold')
            )
            ->groupBy(DB::raw('DATE(transaction_date)'))
            ->orderBy('date')
            ->get();

        return $dailyData->map(function ($day) {
            return [
                'date' => $day->date,
                'transaction_count' => $day->transaction_count,
                'revenue' => round($day->daily_revenue, 2),
                'profit' => round($day->daily_profit, 2),
                'items_sold' => $day->daily_items_sold,
                'average_transaction_value' => $day->transaction_count > 0 
                    ? round($day->daily_revenue / $day->transaction_count, 2) 
                    : 0,
            ];
        })->toArray();
    }

    /**
     * Calculate profit and revenue aggregations for any date range
     *
     * @param string $startDate
     * @param string $endDate
     * @return array
     */
    public function calculateProfitAndRevenue(string $startDate, string $endDate): array
    {
        $start = Carbon::parse($startDate)->startOfDay();
        $end = Carbon::parse($endDate)->endOfDay();

        $aggregations = Transaction::whereBetween('transaction_date', [$start, $end])
            ->selectRaw('
                COUNT(*) as total_transactions,
                SUM(total_amount) as total_revenue,
                SUM(profit_amount) as total_profit,
                SUM(quantity) as total_items_sold,
                AVG(total_amount) as avg_transaction_value,
                AVG(profit_amount) as avg_profit_per_transaction,
                MIN(transaction_date) as first_transaction,
                MAX(transaction_date) as last_transaction
            ')
            ->first();

        // Calculate additional metrics
        $profitMargin = $aggregations->total_revenue > 0 
            ? round(($aggregations->total_profit / $aggregations->total_revenue) * 100, 2) 
            : 0;

        $avgProfitPerItem = $aggregations->total_items_sold > 0 
            ? round($aggregations->total_profit / $aggregations->total_items_sold, 2) 
            : 0;

        return [
            'period' => [
                'start_date' => $start->format('Y-m-d H:i:s'),
                'end_date' => $end->format('Y-m-d H:i:s'),
                'days_covered' => $start->diffInDays($end) + 1,
            ],
            'totals' => [
                'transactions' => $aggregations->total_transactions ?? 0,
                'revenue' => round($aggregations->total_revenue ?? 0, 2),
                'profit' => round($aggregations->total_profit ?? 0, 2),
                'items_sold' => $aggregations->total_items_sold ?? 0,
            ],
            'averages' => [
                'transaction_value' => round($aggregations->avg_transaction_value ?? 0, 2),
                'profit_per_transaction' => round($aggregations->avg_profit_per_transaction ?? 0, 2),
                'profit_per_item' => $avgProfitPerItem,
            ],
            'metrics' => [
                'profit_margin_percentage' => $profitMargin,
                'first_transaction' => $aggregations->first_transaction,
                'last_transaction' => $aggregations->last_transaction,
            ],
        ];
    }

    /**
     * Get comprehensive analytics data for dashboard
     *
     * @param int $days Number of days to look back (default: 30)
     * @return array
     */
    public function getDashboardAnalytics(int $days = 30): array
    {
        $endDate = Carbon::now();
        $startDate = Carbon::now()->subDays($days);

        // Get current period data
        $currentPeriod = $this->calculateProfitAndRevenue(
            $startDate->format('Y-m-d'),
            $endDate->format('Y-m-d')
        );

        // Get previous period for comparison
        $previousStartDate = Carbon::now()->subDays($days * 2);
        $previousEndDate = Carbon::now()->subDays($days);
        
        $previousPeriod = $this->calculateProfitAndRevenue(
            $previousStartDate->format('Y-m-d'),
            $previousEndDate->format('Y-m-d')
        );

        // Calculate growth percentages
        $revenueGrowth = $this->calculateGrowthPercentage(
            $previousPeriod['totals']['revenue'],
            $currentPeriod['totals']['revenue']
        );

        $profitGrowth = $this->calculateGrowthPercentage(
            $previousPeriod['totals']['profit'],
            $currentPeriod['totals']['profit']
        );

        $transactionGrowth = $this->calculateGrowthPercentage(
            $previousPeriod['totals']['transactions'],
            $currentPeriod['totals']['transactions']
        );

        // Get top performers
        $topSellingBottles = $this->getTopSellingBottlesForPeriod($startDate, $endDate, 5);
        $mostProfitableBottles = $this->getMostProfitableBottlesForPeriod($startDate, $endDate, 5);

        return [
            'period_days' => $days,
            'current_period' => $currentPeriod,
            'growth_metrics' => [
                'revenue_growth_percentage' => $revenueGrowth,
                'profit_growth_percentage' => $profitGrowth,
                'transaction_growth_percentage' => $transactionGrowth,
            ],
            'top_performers' => [
                'top_selling_bottles' => $topSellingBottles,
                'most_profitable_bottles' => $mostProfitableBottles,
            ],
            'daily_trend' => $this->getDailyBreakdown($startDate, $endDate),
        ];
    }

    /**
     * Calculate growth percentage between two values
     *
     * @param float $oldValue
     * @param float $newValue
     * @return float
     */
    protected function calculateGrowthPercentage(float $oldValue, float $newValue): float
    {
        if ($oldValue == 0) {
            return $newValue > 0 ? 100 : 0;
        }

        return round((($newValue - $oldValue) / $oldValue) * 100, 2);
    }

    /**
     * Get sales trend analysis for a specific period
     *
     * @param string $startDate
     * @param string $endDate
     * @param string $groupBy 'day', 'week', 'month'
     * @return array
     */
    public function getSalesTrendAnalysis(string $startDate, string $endDate, string $groupBy = 'day'): array
    {
        $start = Carbon::parse($startDate)->startOfDay();
        $end = Carbon::parse($endDate)->endOfDay();

        // Determine the date format and grouping based on the groupBy parameter
        // Use SQLite-compatible date functions
        $dateFormat = match ($groupBy) {
            'week' => "strftime('%Y-%W', transaction_date)",
            'month' => "strftime('%Y-%m', transaction_date)",
            default => "date(transaction_date)",
        };

        $trendData = Transaction::whereBetween('transaction_date', [$start, $end])
            ->select(
                DB::raw("{$dateFormat} as period"),
                DB::raw('COUNT(*) as transaction_count'),
                DB::raw('SUM(total_amount) as period_revenue'),
                DB::raw('SUM(profit_amount) as period_profit'),
                DB::raw('SUM(quantity) as period_items_sold')
            )
            ->groupBy('period')
            ->orderBy('period')
            ->get();

        return [
            'group_by' => $groupBy,
            'period' => [
                'start_date' => $start->format('Y-m-d'),
                'end_date' => $end->format('Y-m-d'),
            ],
            'trend_data' => $trendData->map(function ($item) {
                return [
                    'period' => $item->period,
                    'transactions' => $item->transaction_count,
                    'revenue' => round($item->period_revenue, 2),
                    'profit' => round($item->period_profit, 2),
                    'items_sold' => $item->period_items_sold,
                    'avg_transaction_value' => $item->transaction_count > 0 
                        ? round($item->period_revenue / $item->transaction_count, 2) 
                        : 0,
                ];
            })->toArray(),
        ];
    }
}