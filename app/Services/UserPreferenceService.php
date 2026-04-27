<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserPreference;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class UserPreferenceService
{
    /**
     * Default dashboard preferences
     */
    protected array $defaultDashboardPreferences = [
        'dashboard_layout' => [
            'widgets' => [
                'stock_metrics' => ['enabled' => true, 'position' => 1],
                'sales_metrics' => ['enabled' => true, 'position' => 2],
                'profit_metrics' => ['enabled' => true, 'position' => 3],
                'alert_metrics' => ['enabled' => true, 'position' => 4],
                'kpi_metrics' => ['enabled' => true, 'position' => 5],
                'trend_metrics' => ['enabled' => true, 'position' => 6],
            ],
            'columns' => 2,
            'theme' => 'light',
        ],
        'dashboard_period' => 30, // Default period in days
        'refresh_interval' => 300, // Refresh interval in seconds (5 minutes)
        'chart_preferences' => [
            'chart_type' => 'line', // line, bar, area
            'show_grid' => true,
            'show_legend' => true,
            'color_scheme' => 'default',
        ],
        'alert_preferences' => [
            'show_resolved' => false,
            'group_by_severity' => true,
            'max_alerts_display' => 10,
        ],
    ];

    /**
     * Get all preferences for a user
     *
     * @param int $userId
     * @param string|null $type
     * @return Collection
     */
    public function getUserPreferences(int $userId, ?string $type = null): Collection
    {
        $query = UserPreference::where('user_id', $userId);
        
        if ($type) {
            $query->ofType($type);
        }

        return $query->get();
    }

    /**
     * Get a specific preference for a user
     *
     * @param int $userId
     * @param string $key
     * @param string $type
     * @param mixed $default
     * @return mixed
     */
    public function getUserPreference(int $userId, string $key, string $type = 'dashboard', $default = null)
    {
        $user = User::find($userId);
        
        if (!$user) {
            throw new InvalidArgumentException("User with ID {$userId} not found");
        }

        return $user->getPreference($key, $type, $default);
    }

    /**
     * Set a preference for a user
     *
     * @param int $userId
     * @param string $key
     * @param mixed $value
     * @param string $type
     * @return UserPreference
     */
    public function setUserPreference(int $userId, string $key, $value, string $type = 'dashboard'): UserPreference
    {
        $user = User::find($userId);
        
        if (!$user) {
            throw new InvalidArgumentException("User with ID {$userId} not found");
        }

        // Validate preference value based on key
        $this->validatePreferenceValue($key, $value, $type);

        return $user->setPreference($key, $value, $type);
    }

    /**
     * Set multiple preferences for a user
     *
     * @param int $userId
     * @param array $preferences
     * @param string $type
     * @return Collection
     */
    public function setMultipleUserPreferences(int $userId, array $preferences, string $type = 'dashboard'): Collection
    {
        $user = User::find($userId);
        
        if (!$user) {
            throw new InvalidArgumentException("User with ID {$userId} not found");
        }

        $updatedPreferences = new Collection();

        DB::transaction(function () use ($user, $preferences, $type, &$updatedPreferences) {
            foreach ($preferences as $key => $value) {
                $this->validatePreferenceValue($key, $value, $type);
                $preference = $user->setPreference($key, $value, $type);
                $updatedPreferences->push($preference);
            }
        });

        return $updatedPreferences;
    }

    /**
     * Get dashboard preferences with defaults
     *
     * @param int $userId
     * @return array
     */
    public function getDashboardPreferences(int $userId): array
    {
        $user = User::find($userId);
        
        if (!$user) {
            throw new InvalidArgumentException("User with ID {$userId} not found");
        }

        $preferences = [];
        
        foreach ($this->defaultDashboardPreferences as $key => $defaultValue) {
            $preferences[$key] = $user->getPreference($key, 'dashboard', $defaultValue);
        }

        return $preferences;
    }

    /**
     * Update dashboard layout preferences
     *
     * @param int $userId
     * @param array $layoutConfig
     * @return UserPreference
     */
    public function updateDashboardLayout(int $userId, array $layoutConfig): UserPreference
    {
        // Merge with existing layout preferences
        $currentLayout = $this->getUserPreference($userId, 'dashboard_layout', 'dashboard', $this->defaultDashboardPreferences['dashboard_layout']);
        $mergedLayout = array_merge($currentLayout, $layoutConfig);

        return $this->setUserPreference($userId, 'dashboard_layout', $mergedLayout, 'dashboard');
    }

    /**
     * Update widget preferences
     *
     * @param int $userId
     * @param string $widgetName
     * @param array $widgetConfig
     * @return UserPreference
     */
    public function updateWidgetPreferences(int $userId, string $widgetName, array $widgetConfig): UserPreference
    {
        $currentLayout = $this->getUserPreference($userId, 'dashboard_layout', 'dashboard', $this->defaultDashboardPreferences['dashboard_layout']);
        
        if (!isset($currentLayout['widgets'])) {
            $currentLayout['widgets'] = [];
        }

        $currentLayout['widgets'][$widgetName] = array_merge(
            $currentLayout['widgets'][$widgetName] ?? [],
            $widgetConfig
        );

        return $this->setUserPreference($userId, 'dashboard_layout', $currentLayout, 'dashboard');
    }

    /**
     * Reset preferences to defaults
     *
     * @param int $userId
     * @param string $type
     * @return bool
     */
    public function resetPreferencesToDefaults(int $userId, string $type = 'dashboard'): bool
    {
        $user = User::find($userId);
        
        if (!$user) {
            throw new InvalidArgumentException("User with ID {$userId} not found");
        }

        return DB::transaction(function () use ($user, $type) {
            // Delete existing preferences of this type
            $user->preferences()->ofType($type)->delete();

            // Set default preferences if it's dashboard type
            if ($type === 'dashboard') {
                foreach ($this->defaultDashboardPreferences as $key => $value) {
                    $user->setPreference($key, $value, $type);
                }
            }

            return true;
        });
    }

    /**
     * Delete a specific preference
     *
     * @param int $userId
     * @param string $key
     * @param string $type
     * @return bool
     */
    public function deleteUserPreference(int $userId, string $key, string $type = 'dashboard'): bool
    {
        return UserPreference::where('user_id', $userId)
            ->where('preference_key', $key)
            ->where('preference_type', $type)
            ->delete() > 0;
    }

    /**
     * Export user preferences
     *
     * @param int $userId
     * @param string|null $type
     * @return array
     */
    public function exportUserPreferences(int $userId, ?string $type = null): array
    {
        $preferences = $this->getUserPreferences($userId, $type);
        
        $exported = [];
        foreach ($preferences as $preference) {
            $exported[$preference->preference_type][$preference->preference_key] = $preference->preference_value;
        }

        return $exported;
    }

    /**
     * Import user preferences
     *
     * @param int $userId
     * @param array $preferences
     * @param bool $overwrite
     * @return Collection
     */
    public function importUserPreferences(int $userId, array $preferences, bool $overwrite = false): Collection
    {
        $user = User::find($userId);
        
        if (!$user) {
            throw new InvalidArgumentException("User with ID {$userId} not found");
        }

        $importedPreferences = new Collection();

        DB::transaction(function () use ($user, $preferences, $overwrite, &$importedPreferences) {
            foreach ($preferences as $type => $typePreferences) {
                if ($overwrite) {
                    // Delete existing preferences of this type
                    $user->preferences()->ofType($type)->delete();
                }

                foreach ($typePreferences as $key => $value) {
                    $this->validatePreferenceValue($key, $value, $type);
                    $preference = $user->setPreference($key, $value, $type);
                    $importedPreferences->push($preference);
                }
            }
        });

        return $importedPreferences;
    }

    /**
     * Validate preference value based on key and type
     *
     * @param string $key
     * @param mixed $value
     * @param string $type
     * @throws InvalidArgumentException
     */
    protected function validatePreferenceValue(string $key, $value, string $type): void
    {
        if ($type === 'dashboard') {
            switch ($key) {
                case 'dashboard_period':
                    if (!is_numeric($value) || $value < 1 || $value > 365) {
                        throw new InvalidArgumentException('Dashboard period must be between 1 and 365 days');
                    }
                    break;

                case 'refresh_interval':
                    if (!is_numeric($value) || $value < 30 || $value > 3600) {
                        throw new InvalidArgumentException('Refresh interval must be between 30 and 3600 seconds');
                    }
                    break;

                case 'dashboard_layout':
                    if (!is_array($value)) {
                        throw new InvalidArgumentException('Dashboard layout must be an array');
                    }
                    break;

                case 'chart_preferences':
                    if (!is_array($value)) {
                        throw new InvalidArgumentException('Chart preferences must be an array');
                    }
                    if (isset($value['chart_type']) && !in_array($value['chart_type'], ['line', 'bar', 'area'])) {
                        throw new InvalidArgumentException('Invalid chart type');
                    }
                    break;

                case 'alert_preferences':
                    if (!is_array($value)) {
                        throw new InvalidArgumentException('Alert preferences must be an array');
                    }
                    if (isset($value['max_alerts_display']) && (!is_numeric($value['max_alerts_display']) || $value['max_alerts_display'] < 1 || $value['max_alerts_display'] > 100)) {
                        throw new InvalidArgumentException('Max alerts display must be between 1 and 100');
                    }
                    break;
            }
        }
    }

    /**
     * Get preference statistics
     *
     * @return array
     */
    public function getPreferenceStatistics(): array
    {
        $totalUsers = User::count();
        $usersWithPreferences = User::has('preferences')->count();
        $totalPreferences = UserPreference::count();
        $preferencesByType = UserPreference::select('preference_type', DB::raw('count(*) as count'))
            ->groupBy('preference_type')
            ->pluck('count', 'preference_type')
            ->toArray();

        return [
            'total_users' => $totalUsers,
            'users_with_preferences' => $usersWithPreferences,
            'users_with_preferences_percentage' => $totalUsers > 0 ? round(($usersWithPreferences / $totalUsers) * 100, 2) : 0,
            'total_preferences' => $totalPreferences,
            'preferences_by_type' => $preferencesByType,
            'average_preferences_per_user' => $usersWithPreferences > 0 ? round($totalPreferences / $usersWithPreferences, 2) : 0,
        ];
    }

    /**
     * Get default preferences for a specific type
     *
     * @param string $type
     * @return array
     */
    public function getDefaultPreferences(string $type = 'dashboard'): array
    {
        return match ($type) {
            'dashboard' => $this->defaultDashboardPreferences,
            default => [],
        };
    }
}