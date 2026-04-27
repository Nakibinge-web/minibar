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
        return Inertia::render('Reports/Index');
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
     * Export report as PDF (basic HTML to PDF conversion)
     */
    public function exportPdf(Request $request): Response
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
            
            // Generate HTML content for PDF
            $htmlContent = $this->generateHtmlContent($report);
            
            // Generate filename
            $filename = $this->generateFilename($validated, 'pdf');

            // Note: This is a basic HTML response. For proper PDF generation,
            // a library like dompdf or wkhtmltopdf would be needed
            return response($htmlContent)
                ->header('Content-Type', 'text/html')
                ->header('Content-Disposition', 'attachment; filename="' . $filename . '"')
                ->header('Cache-Control', 'no-cache, no-store, must-revalidate')
                ->header('Pragma', 'no-cache')
                ->header('Expires', '0');

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to export PDF report',
                'code' => 'PDF_EXPORT_ERROR'
            ], 500);
        }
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
     * Generate HTML content for PDF export
     */
    protected function generateHtmlContent(array $report): string
    {
        $html = "<!DOCTYPE html><html><head><title>Sales Report</title>";
        $html .= "<style>body{font-family:Arial,sans-serif;margin:20px;}table{border-collapse:collapse;width:100%;margin:10px 0;}th,td{border:1px solid #ddd;padding:8px;text-align:left;}th{background-color:#f2f2f2;}</style>";
        $html .= "</head><body>";
        
        $html .= "<h1>Bar Management System - " . ucfirst($report['report_type']) . " Sales Report</h1>";
        $html .= "<p><strong>Generated:</strong> " . now()->format('Y-m-d H:i:s') . "</p>";
        $html .= "<p><strong>Period:</strong> {$report['period']['start_date']} to {$report['period']['end_date']}</p>";
        
        // Summary table
        $html .= "<h2>Summary</h2><table>";
        $html .= "<tr><th>Metric</th><th>Value</th></tr>";
        $html .= "<tr><td>Total Transactions</td><td>{$report['summary']['total_transactions']}</td></tr>";
        $html .= "<tr><td>Total Revenue</td><td>\${$report['summary']['total_revenue']}</td></tr>";
        $html .= "<tr><td>Total Profit</td><td>\${$report['summary']['total_profit']}</td></tr>";
        $html .= "<tr><td>Total Items Sold</td><td>{$report['summary']['total_items_sold']}</td></tr>";
        $html .= "<tr><td>Average Transaction Value</td><td>\${$report['summary']['average_transaction_value']}</td></tr>";
        $html .= "<tr><td>Profit Margin %</td><td>{$report['summary']['profit_margin_percentage']}%</td></tr>";
        $html .= "</table>";
        
        // Top selling bottles
        if (!empty($report['top_selling_bottles'])) {
            $html .= "<h2>Top Selling Bottles</h2><table>";
            $html .= "<tr><th>Bottle Name</th><th>Quantity Sold</th><th>Revenue</th><th>Profit</th><th>Transactions</th></tr>";
            
            foreach ($report['top_selling_bottles'] as $bottle) {
                $html .= "<tr><td>{$bottle->bottle->name}</td><td>{$bottle->total_quantity_sold}</td><td>\${$bottle->total_revenue}</td><td>\${$bottle->total_profit}</td><td>{$bottle->transaction_count}</td></tr>";
            }
            $html .= "</table>";
        }
        
        $html .= "</body></html>";
        
        return $html;
    }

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