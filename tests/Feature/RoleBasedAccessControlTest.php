<?php

namespace Tests\Feature;

use App\Models\Bottle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleBasedAccessControlTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_view_inventory(): void
    {
        $staff = User::factory()->staff()->create();

        $response = $this->actingAs($staff)->get(route('inventory.index'));

        $response->assertStatus(200);
    }

    public function test_staff_cannot_create_inventory(): void
    {
        $staff = User::factory()->staff()->create();

        $response = $this->actingAs($staff)->postJson(route('inventory.store'), [
            'name' => 'Test Bottle',
            'type' => 'Whiskey',
            'size' => '750ml',
            'purchase_price' => 20.00,
            'selling_price' => 35.00,
            'current_stock' => 10,
            'low_stock_threshold' => 5,
        ]);

        $response->assertStatus(403);
    }

    public function test_manager_can_create_inventory(): void
    {
        $manager = User::factory()->manager()->create();

        $response = $this->actingAs($manager)->postJson(route('inventory.store'), [
            'name' => 'Test Bottle',
            'type' => 'Whiskey',
            'size' => '750ml',
            'purchase_price' => 20.00,
            'selling_price' => 35.00,
            'current_stock' => 10,
            'low_stock_threshold' => 5,
        ]);

        $response->assertStatus(201);
    }

    public function test_staff_can_record_sales(): void
    {
        $staff = User::factory()->staff()->create();

        $response = $this->actingAs($staff)->get(route('sales.index'));

        $response->assertStatus(200);
    }

    public function test_staff_cannot_access_reports_api(): void
    {
        $staff = User::factory()->staff()->create();

        $response = $this->actingAs($staff)->getJson(route('reports.daily'));

        $response->assertStatus(403);
    }

    public function test_manager_can_access_reports_api(): void
    {
        $manager = User::factory()->manager()->create();

        $response = $this->actingAs($manager)->getJson(route('reports.daily'));

        $response->assertStatus(200);
    }

    public function test_staff_cannot_adjust_stock(): void
    {
        $staff = User::factory()->staff()->create();
        $bottle = Bottle::factory()->create();

        $response = $this->actingAs($staff)->postJson(route('stock.adjust'), [
            'bottle_id' => $bottle->id,
            'quantity_change' => 10,
            'notes' => 'Test adjustment',
        ]);

        $response->assertStatus(403);
    }

    public function test_manager_can_adjust_stock(): void
    {
        $manager = User::factory()->manager()->create();
        $bottle = Bottle::factory()->create();

        $response = $this->actingAs($manager)->postJson(route('stock.adjust'), [
            'bottle_id' => $bottle->id,
            'quantity_change' => 10,
            'notes' => 'Test adjustment',
        ]);

        $response->assertStatus(200);
    }

    public function test_user_role_can_be_updated(): void
    {
        $manager = User::factory()->manager()->create();
        $staff = User::factory()->staff()->create();

        $response = $this->actingAs($manager)->putJson("/api/users/{$staff->id}/role", [
            'role' => 'manager',
        ]);

        $response->assertStatus(200);
        $this->assertEquals('manager', $staff->fresh()->role);
    }

    public function test_staff_cannot_update_roles(): void
    {
        $staff = User::factory()->staff()->create();
        $otherStaff = User::factory()->staff()->create();

        $response = $this->actingAs($staff)->putJson("/api/users/{$otherStaff->id}/role", [
            'role' => 'manager',
        ]);

        $response->assertStatus(403);
    }
}
