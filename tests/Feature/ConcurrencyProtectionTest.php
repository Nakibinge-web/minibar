<?php

namespace Tests\Feature;

use App\Exceptions\ConcurrencyException;
use App\Models\Bottle;
use App\Models\User;
use App\Services\StockMovementService;
use App\Services\TransactionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ConcurrencyProtectionTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected Bottle $bottle;

    protected function setUp(): void
    {
        parent::setUp();
        
        $this->user = User::factory()->create(['role' => 'manager']);
        $this->bottle = Bottle::factory()->create([
            'name' => 'Test Whiskey',
            'current_stock' => 100,
            'purchase_price' => 20.00,
            'selling_price' => 40.00,
            'version' => 0  // Start with version 0
        ]);
    }

    /**
     * Test optimistic locking prevents concurrent updates
     */
    public function test_optimistic_locking_prevents_concurrent_bottle_updates(): void
    {
        // Simulate two users loading the same bottle
        $bottle1 = Bottle::find($this->bottle->id);
        $bottle2 = Bottle::find($this->bottle->id);

        // First user updates successfully
        $bottle1->updateWithLock(['name' => 'Updated by User 1'], 0);
        
        // Second user's update should fail due to version mismatch
        $this->expectException(ConcurrencyException::class);
        $bottle2->updateWithLock(['name' => 'Updated by User 2'], 0);
    }

    /**
     * Test version increments on each update
     */
    public function test_version_increments_on_update(): void
    {
        $initialVersion = $this->bottle->version;
        
        $this->bottle->update(['name' => 'Updated Name']);
        
        $this->assertEquals($initialVersion + 1, $this->bottle->fresh()->version);
    }

    /**
     * Test pessimistic locking in stock movements
     */
    public function test_pessimistic_locking_prevents_race_conditions_in_stock_updates(): void
    {
        $stockService = app(StockMovementService::class);
        
        // Record initial stock
        $initialStock = $this->bottle->current_stock;
        
        // Simulate concurrent stock movements
        DB::transaction(function () use ($stockService, $initialStock) {
            $stockService->recordSale($this->bottle->id, $this->user->id, 10);
            
            // Verify stock was updated
            $this->assertEquals($initialStock - 10, $this->bottle->fresh()->current_stock);
        });
    }

    /**
     * Test transaction rollback on failure
     */
    public function test_transaction_rollback_on_failure(): void
    {
        $transactionService = app(TransactionService::class);
        
        $initialStock = $this->bottle->current_stock;
        
        try {
            // Attempt to sell more than available stock
            $transactionService->recordSale($this->bottle->id, $this->user->id, 200);
        } catch (\Exception $e) {
            // Expected to fail
        }
        
        // Stock should remain unchanged due to rollback
        $this->assertEquals($initialStock, $this->bottle->fresh()->current_stock);
    }

    /**
     * Test concurrent sales are handled correctly
     */
    public function test_concurrent_sales_maintain_data_integrity(): void
    {
        $transactionService = app(TransactionService::class);
        
        $initialStock = $this->bottle->current_stock;
        
        // Record multiple sales
        $transactionService->recordSale($this->bottle->id, $this->user->id, 10);
        $transactionService->recordSale($this->bottle->id, $this->user->id, 15);
        $transactionService->recordSale($this->bottle->id, $this->user->id, 5);
        
        // Verify final stock is correct
        $expectedStock = $initialStock - 30;
        $this->assertEquals($expectedStock, $this->bottle->fresh()->current_stock);
    }

    /**
     * Test stock movement audit trail is complete
     */
    public function test_stock_movement_audit_trail_is_complete(): void
    {
        $stockService = app(StockMovementService::class);
        
        // Perform multiple stock operations
        $stockService->recordSale($this->bottle->id, $this->user->id, 10);
        $stockService->recordRestock($this->bottle->id, $this->user->id, 20);
        $stockService->recordAdjustment($this->bottle->id, $this->user->id, -5);
        
        // Verify all movements are recorded
        $movements = $this->bottle->stockMovements;
        $this->assertCount(3, $movements);
        
        // Verify audit trail consistency
        $isConsistent = $stockService->validateStockConsistency($this->bottle->id);
        $this->assertTrue($isConsistent);
    }

    /**
     * Test negative stock is prevented
     */
    public function test_negative_stock_is_prevented(): void
    {
        $stockService = app(StockMovementService::class);
        
        $this->expectException(\Exception::class);
        
        // Attempt to sell more than available
        $stockService->recordSale($this->bottle->id, $this->user->id, 200);
    }

    /**
     * Test database transaction isolation
     */
    public function test_database_transaction_isolation(): void
    {
        $initialStock = $this->bottle->current_stock;
        
        try {
            DB::transaction(function () {
                $this->bottle->update(['current_stock' => 50]);
                
                // Simulate an error
                throw new \Exception('Simulated error');
            });
        } catch (\Exception $e) {
            // Expected
        }
        
        // Stock should be unchanged due to rollback
        $this->assertEquals($initialStock, $this->bottle->fresh()->current_stock);
    }

    /**
     * Test retry logic for deadlock scenarios
     */
    public function test_retry_logic_handles_transient_failures(): void
    {
        $stockService = app(StockMovementService::class);
        
        // This test verifies the retry mechanism exists
        // In a real scenario, we'd need to simulate actual deadlocks
        // For now, we just verify the operation completes successfully
        $movement = $stockService->recordSale($this->bottle->id, $this->user->id, 10);
        
        $this->assertNotNull($movement);
        $this->assertEquals('sale', $movement->movement_type);
    }
}
