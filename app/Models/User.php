<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    /**
     * Get all user preferences
     */
    public function preferences()
    {
        return $this->hasMany(UserPreference::class);
    }

    /**
     * Get dashboard preferences
     */
    public function dashboardPreferences()
    {
        return $this->preferences()->ofType('dashboard');
    }

    /**
     * Get a specific preference value with default fallback
     */
    public function getPreference(string $key, string $type = 'dashboard', $default = null)
    {
        $preference = $this->preferences()
            ->ofType($type)
            ->withKey($key)
            ->first();

        return $preference ? $preference->getValueWithDefault($default) : $default;
    }

    /**
     * Set a preference value
     */
    public function setPreference(string $key, $value, string $type = 'dashboard')
    {
        return $this->preferences()->updateOrCreate(
            [
                'preference_key' => $key,
                'preference_type' => $type,
            ],
            [
                'preference_value' => $value,
            ]
        );
    }

    /**
     * Check if user is a manager
     */
    public function isManager(): bool
    {
        return $this->role === 'manager';
    }

    /**
     * Check if user is staff
     */
    public function isStaff(): bool
    {
        return $this->role === 'staff';
    }

    /**
     * Check if user has a specific role
     */
    public function hasRole(string $role): bool
    {
        return $this->role === $role;
    }
}
