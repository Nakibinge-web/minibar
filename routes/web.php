<?php

use App\Http\Controllers\AlertController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\InventoryController;
use App\Http\Controllers\SalesController;
use App\Http\Controllers\StockController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Laravel\Fortify\Features;

Route::get('/', function () {
    return redirect()->route('login');
})->name('home');

// Debug route - remove after testing
Route::get('/debug-inventory', function () {
    $bottles = \App\Models\Bottle::paginate(15);
    $types = \App\Models\Bottle::distinct()->pluck('type')->sort()->values();
    return response()->json([
        'bottles' => $bottles,
        'types' => $types,
        'filters' => []
    ]);
})->middleware(['auth']);

Route::get('dashboard', [DashboardController::class, 'index'])->middleware(['auth', 'verified'])->name('dashboard');

// Dashboard API Routes - All authenticated users can view, managers can customize
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('api/dashboard/real-time', [DashboardController::class, 'getRealTimeData'])->name('dashboard.real-time');
    Route::get('api/dashboard/date-range', [DashboardController::class, 'getDateRangeData'])->name('dashboard.date-range');
    Route::get('api/dashboard/preferences', [DashboardController::class, 'getPreferences'])->name('dashboard.preferences.get');
    Route::get('api/dashboard/preferences/defaults', [DashboardController::class, 'getDefaultPreferences'])->name('dashboard.preferences.defaults');
});

Route::middleware(['auth', 'verified', 'role:manager'])->group(function () {
    // Dashboard preference management routes - managers only
    Route::put('api/dashboard/preferences', [DashboardController::class, 'updatePreferences'])->name('dashboard.preferences.update');
    Route::put('api/dashboard/layout', [DashboardController::class, 'updateLayout'])->name('dashboard.layout.update');
    Route::put('api/dashboard/widget', [DashboardController::class, 'updateWidget'])->name('dashboard.widget.update');
    Route::post('api/dashboard/preferences/reset', [DashboardController::class, 'resetPreferences'])->name('dashboard.preferences.reset');
    Route::get('api/dashboard/preferences/export', [DashboardController::class, 'exportPreferences'])->name('dashboard.preferences.export');
    Route::post('api/dashboard/preferences/import', [DashboardController::class, 'importPreferences'])->name('dashboard.preferences.import');
});

// Inventory Management Routes - Managers only for create/update/delete, staff can view
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('inventory', [InventoryController::class, 'index'])->name('inventory.index');
    Route::get('inventory/{bottle}', [InventoryController::class, 'show'])->name('inventory.show');
    Route::get('api/inventory', [InventoryController::class, 'api'])->name('inventory.api');
    Route::get('api/inventory/low-stock', [InventoryController::class, 'lowStock'])->name('inventory.low-stock');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::post('inventory', [InventoryController::class, 'store'])->name('inventory.store');
    Route::put('inventory/{bottle}', [InventoryController::class, 'update'])->name('inventory.update');
    Route::delete('inventory/{bottle}', [InventoryController::class, 'destroy'])->name('inventory.destroy');
});

// Stock Management Routes - Managers only for adjustments, staff can view
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('stock', [StockController::class, 'index'])->name('stock.index');
    Route::get('stock/{bottle}', [StockController::class, 'show'])->name('stock.show');
    Route::get('api/stock/history', [StockController::class, 'history'])->name('stock.history');
    Route::get('api/stock/validate/{bottle_id}', [StockController::class, 'validateConsistency'])->name('stock.validate');
    Route::get('api/stock/low-stock', [StockController::class, 'lowStock'])->name('stock.low-stock');
    Route::get('api/stock/summary', [StockController::class, 'summary'])->name('stock.summary');
});

Route::middleware(['auth', 'verified', 'role:manager'])->group(function () {
    Route::post('stock/restock', [StockController::class, 'restock'])->name('stock.restock');
    Route::post('stock/adjust', [StockController::class, 'adjust'])->name('stock.adjust');
});

// Alert Management Routes - Managers only for threshold management, staff can view
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('alerts', [AlertController::class, 'index'])->name('alerts.index');
    Route::get('alerts/{alert}', [AlertController::class, 'show'])->name('alerts.show');
    Route::get('api/alerts', [AlertController::class, 'api'])->name('alerts.api');
    Route::get('api/alerts/active', [AlertController::class, 'active'])->name('alerts.active');
    Route::get('api/alerts/statistics', [AlertController::class, 'statistics'])->name('alerts.statistics');
});

Route::middleware(['auth', 'verified', 'role:manager'])->group(function () {
    Route::get('alerts/thresholds/manage', [AlertController::class, 'thresholds'])->name('alerts.thresholds');
    Route::post('api/alerts/generate', [AlertController::class, 'generate'])->name('alerts.generate');
    Route::post('api/alerts/resolve', [AlertController::class, 'resolve'])->name('alerts.resolve');
    Route::post('api/alerts/{alert}/resolve', [AlertController::class, 'resolveAlert'])->name('alerts.resolve-single');
    Route::post('api/alerts/check-all', [AlertController::class, 'checkAll'])->name('alerts.check-all');
    Route::put('api/bottles/{bottle}/threshold', [AlertController::class, 'updateThreshold'])->name('bottles.threshold.update');
    Route::put('api/thresholds/bulk-update', [AlertController::class, 'updateMultipleThresholds'])->name('thresholds.bulk-update');
});

// Sales Management Routes
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('sales', [SalesController::class, 'index'])->name('sales.index');
    Route::get('sales/{transaction}', [SalesController::class, 'show'])->name('sales.show');
    
    // API routes for sales
    Route::post('api/sales', [SalesController::class, 'store'])->name('sales.store');
    Route::put('api/sales/{transaction}', [SalesController::class, 'update'])->name('sales.update');
    Route::delete('api/sales/{transaction}', [SalesController::class, 'destroy'])->name('sales.destroy');
    Route::get('api/sales/history', [SalesController::class, 'history'])->name('sales.history');
    Route::get('api/sales/summary', [SalesController::class, 'summary'])->name('sales.summary');
    Route::get('api/sales/top-selling', [SalesController::class, 'topSelling'])->name('sales.top-selling');
    Route::get('api/sales/recent', [SalesController::class, 'recent'])->name('sales.recent');
    
    // Sales validation and calculation
    Route::post('api/sales/validate-stock', [SalesController::class, 'validateStock'])->name('sales.validate-stock');
    Route::post('api/sales/calculate-profit', [SalesController::class, 'calculateProfit'])->name('sales.calculate-profit');
});

// Report Management Routes - Managers only
Route::middleware(['auth', 'verified', 'role:manager'])->group(function () {
    Route::get('reports', [App\Http\Controllers\ReportController::class, 'index'])->name('reports.index');
    
    // Report generation API routes
    Route::get('api/reports/daily', [App\Http\Controllers\ReportController::class, 'daily'])->name('reports.daily');
    Route::get('api/reports/weekly', [App\Http\Controllers\ReportController::class, 'weekly'])->name('reports.weekly');
    Route::get('api/reports/monthly', [App\Http\Controllers\ReportController::class, 'monthly'])->name('reports.monthly');
    Route::get('api/reports/yearly', [App\Http\Controllers\ReportController::class, 'yearly'])->name('reports.yearly');
    Route::get('api/reports/custom-range', [App\Http\Controllers\ReportController::class, 'customRange'])->name('reports.custom-range');
    
    // Analytics and trend analysis API routes
    Route::get('api/reports/top-selling', [App\Http\Controllers\ReportController::class, 'topSelling'])->name('reports.top-selling');
    Route::get('api/reports/most-profitable', [App\Http\Controllers\ReportController::class, 'mostProfitable'])->name('reports.most-profitable');
    Route::get('api/reports/trends', [App\Http\Controllers\ReportController::class, 'trends'])->name('reports.trends');
    Route::get('api/reports/analytics', [App\Http\Controllers\ReportController::class, 'analytics'])->name('reports.analytics');
    
    // Export functionality routes
    Route::get('api/reports/export/csv', [App\Http\Controllers\ReportController::class, 'exportCsv'])->name('reports.export.csv');
    Route::get('api/reports/export/excel', [App\Http\Controllers\ReportController::class, 'exportExcel'])->name('reports.export.excel');
    Route::get('api/reports/export/pdf', [App\Http\Controllers\ReportController::class, 'exportPdf'])->name('reports.export.pdf');
});

// Analytics Routes - Managers only
Route::middleware(['auth', 'verified', 'role:manager'])->group(function () {
    Route::get('analytics', function () {
        return Inertia::render('analytics/index');
    })->name('analytics.index');
    
    Route::get('api/analytics', [App\Http\Controllers\ReportController::class, 'getAnalytics'])->name('analytics.api');
});

// User Role Management Routes - Managers only
Route::middleware(['auth', 'verified', 'role:manager'])->group(function () {
    Route::get('api/users/roles', [App\Http\Controllers\UserRoleController::class, 'index'])->name('users.roles.index');
    Route::put('api/users/{user}/role', [App\Http\Controllers\UserRoleController::class, 'update'])->name('users.role.update');
    Route::post('api/users/roles/bulk-update', [App\Http\Controllers\UserRoleController::class, 'bulkUpdate'])->name('users.roles.bulk-update');
    Route::get('api/users/roles/by-role', [App\Http\Controllers\UserRoleController::class, 'byRole'])->name('users.roles.by-role');
    Route::get('api/users/roles/statistics', [App\Http\Controllers\UserRoleController::class, 'statistics'])->name('users.roles.statistics');
});

require __DIR__.'/settings.php';
