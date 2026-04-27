<?php

use App\Models\Bottle;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutMiddleware(\App\Http\Middleware\VerifyCsrfToken::class);
    
    $this->user = User::factory()->create();
    $this->bottle = Bottle::create([
        'name' => 'Test Vodka',
        'type' => 'Vodka',
        'size' => '750ml',
        'purchase_price' => 20.00,
        'selling_price' => 35.00,
        'current_stock' => 15,
        'low_stock_threshold' => 5,
    ]);
});

test('sales index page loads successfully', function () {
    $response = $this->actingAs($this->user)->get('/sales');
    
    if ($response->status() !== 200) {
        dump($response->getContent());
    }
    
    $response->assertStatus(200);
});

test('can record a sale transaction via API', function () {
    $saleData = [
        'bottle_id' => $this->bottle->id,
        'quantity' => 3,
    ];

    $response = $this->actingAs($this->user)
        ->postJson('/api/sales', $saleData);

    $response->assertStatus(201);
    $response->assertJson([
        'success' => true,
        'message' => 'Sale recorded successfully',
    ]);

    $response->assertJsonStructure([
        'success',
        'message',
        'data' => [
            'id',
            'bottle_id',
            'user_id',
            'quantity',
            'unit_price',
            'total_amount',
            'profit_amount',
            'transaction_date',
            'bottle',
            'user',
        ],
    ]);

    // Verify transaction was created
    $this->assertDatabaseHas('transactions', [
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'quantity' => 3,
    ]);

    // Verify stock was reduced
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(12);
});

test('sale validation prevents invalid data', function () {
    $invalidData = [
        'bottle_id' => 999, // Non-existent bottle
        'quantity' => -1,   // Invalid quantity
    ];

    $response = $this->actingAs($this->user)
        ->postJson('/api/sales', $invalidData);

    $response->assertStatus(422);
    $response->assertJsonValidationErrors(['bottle_id', 'quantity']);
});

test('sale fails when insufficient stock', function () {
    $saleData = [
        'bottle_id' => $this->bottle->id,
        'quantity' => 20, // More than available stock (15)
    ];

    $response = $this->actingAs($this->user)
        ->postJson('/api/sales', $saleData);

    $response->assertStatus(422);
    $response->assertJson([
        'success' => false,
        'code' => 'VALIDATION_ERROR',
    ]);
    $response->assertJsonFragment(['message' => 'Insufficient stock. Available: 15, Requested: 20']);
});

test('can retrieve transaction history', function () {
    // Create some transactions
    Transaction::create([
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'quantity' => 2,
        'unit_price' => 35.00,
        'total_amount' => 70.00,
        'profit_amount' => 30.00,
        'transaction_date' => now(),
    ]);

    $response = $this->actingAs($this->user)
        ->getJson('/api/sales/history');

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    $response->assertJsonStructure([
        'success',
        'data' => [
            '*' => [
                'id',
                'bottle_id',
                'user_id',
                'quantity',
                'unit_price',
                'total_amount',
                'profit_amount',
                'transaction_date',
                'bottle',
                'user',
            ],
        ],
    ]);
});

test('can filter transaction history by bottle', function () {
    $otherBottle = Bottle::create([
        'name' => 'Other Bottle',
        'type' => 'Rum',
        'size' => '750ml',
        'purchase_price' => 15.00,
        'selling_price' => 25.00,
        'current_stock' => 10,
    ]);

    // Create transactions for both bottles
    Transaction::create([
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 35.00,
        'total_amount' => 35.00,
        'profit_amount' => 15.00,
        'transaction_date' => now(),
    ]);

    Transaction::create([
        'bottle_id' => $otherBottle->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 25.00,
        'total_amount' => 25.00,
        'profit_amount' => 10.00,
        'transaction_date' => now(),
    ]);

    $response = $this->actingAs($this->user)
        ->getJson('/api/sales/history?bottle_id=' . $this->bottle->id);

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    
    $data = $response->json('data');
    expect($data)->toHaveCount(1);
    expect($data[0]['bottle_id'])->toBe($this->bottle->id);
});

test('can get sales summary', function () {
    // Create some transactions
    Transaction::create([
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'quantity' => 2,
        'unit_price' => 35.00,
        'total_amount' => 70.00,
        'profit_amount' => 30.00,
        'transaction_date' => now(),
    ]);

    $response = $this->actingAs($this->user)
        ->getJson('/api/sales/summary?' . http_build_query([
            'start_date' => now()->subDay()->format('Y-m-d'),
            'end_date' => now()->addDay()->format('Y-m-d'),
        ]));

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    $response->assertJsonStructure([
        'success',
        'data' => [
            'total_transactions',
            'total_revenue',
            'total_profit',
            'total_items_sold',
            'average_transaction_value',
        ],
    ]);
});

test('can validate stock availability', function () {
    $response = $this->actingAs($this->user)
        ->postJson('/api/sales/validate-stock', [
            'bottle_id' => $this->bottle->id,
            'quantity' => 10,
        ]);

    $response->assertStatus(200);
    $response->assertJson([
        'success' => true,
        'data' => [
            'is_available' => true,
            'available_stock' => 15,
            'requested_quantity' => 10,
        ],
    ]);
});

test('stock validation shows unavailable when insufficient', function () {
    $response = $this->actingAs($this->user)
        ->postJson('/api/sales/validate-stock', [
            'bottle_id' => $this->bottle->id,
            'quantity' => 20,
        ]);

    $response->assertStatus(200);
    $response->assertJson([
        'success' => true,
        'data' => [
            'is_available' => false,
            'available_stock' => 15,
            'requested_quantity' => 20,
        ],
    ]);
});

test('can calculate potential profit', function () {
    $response = $this->actingAs($this->user)
        ->postJson('/api/sales/calculate-profit', [
            'bottle_id' => $this->bottle->id,
            'quantity' => 3,
        ]);

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    $response->assertJsonStructure([
        'success',
        'data' => [
            'unit_price',
            'total_amount',
            'profit_amount',
            'profit_per_unit',
            'profit_margin_percentage',
        ],
    ]);

    $data = $response->json('data');
    expect($data['unit_price'])->toBe(35.00);
    expect($data['total_amount'])->toBe(105.00);
    expect($data['profit_amount'])->toBe(45.00);
});

test('can show specific transaction', function () {
    $transaction = Transaction::create([
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 35.00,
        'total_amount' => 35.00,
        'profit_amount' => 15.00,
        'transaction_date' => now(),
    ]);

    $response = $this->actingAs($this->user)
        ->getJson('/sales/' . $transaction->id);

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    $response->assertJsonStructure([
        'success',
        'data' => [
            'id',
            'bottle_id',
            'user_id',
            'quantity',
            'unit_price',
            'total_amount',
            'profit_amount',
            'transaction_date',
            'bottle',
            'user',
        ],
    ]);
});

test('can get recent transactions', function () {
    Transaction::create([
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'quantity' => 1,
        'unit_price' => 35.00,
        'total_amount' => 35.00,
        'profit_amount' => 15.00,
        'transaction_date' => now(),
    ]);

    $response = $this->actingAs($this->user)
        ->getJson('/api/sales/recent?limit=5');

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    $response->assertJsonStructure([
        'success',
        'data' => [
            '*' => [
                'id',
                'bottle_id',
                'user_id',
                'quantity',
                'unit_price',
                'total_amount',
                'profit_amount',
                'transaction_date',
                'bottle',
                'user',
            ],
        ],
    ]);
});

test('requires authentication for all endpoints', function () {
    $endpoints = [
        ['GET', '/sales'],
        ['POST', '/api/sales'],
        ['GET', '/api/sales/history'],
        ['GET', '/api/sales/summary?start_date=2024-01-01&end_date=2024-01-31'],
        ['POST', '/api/sales/validate-stock'],
        ['POST', '/api/sales/calculate-profit'],
        ['GET', '/api/sales/recent'],
    ];

    foreach ($endpoints as [$method, $url]) {
        $response = $this->json($method, $url);
        $response->assertStatus(401); // Unauthorized for unauthenticated users
    }
});