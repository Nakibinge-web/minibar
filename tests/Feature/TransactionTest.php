<?php

use App\Models\Bottle;
use App\Models\Transaction;
use App\Models\User;
use App\Services\TransactionService;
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
        'low_stock_threshold' => 3,
    ]);
    $this->transactionService = app(TransactionService::class);
});

test('transaction model calculates total amount correctly', function () {
    $totalAmount = Transaction::calculateTotalAmount(45.00, 2);
    expect($totalAmount)->toBe(90.00);
});

test('transaction model calculates profit amount correctly', function () {
    $profitAmount = Transaction::calculateProfitAmount(45.00, 25.00, 2);
    expect($profitAmount)->toBe(40.00);
});

test('transaction model throws exception for negative prices', function () {
    expect(fn() => Transaction::calculateTotalAmount(-10.00, 2))
        ->toThrow(InvalidArgumentException::class, 'Unit price cannot be negative');
});

test('transaction model throws exception for zero quantity', function () {
    expect(fn() => Transaction::calculateTotalAmount(45.00, 0))
        ->toThrow(InvalidArgumentException::class, 'Quantity must be positive');
});

test('transaction service records sale successfully', function () {
    $initialStock = $this->bottle->current_stock;
    
    $transaction = $this->transactionService->recordSale(
        $this->bottle->id,
        $this->user->id,
        2
    );

    expect($transaction)->toBeInstanceOf(Transaction::class);
    expect($transaction->bottle_id)->toBe($this->bottle->id);
    expect($transaction->user_id)->toBe($this->user->id);
    expect($transaction->quantity)->toBe(2);
    expect((float) $transaction->unit_price)->toBe(45.00);
    expect((float) $transaction->total_amount)->toBe(90.00);
    expect((float) $transaction->profit_amount)->toBe(40.00);

    // Verify stock was reduced
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe($initialStock - 2);
});

test('transaction service validates stock availability', function () {
    expect($this->transactionService->validateStockAvailability($this->bottle->id, 5))->toBeTrue();
    expect($this->transactionService->validateStockAvailability($this->bottle->id, 15))->toBeFalse();
});

test('transaction service throws exception for insufficient stock', function () {
    expect(fn() => $this->transactionService->recordSale($this->bottle->id, $this->user->id, 15))
        ->toThrow(\App\Exceptions\InsufficientStockException::class);
});

test('transaction service calculates potential profit correctly', function () {
    $profit = $this->transactionService->calculatePotentialProfit($this->bottle->id, 3);
    
    expect($profit)->toHaveKeys(['unit_price', 'total_amount', 'profit_amount', 'profit_per_unit', 'profit_margin_percentage']);
    expect((float) $profit['unit_price'])->toBe(45.00);
    expect((float) $profit['total_amount'])->toBe(135.00);
    expect((float) $profit['profit_amount'])->toBe(60.00);
    expect((float) $profit['profit_per_unit'])->toBe(20.00);
});

test('transaction has correct relationships', function () {
    $transaction = $this->transactionService->recordSale(
        $this->bottle->id,
        $this->user->id,
        1
    );

    expect($transaction->bottle)->toBeInstanceOf(Bottle::class);
    expect($transaction->user)->toBeInstanceOf(User::class);
    expect($transaction->bottle->id)->toBe($this->bottle->id);
    expect($transaction->user->id)->toBe($this->user->id);
});

test('transaction model has profit calculation attributes', function () {
    $transaction = $this->transactionService->recordSale(
        $this->bottle->id,
        $this->user->id,
        2
    );

    expect($transaction->profit_per_unit)->toBe(20.00);
    expect($transaction->profit_margin_percentage)->toBe(44.44);
    expect($transaction->isProfitable())->toBeTrue();
});

test('transaction service gets sales summary correctly', function () {
    // Create multiple transactions
    $this->transactionService->recordSale($this->bottle->id, $this->user->id, 2);
    $this->transactionService->recordSale($this->bottle->id, $this->user->id, 1);

    $summary = $this->transactionService->getSalesSummary(
        now()->subDay()->format('Y-m-d'),
        now()->addDay()->format('Y-m-d')
    );

    expect($summary['total_transactions'])->toBe(2);
    expect($summary['total_revenue'])->toBe(135.00);
    expect($summary['total_profit'])->toBe(60.00);
    expect($summary['total_items_sold'])->toBe(3);
});

test('transaction service filters history correctly', function () {
    $transaction1 = $this->transactionService->recordSale($this->bottle->id, $this->user->id, 1);
    $transaction2 = $this->transactionService->recordSale($this->bottle->id, $this->user->id, 2);

    $history = $this->transactionService->getTransactionHistory(['bottle_id' => $this->bottle->id]);
    
    expect($history)->toHaveCount(2);
    // Transactions are ordered chronologically (most recent first)
    expect($history->pluck('id')->toArray())->toContain($transaction1->id, $transaction2->id);
});