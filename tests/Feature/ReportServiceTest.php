<?php

use App\Models\Bottle;
use App\Models\Transaction;
use App\Models\User;
use App\Services\ReportService;
use Carbon\Carbon;

beforeEach(function () {
    $this->reportService = new ReportService();
    
    // Create test user
    $this->user = User::factory()->create();
    
    // Create test bottles
    $this->bottle1 = Bottle::create([
        'name' => 'Test Whiskey',
        'type' => 'Whiskey',
        'size' => '750ml',
        'purchase_price' => 20.00,
        'selling_price' => 35.00,
        'current_stock' => 10,
        'low_stock_threshold' => 5,
    ]);
    
    $this->bottle2 = Bottle::create([
        'name' => 'Test Vodka',
        'type' => 'Vodka',
        'size' => '750ml',
        'purchase_price' => 15.00,
        'selling_price' => 25.00,
        'current_stock' => 8,
        'low_stock_threshold' => 3,
    ]);
});

test('can generate daily sales report', function () {
    // Create test transactions for today
    $today = Carbon::today();
    
    Transaction::create([
        'bottle_id' => $this->bottle1->id,
        'user_id' => $this->user->id,
        'quantity' => 2,
        'unit_price' => 35.00,
        'total_amount' => 70.00,
        'profit_amount' => 30.00,
        'transaction_date' => $today,
    ]);
    
    Transaction::create([
        'bottle_id' => $this->bottle2->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 25.00,
        'total_amount' => 25.00,
        'profit_amount' => 10.00,
        'transaction_date' => $today,
    ]);
    
    $report = $this->reportService->getDailySalesReport($today->format('Y-m-d'));
    
    expect($report['report_type'])->toBe('daily');
    expect($report['summary']['total_transactions'])->toBe(2);
    expect($report['summary']['total_revenue'])->toBe(95.00);
    expect($report['summary']['total_profit'])->toBe(40.00);
    expect($report['summary']['total_items_sold'])->toBe(3);
    expect($report['summary']['profit_margin_percentage'])->toBe(42.11);
});

test('can generate custom date range report', function () {
    $startDate = Carbon::now()->subDays(5);
    $endDate = Carbon::now()->subDays(2);
    
    // Create transaction within range
    Transaction::create([
        'bottle_id' => $this->bottle1->id,
        'user_id' => $this->user->id,
        'quantity' => 3,
        'unit_price' => 35.00,
        'total_amount' => 105.00,
        'profit_amount' => 45.00,
        'transaction_date' => $startDate->copy()->addDays(1),
    ]);
    
    // Create transaction outside range (should not be included)
    Transaction::create([
        'bottle_id' => $this->bottle2->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 25.00,
        'total_amount' => 25.00,
        'profit_amount' => 10.00,
        'transaction_date' => Carbon::now(),
    ]);
    
    $report = $this->reportService->getCustomRangeSalesReport(
        $startDate->format('Y-m-d'),
        $endDate->format('Y-m-d')
    );
    
    expect($report['report_type'])->toBe('custom');
    expect($report['summary']['total_transactions'])->toBe(1);
    expect($report['summary']['total_revenue'])->toBe(105.00);
    expect($report['summary']['total_profit'])->toBe(45.00);
});

test('can calculate profit and revenue aggregations', function () {
    $startDate = Carbon::now()->subDays(3);
    $endDate = Carbon::now();
    
    Transaction::create([
        'bottle_id' => $this->bottle1->id,
        'user_id' => $this->user->id,
        'quantity' => 2,
        'unit_price' => 35.00,
        'total_amount' => 70.00,
        'profit_amount' => 30.00,
        'transaction_date' => $startDate->copy()->addDay(),
    ]);
    
    Transaction::create([
        'bottle_id' => $this->bottle2->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 25.00,
        'total_amount' => 25.00,
        'profit_amount' => 10.00,
        'transaction_date' => $startDate->copy()->addDays(2),
    ]);
    
    $result = $this->reportService->calculateProfitAndRevenue(
        $startDate->format('Y-m-d'),
        $endDate->format('Y-m-d')
    );
    
    expect($result['totals']['transactions'])->toBe(2);
    expect($result['totals']['revenue'])->toBe(95.00);
    expect($result['totals']['profit'])->toBe(40.00);
    expect($result['totals']['items_sold'])->toBe(3);
    expect($result['metrics']['profit_margin_percentage'])->toBe(42.11);
});

test('handles empty data gracefully', function () {
    $startDate = Carbon::now()->subDays(7);
    $endDate = Carbon::now();
    
    $report = $this->reportService->getCustomRangeSalesReport(
        $startDate->format('Y-m-d'),
        $endDate->format('Y-m-d')
    );
    
    expect($report['summary']['total_transactions'])->toBe(0);
    expect($report['summary']['total_revenue'])->toBe(0.0);
    expect($report['summary']['total_profit'])->toBe(0.0);
    expect($report['summary']['average_transaction_value'])->toBe(0);
    expect($report['summary']['profit_margin_percentage'])->toBe(0);
});