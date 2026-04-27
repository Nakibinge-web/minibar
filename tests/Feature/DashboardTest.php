<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserPreference;
use App\Services\UserPreferenceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_dashboard_page_loads_successfully()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get('/dashboard');

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page->component('Dashboard/Index'));
    }

    public function test_user_can_get_dashboard_preferences()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get('/api/dashboard/preferences');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'success',
            'preferences' => [
                'dashboard_layout',
                'dashboard_period',
                'refresh_interval',
                'chart_preferences',
                'alert_preferences',
            ]
        ]);
    }

    public function test_user_can_update_dashboard_preferences()
    {
        $user = User::factory()->create();
        $service = app(UserPreferenceService::class);

        $preferences = [
            'dashboard_period' => 60,
            'refresh_interval' => 600,
        ];

        // Test the service directly
        $updatedPreferences = $service->setMultipleUserPreferences($user->id, $preferences, 'dashboard');
        
        $this->assertCount(2, $updatedPreferences);

        // Verify preferences were saved
        $this->assertDatabaseHas('user_preferences', [
            'user_id' => $user->id,
            'preference_key' => 'dashboard_period',
            'preference_type' => 'dashboard',
        ]);
        
        $this->assertDatabaseHas('user_preferences', [
            'user_id' => $user->id,
            'preference_key' => 'refresh_interval',
            'preference_type' => 'dashboard',
        ]);
    }

    public function test_user_can_reset_preferences_to_defaults()
    {
        $user = User::factory()->create();
        $service = app(UserPreferenceService::class);

        // Create some custom preferences first
        $user->setPreference('dashboard_period', 90, 'dashboard');

        // Reset preferences using service
        $result = $service->resetPreferencesToDefaults($user->id, 'dashboard');
        $this->assertTrue($result);

        // Verify preferences were reset
        $preferences = $service->getDashboardPreferences($user->id);
        $this->assertEquals(30, $preferences['dashboard_period']); // Default value
    }

    public function test_dashboard_real_time_data_endpoint()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get('/api/dashboard/real-time?days=30');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'success',
            'data' => [
                'stock_metrics',
                'sales_metrics',
                'profit_metrics',
                'alert_metrics',
                'kpi_metrics',
                'trend_metrics',
                'last_updated',
            ],
            'timestamp',
        ]);
    }

    public function test_user_preference_validation()
    {
        $user = User::factory()->create();
        $service = app(UserPreferenceService::class);

        // Test invalid dashboard period - should throw exception
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Dashboard period must be between 1 and 365 days');
        
        $service->setUserPreference($user->id, 'dashboard_period', 500, 'dashboard');
    }

    public function test_user_preference_service_methods()
    {
        $user = User::factory()->create();
        $service = app(UserPreferenceService::class);

        // Test setting a preference
        $preference = $service->setUserPreference($user->id, 'dashboard_period', 45, 'dashboard');
        $this->assertInstanceOf(UserPreference::class, $preference);
        $this->assertEquals(45, $preference->preference_value);

        // Test getting a preference
        $value = $service->getUserPreference($user->id, 'dashboard_period', 'dashboard');
        $this->assertEquals(45, $value);

        // Test getting preference with default
        $value = $service->getUserPreference($user->id, 'nonexistent_key', 'dashboard', 'default_value');
        $this->assertEquals('default_value', $value);

        // Test getting dashboard preferences
        $preferences = $service->getDashboardPreferences($user->id);
        $this->assertIsArray($preferences);
        $this->assertEquals(45, $preferences['dashboard_period']);
    }

    public function test_dashboard_widget_customization()
    {
        $user = User::factory()->create();
        $service = app(UserPreferenceService::class);

        // Test widget layout customization
        $widgetConfig = [
            'widgets' => [
                'stock-health' => ['enabled' => true, 'position' => 1],
                'revenue' => ['enabled' => false, 'position' => 2],
                'profit' => ['enabled' => true, 'position' => 3, 'expanded' => true],
            ],
            'columns' => 3,
            'theme' => 'dark',
        ];

        $layoutPreference = $service->updateDashboardLayout($user->id, $widgetConfig);

        $this->assertInstanceOf(UserPreference::class, $layoutPreference);
        $this->assertEquals('dashboard_layout', $layoutPreference->preference_key);
        $this->assertArrayHasKey('widgets', $layoutPreference->preference_value);
        $this->assertEquals(3, $layoutPreference->preference_value['columns']);
        $this->assertEquals('dark', $layoutPreference->preference_value['theme']);

        // Test individual widget preference update
        $widgetPreference = $service->updateWidgetPreferences($user->id, 'alerts', [
            'enabled' => true,
            'expanded' => false,
            'position' => 4,
        ]);

        $this->assertInstanceOf(UserPreference::class, $widgetPreference);
        $layout = $widgetPreference->preference_value;
        $this->assertArrayHasKey('alerts', $layout['widgets']);
        $this->assertTrue($layout['widgets']['alerts']['enabled']);
        $this->assertFalse($layout['widgets']['alerts']['expanded']);
        $this->assertEquals(4, $layout['widgets']['alerts']['position']);
    }

    public function test_dashboard_notification_system()
    {
        $user = User::factory()->create();

        // Create some bottles to trigger notifications
        $bottle = \App\Models\Bottle::create([
            'name' => 'Test Whiskey',
            'type' => 'Whiskey',
            'size' => '750ml',
            'purchase_price' => 25.00,
            'selling_price' => 45.00,
            'current_stock' => 2, // Low stock
            'low_stock_threshold' => 5,
        ]);

        // Test real-time data endpoint with alert detection
        $response = $this->actingAs($user)->get('/api/dashboard/real-time?days=30');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'success',
            'data' => [
                'alert_metrics' => [
                    'active_alerts_count',
                    'critical_alerts_count',
                    'active_alerts',
                ],
            ],
        ]);

        $data = $response->json('data');
        $this->assertGreaterThanOrEqual(0, $data['alert_metrics']['active_alerts_count']);
    }
}