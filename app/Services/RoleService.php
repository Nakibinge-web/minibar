<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Log;

class RoleService
{
    /**
     * Update user role
     */
    public function updateUserRole(User $user, string $role): bool
    {
        if (!in_array($role, ['staff', 'manager'])) {
            throw new \InvalidArgumentException("Invalid role: {$role}");
        }

        $oldRole = $user->role;
        $user->role = $role;
        $success = $user->save();

        if ($success) {
            Log::info('User role updated', [
                'user_id' => $user->id,
                'user_email' => $user->email,
                'old_role' => $oldRole,
                'new_role' => $role,
                'updated_at' => now(),
            ]);
        }

        return $success;
    }

    /**
     * Bulk update user roles
     */
    public function bulkUpdateRoles(array $userRoles): array
    {
        $results = [];

        foreach ($userRoles as $userId => $role) {
            $user = User::find($userId);
            
            if (!$user) {
                $results[$userId] = [
                    'success' => false,
                    'message' => 'User not found',
                ];
                continue;
            }

            try {
                $success = $this->updateUserRole($user, $role);
                $results[$userId] = [
                    'success' => $success,
                    'message' => $success ? 'Role updated successfully' : 'Failed to update role',
                ];
            } catch (\Exception $e) {
                $results[$userId] = [
                    'success' => false,
                    'message' => $e->getMessage(),
                ];
            }
        }

        return $results;
    }

    /**
     * Get users by role
     */
    public function getUsersByRole(string $role)
    {
        return User::where('role', $role)->get();
    }

    /**
     * Get role statistics
     */
    public function getRoleStatistics(): array
    {
        return [
            'total_users' => User::count(),
            'managers' => User::where('role', 'manager')->count(),
            'staff' => User::where('role', 'staff')->count(),
        ];
    }
}
