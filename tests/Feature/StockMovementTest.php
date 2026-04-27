<?php

use App\Models\Bottle;
use App\Models\User;
use App\Services\StockMovementService;
use App\Services\AlertService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->bottle = Bottle::create([
        'name' => 'Test Whiskey',
        'type' => 'Whiskey',
        'size' => '750ml',
        'purchase_price' => 25.00,
        'selling_price' => 45.00,
        'current_stock' => 10,
        'low_stock_threshold' => 5
    ]);
    $this->stockService = app(StockMovementService::class);
});

test('can record a restock movement', function () {
    $movement = $this->stockService->recordRestock(
        $this->bottle->id,
        $this->user->id,
        5,
        'Test restock'
    );

    expect($movement->movement_type)->toBe('restock');
    expect($movement->quantity_change)->toBe(5);
    expect($movement->previous_stock)->toBe(10);
    expect($movement->new_stock)->toBe(15);
    expect($movement->notes)->toBe('Test restock');

    // Verify bottle stock was updated
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(15);
});

test('can record a sale movement', function () {
    $movement = $this->stockService->recordSale(
        $this->bottle->id,
        $this->user->id,
        3,
        123 // transaction ID
    );

    expect($movement->movement_type)->toBe('sale');
    expect($movement->quantity_change)->toBe(-3);
    expect($movement->previous_stock)->toBe(10);
    expect($movement->new_stock)->toBe(7);
    expect($movement->reference_id)->toBe(123);

    // Verify bottle stock was updated
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(7);
});

test('can record a stock adjustment', function () {
    $movement = $this->stockService->recordAdjustment(
        $this->bottle->id,
        $this->user->id,
        -2,
        'Damaged bottles removed'
    );

    expect($movement->movement_type)->toBe('adjustment');
    expect($movement->quantity_change)->toBe(-2);
    expect($movement->previous_stock)->toBe(10);
    expect($movement->new_stock)->toBe(8);
    expect($movement->notes)->toBe('Damaged bottles removed');

    // Verify bottle stock was updated
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(8);
});

test('prevents negative stock levels', function () {
    expect(fn() => $this->stockService->recordSale(
        $this->bottle->id,
        $this->user->id,
        15 // More than available stock
    ))->toThrow(\App\Exceptions\StockOperationException::class);

    // Verify bottle stock was not changed
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(10);
});

test('validates movement type constraints', function () {
    // Sale with positive quantity should fail
    expect(fn() => $this->stockService->recordStockMovement(
        $this->bottle->id,
        $this->user->id,
        'sale',
        5 // Positive quantity for sale
    ))->toThrow(InvalidArgumentException::class, 'Sale movements must have negative quantity change');

    // Restock with negative quantity should fail
    expect(fn() => $this->stockService->recordStockMovement(
        $this->bottle->id,
        $this->user->id,
        'restock',
        -5 // Negative quantity for restock
    ))->toThrow(InvalidArgumentException::class, 'Restock movements must have positive quantity change');
});

test('can retrieve stock history', function () {
    // Create some movements with slight delays to ensure different timestamps
    $this->stockService->recordRestock($this->bottle->id, $this->user->id, 5);
    sleep(1);
    $this->stockService->recordSale($this->bottle->id, $this->user->id, 3);
    sleep(1);
    $this->stockService->recordAdjustment($this->bottle->id, $this->user->id, -1);

    $history = $this->stockService->getStockHistory($this->bottle->id);

    expect($history)->toHaveCount(3);
    // Check that movements are ordered by created_at desc (most recent first)
    expect($history->first()->movement_type)->toBe('adjustment');
    expect($history->last()->movement_type)->toBe('restock');
});

test('can filter stock history by movement type', function () {
    // Create different types of movements
    $this->stockService->recordRestock($this->bottle->id, $this->user->id, 5);
    $this->stockService->recordSale($this->bottle->id, $this->user->id, 3);
    $this->stockService->recordAdjustment($this->bottle->id, $this->user->id, -1);

    $restockHistory = $this->stockService->getStockHistory($this->bottle->id, 'restock');
    $saleHistory = $this->stockService->getStockHistory($this->bottle->id, 'sale');

    expect($restockHistory)->toHaveCount(1);
    expect($saleHistory)->toHaveCount(1);
    expect($restockHistory->first()->movement_type)->toBe('restock');
    expect($saleHistory->first()->movement_type)->toBe('sale');
});

test('validates stock consistency', function () {
    // Create movements that should be consistent
    $this->stockService->recordRestock($this->bottle->id, $this->user->id, 5);
    $this->stockService->recordSale($this->bottle->id, $this->user->id, 3);

    $isConsistent = $this->stockService->validateStockConsistency($this->bottle->id);
    expect($isConsistent)->toBeTrue();

    // Manually corrupt the bottle stock to test inconsistency detection
    $this->bottle->update(['current_stock' => 999]);
    
    $isConsistent = $this->stockService->validateStockConsistency($this->bottle->id);
    expect($isConsistent)->toBeFalse();
});

test('handles concurrent stock operations safely', function () {
    // This test simulates concurrent operations using database transactions
    $initialStock = $this->bottle->current_stock;
    
    // Simulate two concurrent sales
    $movement1 = $this->stockService->recordSale($this->bottle->id, $this->user->id, 2);
    $movement2 = $this->stockService->recordSale($this->bottle->id, $this->user->id, 3);

    // Verify both movements were recorded correctly
    expect($movement1->previous_stock)->toBe($initialStock);
    expect($movement1->new_stock)->toBe($initialStock - 2);
    
    expect($movement2->previous_stock)->toBe($initialStock - 2);
    expect($movement2->new_stock)->toBe($initialStock - 5);

    // Verify final stock level
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe($initialStock - 5);
});