<?php

namespace App\Http\Controllers;

use App\Services\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class ReportController extends Controller
{
    protected ReportService $reportService;

    public function __construct(ReportService $reportService)
    {
        $this->reportService = $reportService;
    }

    /**
     * Display the reports interface
     */
    public function index(): InertiaResponse
    {
        return Inertia::render('reports/index');
    }

    /**
     * Generate daily sales report
     */
    public function daily(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => 'required|date|date_format:Y-m-d',
        ]);

        try {
            $report = $this->reportService->getDailySalesReport($validated['date']);

            return response()->json([
                'success' => true,
                'data' => $report,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate daily report',
                'code' => 'DAILY_REPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Generate weekly sales report
     */
    public function weekly(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => 'required|date|date_format:Y-m-d',
        ]);

        try {
            $report = $this->reportService->getWeeklySalesReport($validated['date']);

            return response()->json([
                'success' => true,
                'data' => $report,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate weekly report',
                'code' => 'WEEKLY_REPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Generate monthly sales report
     */
    public function monthly(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => 'required|date|date_format:Y-m-d',
        ]);

        try {
            $report = $this->reportService->getMonthlySalesReport($validated['date']);

            return response()->json([
                'success' => true,
                'data' => $report,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate monthly report',
                'code' => 'MONTHLY_REPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Generate yearly sales report
     */
    public function yearly(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'year' => 'required|integer|min:2000|max:' . (date('Y') + 1),
        ]);

        try {
            $report = $this->reportService->getYearlySalesReport((string) $validated['year']);

            return response()->json([
                'success' => true,
                'data' => $report,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate yearly report',
                'code' => 'YEARLY_REPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Generate custom date range report
     */
    public function customRange(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => 'required|date|date_format:Y-m-d',
            'end_date' => 'required|date|date_format:Y-m-d|after_or_equal:start_date',
        ]);

        try {
            $report = $this->reportService->getCustomRangeSalesReport(
                $validated['start_date'],
                $validated['end_date']
            );

            return response()->json([
                'success' => true,
                'data' => $report,
            ]);

        } catch (\InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'code' => 'VALIDATION_ERROR'
            ], 422);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate custom range report',
                'code' => 'CUSTOM_REPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Get top-selling drinks analysis
     */
    public function topSelling(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => 'required|date|date_format:Y-m-d',
            'end_date' => 'required|date|date_format:Y-m-d|after_or_equal:start_date',
            'limit' => 'nullable|integer|min:1|max:100',
        ]);

        try {
            $startDate = \Carbon\Carbon::parse($validated['start_date']);
            $endDate = \Carbon\Carbon::parse($validated['end_date']);
            $limit = $validated['limit'] ?? 10;

            $topSelling = $this->reportService->getTopSellingBottlesForPeriod(
                $startDate,
                $endDate,
                $limit
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'period' => [
                        'start_date' => $startDate->format('Y-m-d'),
                        'end_date' => $endDate->format('Y-m-d'),
                    ],
                    'top_selling_bottles' => $topSelling,
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve top-selling analysis',
                'code' => 'TOP_SELLING_ERROR'
            ], 500);
        }
    }

    /**
     * Get most profitable drinks analysis
     */
    public function mostProfitable(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => 'required|date|date_format:Y-m-d',
            'end_date' => 'required|date|date_format:Y-m-d|after_or_equal:start_date',
            'limit' => 'nullable|integer|min:1|max:100',
        ]);

        try {
            $startDate = \Carbon\Carbon::parse($validated['start_date']);
            $endDate = \Carbon\Carbon::parse($validated['end_date']);
            $limit = $validated['limit'] ?? 10;

            $mostProfitable = $this->reportService->getMostProfitableBottlesForPeriod(
                $startDate,
                $endDate,
                $limit
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'period' => [
                        'start_date' => $startDate->format('Y-m-d'),
                        'end_date' => $endDate->format('Y-m-d'),
                    ],
                    'most_profitable_bottles' => $mostProfitable,
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve profitability analysis',
                'code' => 'PROFITABILITY_ERROR'
            ], 500);
        }
    }

    /**
     * Get sales trend analysis
     */
    public function trends(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => 'required|date|date_format:Y-m-d',
            'end_date' => 'required|date|date_format:Y-m-d|after_or_equal:start_date',
            'group_by' => 'nullable|string|in:day,week,month',
        ]);

        try {
            $groupBy = $validated['group_by'] ?? 'day';

            $trends = $this->reportService->getSalesTrendAnalysis(
                $validated['start_date'],
                $validated['end_date'],
                $groupBy
            );

            return response()->json([
                'success' => true,
                'data' => $trends,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate trend analysis',
                'code' => 'TREND_ANALYSIS_ERROR'
            ], 500);
        }
    }

    /**
     * Get dashboard analytics
     */
    public function analytics(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'days' => 'nullable|integer|min:1|max:365',
        ]);

        try {
            $days = $validated['days'] ?? 30;

            $analytics = $this->reportService->getDashboardAnalytics($days);

            return response()->json([
                'success' => true,
                'data' => $analytics,
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate analytics data',
                'code' => 'ANALYTICS_ERROR'
            ], 500);
        }
    }

    /**
     * Get comprehensive analytics for analytics page
     */
    public function getAnalytics(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'days' => 'nullable|integer|min:1|max:365',
        ]);

        try {
            $days = $validated['days'] ?? 30;
            $endDate = \Carbon\Carbon::now();
            $startDate = \Carbon\Carbon::now()->subDays($days);

            // Get current period data
            $currentPeriod = $this->reportService->calculateProfitAndRevenue(
                $startDate->format('Y-m-d'),
                $endDate->format('Y-m-d')
            );

            // Get previous period for comparison
            $previousStartDate = \Carbon\Carbon::now()->subDays($days * 2);
            $previousEndDate = \Carbon\Carbon::now()->subDays($days);
            
            $previousPeriod = $this->reportService->calculateProfitAndRevenue(
                $previousStartDate->format('Y-m-d'),
                $previousEndDate->format('Y-m-d')
            );

            // Get trend data
            $trendData = $this->reportService->getDailyBreakdown($startDate, $endDate);

            // Get top performers
            $topSelling = $this->reportService->getTopSellingBottlesForPeriod($startDate, $endDate, 10);
            $mostProfitable = $this->reportService->getMostProfitableBottlesForPeriod($startDate, $endDate, 10);

            // Calculate growth metrics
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

            // Calculate profit margin
            $currentProfitMargin = $currentPeriod['totals']['revenue'] > 0
                ? ($currentPeriod['totals']['profit'] / $currentPeriod['totals']['revenue']) * 100
                : 0;

            $previousProfitMargin = $previousPeriod['totals']['revenue'] > 0
                ? ($previousPeriod['totals']['profit'] / $previousPeriod['totals']['revenue']) * 100
                : 0;

            return response()->json([
                'success' => true,
                'data' => [
                    'trend_data' => array_map(function ($day) {
                        return [
                            'date' => \Carbon\Carbon::parse($day['date'])->format('M d'),
                            'revenue' => $day['revenue'],
                            'profit' => $day['profit'],
                            'transactions' => $day['transaction_count'],
                            'items' => $day['items_sold'],
                        ];
                    }, $trendData),
                    'top_selling_bottles' => $topSelling,
                    'most_profitable_bottles' => $mostProfitable,
                    'current_period' => [
                        'revenue' => $currentPeriod['totals']['revenue'],
                        'profit' => $currentPeriod['totals']['profit'],
                        'transactions' => $currentPeriod['totals']['transactions'],
                        'profit_margin' => round($currentProfitMargin, 2),
                    ],
                    'previous_period' => [
                        'revenue' => $previousPeriod['totals']['revenue'],
                        'profit' => $previousPeriod['totals']['profit'],
                        'transactions' => $previousPeriod['totals']['transactions'],
                        'profit_margin' => round($previousProfitMargin, 2),
                    ],
                    'kpis' => [
                        'revenue_growth' => round($revenueGrowth, 2),
                        'profit_growth' => round($profitGrowth, 2),
                        'transaction_growth' => round($transactionGrowth, 2),
                        'avg_transaction_value' => $currentPeriod['averages']['transaction_value'],
                        'items_per_transaction' => $currentPeriod['totals']['transactions'] > 0
                            ? round($currentPeriod['totals']['items_sold'] / $currentPeriod['totals']['transactions'], 2)
                            : 0,
                    ],
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate analytics data: ' . $e->getMessage(),
                'code' => 'ANALYTICS_ERROR'
            ], 500);
        }
    }

    /**
     * Calculate growth percentage between two values
     */
    protected function calculateGrowthPercentage(float $oldValue, float $newValue): float
    {
        if ($oldValue == 0) {
            return $newValue > 0 ? 100 : 0;
        }

        return (($newValue - $oldValue) / $oldValue) * 100;
    }

    /**
     * Export report as CSV
     */
    public function exportCsv(Request $request): Response
    {
        $validated = $request->validate([
            'report_type' => 'required|string|in:daily,weekly,monthly,yearly,custom',
            'date' => 'required_unless:report_type,custom|date|date_format:Y-m-d',
            'year' => 'required_if:report_type,yearly|integer|min:2000|max:' . (date('Y') + 1),
            'start_date' => 'required_if:report_type,custom|date|date_format:Y-m-d',
            'end_date' => 'required_if:report_type,custom|date|date_format:Y-m-d|after_or_equal:start_date',
        ]);

        try {
            // Get report data based on type
            $report = $this->getReportData($validated);
            
            // Generate CSV content
            $csvContent = $this->generateCsvContent($report);
            
            // Generate filename
            $filename = $this->generateFilename($validated, 'csv');

            return response($csvContent)
                ->header('Content-Type', 'text/csv')
                ->header('Content-Disposition', 'attachment; filename="' . $filename . '"')
                ->header('Cache-Control', 'no-cache, no-store, must-revalidate')
                ->header('Pragma', 'no-cache')
                ->header('Expires', '0');

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to export CSV report',
                'code' => 'CSV_EXPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Export report as Excel (basic CSV format with .xlsx extension)
     */
    public function exportExcel(Request $request): Response
    {
        $validated = $request->validate([
            'report_type' => 'required|string|in:daily,weekly,monthly,yearly,custom',
            'date' => 'required_unless:report_type,custom|date|date_format:Y-m-d',
            'year' => 'required_if:report_type,yearly|integer|min:2000|max:' . (date('Y') + 1),
            'start_date' => 'required_if:report_type,custom|date|date_format:Y-m-d',
            'end_date' => 'required_if:report_type,custom|date|date_format:Y-m-d|after_or_equal:start_date',
        ]);

        try {
            // Get report data based on type
            $report = $this->getReportData($validated);
            
            // Generate CSV content (basic Excel compatibility)
            $csvContent = $this->generateCsvContent($report);
            
            // Generate filename
            $filename = $this->generateFilename($validated, 'xlsx');

            return response($csvContent)
                ->header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
                ->header('Content-Disposition', 'attachment; filename="' . $filename . '"')
                ->header('Cache-Control', 'no-cache, no-store, must-revalidate')
                ->header('Pragma', 'no-cache')
                ->header('Expires', '0');

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to export Excel report',
                'code' => 'EXCEL_EXPORT_ERROR'
            ], 500);
        }
    }

    /**
     * Export report as PDF using browser print
     */
    public function exportPdf(Request $request): \Illuminate\Http\Response
    {
        $validated = $request->validate([
            'report_type' => 'required|string|in:daily,weekly,monthly,yearly,custom',
            'date' => 'required_unless:report_type,custom,yearly|nullable|date|date_format:Y-m-d',
            'year' => 'required_if:report_type,yearly|nullable|integer|min:2000|max:' . (date('Y') + 1),
            'start_date' => 'required_if:report_type,custom|nullable|date|date_format:Y-m-d',
            'end_date' => 'required_if:report_type,custom|nullable|date|date_format:Y-m-d|after_or_equal:start_date',
        ]);

        try {
            $report = $this->getReportData($validated);
            $html = $this->generatePrintableHtml($report);

            return response($html)->header('Content-Type', 'text/html; charset=UTF-8');

        } catch (\Exception $e) {
            return response('Failed to generate PDF report: ' . $e->getMessage(), 500);
        }
    }

    /**
     * Generate a printable HTML page that auto-triggers print dialog
     */
    protected function generatePrintableHtml(array $report): string
    {
        $type = ucfirst($report['report_type']);
        $generated = now()->format('Y-m-d H:i:s');
        $period = "{$report['period']['start_date']} to {$report['period']['end_date']}";
        $s = $report['summary'];

        $topBottlesRows = '';
        foreach ($report['top_selling_bottles'] ?? [] as $b) {
            $topBottlesRows .= "<tr>
                <td>{$b->bottle->name}</td>
                <td>{$b->total_quantity_sold}</td>
                <td>" . number_format($b->total_revenue) . "</td>
                <td>" . number_format($b->total_profit) . "</td>
                <td>{$b->transaction_count}</td>
            </tr>";
        }

        $dailyRows = '';
        foreach ($report['daily_breakdown'] ?? [] as $day) {
            $dailyRows .= "<tr>
                <td>{$day['date']}</td>
                <td>{$day['transaction_count']}</td>
                <td>" . number_format($day['revenue']) . "</td>
                <td>" . number_format($day['profit']) . "</td>
                <td>{$day['items_sold']}</td>
                <td>" . number_format($day['average_transaction_value']) . "</td>
            </tr>";
        }

        $totalRevenue = number_format($s['total_revenue']);
        $totalProfit = number_format($s['total_profit']);
        $avgTransaction = number_format($s['average_transaction_value']);
        $profitMargin = $s['profit_margin_percentage'];
        $totalTransactions = $s['total_transactions'];
        $totalItemsSold = $s['total_items_sold'];

        $topBottlesSection = $topBottlesRows ? "
<h2>Top Selling Bottles</h2>
<table>
  <thead><tr><th>Bottle</th><th>Qty Sold</th><th>Revenue (UGX)</th><th>Profit (UGX)</th><th>Transactions</th></tr></thead>
  <tbody>{$topBottlesRows}</tbody>
</table>" : '';

        $dailySection = $dailyRows ? "
<h2>Daily Breakdown</h2>
<table>
  <thead><tr><th>Date</th><th>Transactions</th><th>Revenue (UGX)</th><th>Profit (UGX)</th><th>Items Sold</th><th>Avg Value (UGX)</th></tr></thead>
  <tbody>{$dailyRows}</tbody>
</table>" : '';

        return <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Sales Report - {$type}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; font-size: 13px; color: #111; padding: 30px; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  h2 { font-size: 15px; margin: 20px 0 8px; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
  p { margin-bottom: 4px; color: #555; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th { background: #f0f0f0; text-align: left; padding: 7px 10px; font-size: 12px; border: 1px solid #ddd; }
  td { padding: 6px 10px; border: 1px solid #ddd; font-size: 12px; }
  tr:nth-child(even) td { background: #fafafa; }
  .summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
  .summary-card { border: 1px solid #ddd; border-radius: 6px; padding: 12px; }
  .summary-card .label { font-size: 11px; color: #777; margin-bottom: 4px; }
  .summary-card .value { font-size: 18px; font-weight: bold; }
  @media print {
    body { padding: 15px; }
    .no-print { display: none; }
  }
</style>
</head>
<body>
<div class="no-print" style="margin-bottom:20px;">
  <button onclick="window.print()" style="padding:8px 20px;background:#111;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">
    Print / Save as PDF
  </button>
</div>

<h1>Mini Bar — {$type} Sales Report</h1>
<p>Generated: {$generated}</p>
<p>Period: {$period}</p>

<h2>Summary</h2>
<div class="summary-grid">
  <div class="summary-card"><div class="label">Total Transactions</div><div class="value">{$totalTransactions}</div></div>
  <div class="summary-card"><div class="label">Total Revenue (UGX)</div><div class="value">{$totalRevenue}</div></div>
  <div class="summary-card"><div class="label">Total Profit (UGX)</div><div class="value">{$totalProfit}</div></div>
  <div class="summary-card"><div class="label">Items Sold</div><div class="value">{$totalItemsSold}</div></div>
  <div class="summary-card"><div class="label">Avg Transaction (UGX)</div><div class="value">{$avgTransaction}</div></div>
  <div class="summary-card"><div class="label">Profit Margin</div><div class="value">{$profitMargin}%</div></div>
</div>

{$topBottlesSection}

{$dailySection}

<script>window.onload = function(){ window.print(); }</script>
</body>
</html>
HTML;
    }

    /**
     * Get report data based on validated parameters
     */
    protected function getReportData(array $validated): array
    {
        return match ($validated['report_type']) {
            'daily' => $this->reportService->getDailySalesReport($validated['date']),
            'weekly' => $this->reportService->getWeeklySalesReport($validated['date']),
            'monthly' => $this->reportService->getMonthlySalesReport($validated['date']),
            'yearly' => $this->reportService->getYearlySalesReport((string) $validated['year']),
            'custom' => $this->reportService->getCustomRangeSalesReport(
                $validated['start_date'],
                $validated['end_date']
            ),
        };
    }

    /**
     * Generate CSV content from report data
     */
    protected function generateCsvContent(array $report): string
    {
        $csv = [];
        
        // Add header
        $csv[] = "Bar Management System - {$report['report_type']} Sales Report";
        $csv[] = "Generated: " . now()->format('Y-m-d H:i:s');
        $csv[] = "Period: {$report['period']['start_date']} to {$report['period']['end_date']}";
        $csv[] = "";
        
        // Add summary
        $csv[] = "SUMMARY";
        $csv[] = "Total Transactions,{$report['summary']['total_transactions']}";
        $csv[] = "Total Revenue,{$report['summary']['total_revenue']}";
        $csv[] = "Total Profit,{$report['summary']['total_profit']}";
        $csv[] = "Total Items Sold,{$report['summary']['total_items_sold']}";
        $csv[] = "Average Transaction Value,{$report['summary']['average_transaction_value']}";
        $csv[] = "Profit Margin %,{$report['summary']['profit_margin_percentage']}";
        $csv[] = "";
        
        // Add top selling bottles
        if (!empty($report['top_selling_bottles'])) {
            $csv[] = "TOP SELLING BOTTLES";
            $csv[] = "Bottle Name,Quantity Sold,Revenue,Profit,Transactions";
            
            foreach ($report['top_selling_bottles'] as $bottle) {
                $csv[] = "\"{$bottle->bottle->name}\",{$bottle->total_quantity_sold},{$bottle->total_revenue},{$bottle->total_profit},{$bottle->transaction_count}";
            }
            $csv[] = "";
        }
        
        // Add daily breakdown if available
        if (!empty($report['daily_breakdown'])) {
            $csv[] = "DAILY BREAKDOWN";
            $csv[] = "Date,Transactions,Revenue,Profit,Items Sold,Avg Transaction Value";
            
            foreach ($report['daily_breakdown'] as $day) {
                $csv[] = "{$day['date']},{$day['transaction_count']},{$day['revenue']},{$day['profit']},{$day['items_sold']},{$day['average_transaction_value']}";
            }
        }
        
        return implode("\n", $csv);
    }

    /**

    /**
     * Generate filename for export
     */
    protected function generateFilename(array $validated, string $extension): string
    {
        $reportType = $validated['report_type'];
        $timestamp = now()->format('Y-m-d_H-i-s');
        
        $period = match ($reportType) {
            'daily' => $validated['date'],
            'weekly' => 'week-of-' . $validated['date'],
            'monthly' => substr($validated['date'], 0, 7), // Y-m format
            'yearly' => $validated['year'],
            'custom' => $validated['start_date'] . '_to_' . $validated['end_date'],
        };
        
        return "sales-report_{$reportType}_{$period}_{$timestamp}.{$extension}";
    }
}