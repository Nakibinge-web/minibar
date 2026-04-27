<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\RoleService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class UserRoleController extends Controller
{
    protected RoleService $roleService;

    public function __construct(RoleService $roleService)
    {
        $this->roleService = $roleService;
    }

    /**
     * Get all users with their roles
     */
    public function index()
    {
        $users = User::select('id', 'name', 'email', 'role', 'created_at')
            ->orderBy('name')
            ->get();

        return response()->json([
            'success' => true,
            'users' => $users,
            'statistics' => $this->roleService->getRoleStatistics(),
        ]);
    }

    /**
     * Update a user's role
     */
    public function update(Request $request, User $user)
    {
        $validator = Validator::make($request->all(), [
            'role' => 'required|in:staff,manager',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $success = $this->roleService->updateUserRole($user, $request->role);

            return response()->json([
                'success' => $success,
                'message' => $success ? 'User role updated successfully' : 'Failed to update user role',
                'user' => $user->fresh(['id', 'name', 'email', 'role']),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 400);
        }
    }

    /**
     * Bulk update user roles
     */
    public function bulkUpdate(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'users' => 'required|array',
            'users.*.user_id' => 'required|exists:users,id',
            'users.*.role' => 'required|in:staff,manager',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $userRoles = collect($request->users)->pluck('role', 'user_id')->toArray();
        $results = $this->roleService->bulkUpdateRoles($userRoles);

        return response()->json([
            'success' => true,
            'message' => 'Bulk role update completed',
            'results' => $results,
        ]);
    }

    /**
     * Get users by role
     */
    public function byRole(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'role' => 'required|in:staff,manager',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $users = $this->roleService->getUsersByRole($request->role);

        return response()->json([
            'success' => true,
            'role' => $request->role,
            'users' => $users,
        ]);
    }

    /**
     * Get role statistics
     */
    public function statistics()
    {
        return response()->json([
            'success' => true,
            'statistics' => $this->roleService->getRoleStatistics(),
        ]);
    }
}
