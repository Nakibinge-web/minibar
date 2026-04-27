<?php

use App\Models\Bottle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithoutMiddleware;

uses(RefreshDatabase::class, WithoutMiddleware::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->bottle = Bottle::create([
        'name' => 'Test Vodka',
        'type' => 'Vodka',
        'size' => '1L',
        'purchase_price' => 20.00,
        'selling_price' => 35.00,
        'current_stock' => 8,
        'low_stock_threshold' => 3
    ]);
});

test('can restock a bottle via API', function () {
    $response = $this->actingAs($this->user)->postJson('/stock/restock', [
        'bottle_id' => $this->bottle->id,
        'quantity' => 10,
        'notes' => 'Weekly restock'
    ]);

    $response->assertStatus(200);
    $response->assertJson([
        'success' => true,
        'message' => "Successfully restocked 10 units of {$this->bottle->name}"
    ]);

    // Verify bottle stock was updated
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(18);

    // Verify stock movement was recorded
    $this->assertDatabaseHas('stock_movements', [
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'movement_type' => 'restock',
        'quantity_change' => 10,
        'previous_stock' => 8,
        'new_stock' => 18,
        'notes' => 'Weekly restock'
    ]);
});

test('can adjust stock levels via API', function () {
    $response = $this->actingAs($this->user)->postJson('/stock/adjust', [
        'bottle_id' => $this->bottle->id,
        'quantity_change' => -3,
        'notes' => 'Broken bottles removed'
    ]);

    $response->assertStatus(200);
    $response->assertJson([
        'success' => true,
        'message' => "Successfully decreased stock by 3 units for {$this->bottle->name}"
    ]);

    // Verify bottle stock was updated
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(5);

    // Verify stock movement was recorded
    $this->assertDatabaseHas('stock_movements', [
        'bottle_id' => $this->bottle->id,
        'user_id' => $this->user->id,
        'movement_type' => 'adjustment',
        'quantity_change' => -3,
        'previous_stock' => 8,
        'new_stock' => 5
    ]);
});

test('validates restock request data', function () {
    $response = $this->actingAs($this->user)->postJson('/stock/restock', [
        'bottle_id' => 999, // Non-existent bottle
        'quantity' => -5,   // Negative quantity
    ]);

    $response->assertStatus(422);
    $response->assertJsonValidationErrors(['bottle_id', 'quantity']);
});

test('validates stock adjustment request data', function () {
    $response = $this->actingAs($this->user)->postJson('/stock/adjust', [
        'bottle_id' => $this->bottle->id,
        'quantity_change' => 0, // Zero change not allowed
        'notes' => str_repeat('a', 1001) // Too long notes
    ]);

    $response->assertStatus(422);
    $response->assertJsonValidationErrors(['quantity_change', 'notes']);
});

test('can retrieve stock history via API', function () {
    // Create some stock movements first with delays to ensure proper ordering
    $this->actingAs($this->user)->postJson('/stock/restock', [
        'bottle_id' => $this->bottle->id,
        'quantity' => 5
    ]);

    sleep(1); // Ensure different timestamps

    $this->actingAs($this->user)->postJson('/stock/adjust', [
        'bottle_id' => $this->bottle->id,
        'quantity_change' => -2
    ]);

    $response = $this->actingAs($this->user)->getJson('/api/stock/history', [
        'bottle_id' => $this->bottle->id
    ]);

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    
    $data = $response->json('data');
    expect($data)->toHaveCount(2);
    // Check that we have both movement types
    $movementTypes = collect($data)->pluck('movement_type')->toArray();
    expect($movementTypes)->toContain('adjustment');
    expect($movementTypes)->toContain('restock');
});

test('can filter stock history by movement type', function () {
    // Create different types of movements
    $this->actingAs($this->user)->postJson('/stock/restock', [
        'bottle_id' => $this->bottle->id,
        'quantity' => 5
    ]);

    $this->actingAs($this->user)->postJson('/stock/adjust', [
        'bottle_id' => $this->bottle->id,
        'quantity_change' => -1
    ]);

    // Filter for only restock movements
    $response = $this->actingAs($this->user)->getJson('/api/stock/history?' . http_build_query([
        'bottle_id' => $this->bottle->id,
        'movement_type' => 'restock'
    ]));

    $response->assertStatus(200);
    $data = $response->json('data');
    expect($data)->toHaveCount(1);
    expect($data[0]['movement_type'])->toBe('restock');
});

test('can validate stock consistency via API', function () {
    $response = $this->actingAs($this->user)->getJson("/api/stock/validate/{$this->bottle->id}");

    $response->assertStatus(200);
    $response->assertJson([
        'success' => true,
        'data' => [
            'bottle_id' => $this->bottle->id,
            'bottle_name' => $this->bottle->name,
            'is_consistent' => true,
            'current_stock' => $this->bottle->current_stock
        ]
    ]);
});

test('can retrieve low stock bottles via API', function () {
    // Create a low stock bottle
    $lowStockBottle = Bottle::create([
        'name' => 'Low Stock Rum',
        'type' => 'Rum',
        'size' => '750ml',
        'purchase_price' => 15.00,
        'selling_price' => 25.00,
        'current_stock' => 2,
        'low_stock_threshold' => 5
    ]);

    $response = $this->actingAs($this->user)->getJson('/api/stock/low-stock');

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    
    $data = $response->json('data');
    expect($data)->toHaveCount(1);
    expect($data[0]['name'])->toBe('Low Stock Rum');
});

test('can retrieve stock summary via API', function () {
    $response = $this->actingAs($this->user)->getJson('/api/stock/summary');

    $response->assertStatus(200);
    $response->assertJson(['success' => true]);
    
    $data = $response->json('data');
    expect($data)->toHaveKeys([
        'total_bottles',
        'low_stock_count',
        'out_of_stock_count',
        'total_stock_value',
        'recent_movements'
    ]);
    
    expect($data['total_bottles'])->toBe(1);
    expect($data['total_stock_value'])->toBe(160); // 8 * 20.00 (as integer)
});

test('handles errors gracefully when restocking non-existent bottle', function () {
    $response = $this->actingAs($this->user)->postJson('/stock/restock', [
        'bottle_id' => 999,
        'quantity' => 10
    ]);

    $response->assertStatus(422);
    $response->assertJsonValidationErrors(['bottle_id']);
});

test('prevents negative stock through adjustments', function () {
    $response = $this->actingAs($this->user)->postJson('/stock/adjust', [
        'bottle_id' => $this->bottle->id,
        'quantity_change' => -20, // More than current stock
        'notes' => 'This should fail'
    ]);

    $response->assertStatus(422);
    $response->assertJson(['success' => false]);
    
    // Verify stock was not changed
    $this->bottle->refresh();
    expect($this->bottle->current_stock)->toBe(8);
});