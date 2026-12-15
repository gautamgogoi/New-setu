<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Models\RelationshipManager;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

class RmAssignmentRuleController
{
    use ChecksPermissions;

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'applications.assign');
        if (! Schema::hasTable('rm_assignment_rules')) {
            return response()->json(['message' => 'RM assignment setup is awaiting its database migration.'], 503);
        }

        $categories = DB::table('service_categories')
            ->orderBy('name')
            ->get(['id', 'name']);

        $products = DB::table('products')
            ->orderBy('name')
            ->get(['id', 'name', 'service_id']);

        $rms = RelationshipManager::with('user')
            ->whereHas('user', fn ($q) => $q->where('status', '!=', 'suspended'))
            ->orderBy('id')
            ->get()
            ->map(fn ($rm) => [
                'id' => $rm->id,
                'user_id' => $rm->user_id,
                'name' => $rm->user?->name ?? $rm->rm_code,
                'email' => $rm->user?->email,
                'rm_code' => $rm->rm_code,
            ]);

        $rules = DB::table('rm_assignment_rules as r')
            ->leftJoin('relationship_managers as rm', 'rm.id', '=', 'r.relationship_manager_id')
            ->leftJoin('users as u', 'u.id', '=', 'rm.user_id')
            ->orderBy('r.scope_type')
            ->orderBy('r.scope_id')
            ->get([
                'r.id', 'r.scope_type', 'r.scope_id', 'r.relationship_manager_id',
                'r.is_active', 'u.name as rm_name', 'rm.rm_code',
            ]);

        return response()->json([
            'categories' => $categories,
            'products' => $products,
            'relationship_managers' => $rms,
            'rules' => $rules,
        ]);
    }

    public function upsert(Request $request): JsonResponse
    {
        $this->authorize($request, 'applications.assign');
        if (! Schema::hasTable('rm_assignment_rules')) {
            return response()->json(['message' => 'RM assignment setup is awaiting its database migration.'], 503);
        }

        $data = $request->validate([
            'scope_type' => ['required', Rule::in(['category', 'product'])],
            'scope_id' => ['required', 'integer', 'min:1'],
            'relationship_manager_id' => ['required', 'integer', 'exists:relationship_managers,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $table = $data['scope_type'] === 'category' ? 'service_categories' : 'products';
        if (! DB::table($table)->where('id', $data['scope_id'])->exists()) {
            return response()->json(['message' => 'The selected category or product was not found.'], 422);
        }

        $rm = RelationshipManager::with('user')->findOrFail($data['relationship_manager_id']);
        if (! $rm->user || $rm->user->status === 'suspended') {
            return response()->json(['message' => 'Choose an active Relationship Manager.'], 422);
        }

        DB::table('rm_assignment_rules')->updateOrInsert(
            ['scope_type' => $data['scope_type'], 'scope_id' => $data['scope_id']],
            [
                'relationship_manager_id' => $rm->id,
                'is_active' => $data['is_active'] ?? true,
                'created_by' => $request->user()->id,
                'updated_at' => now(),
                'created_at' => now(),
            ],
        );

        return response()->json(['message' => 'RM assignment rule saved.']);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'applications.assign');
        if (! Schema::hasTable('rm_assignment_rules')) {
            return response()->json(['message' => 'RM assignment setup is awaiting its database migration.'], 503);
        }

        $updated = DB::table('rm_assignment_rules')
            ->where('id', $id)
            ->update(['is_active' => false, 'updated_at' => now()]);

        if (! $updated) {
            return response()->json(['message' => 'Assignment rule not found.'], 404);
        }

        return response()->json(['message' => 'Assignment rule disabled.']);
    }
}
