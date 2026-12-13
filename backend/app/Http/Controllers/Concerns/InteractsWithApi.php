<?php

namespace App\Http\Controllers\Concerns;

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

trait InteractsWithApi
{
    protected function ok(mixed $data = null, int $status = 200, array $extra = []): JsonResponse
    {
        return response()->json(array_merge(['data' => $data], $extra), $status);
    }

    protected function fail(string $message, int $status = 422, array $errors = []): JsonResponse
    {
        $payload = ['message' => $message];

        if ($errors !== []) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $status);
    }

    protected function paginated(LengthAwarePaginator $paginator): JsonResponse
    {
        return response()->json([
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    /**
     * Authorise the current user, allowing extra permission names or role
     * slugs to bypass the primary permission check.
     *
     * @param  array<int, string>  $allowPermissions
     * @param  array<int, string>  $allowRoles
     */
    protected function authorizePermission(
        Request $request,
        string $permission,
        array $allowRoles = [],
        array $allowPermissions = []
    ): void {
        $user = $request->user();

        abort_if(! $user, 401);

        if ($user->hasPermission($permission)) {
            return;
        }

        foreach ($allowPermissions as $allowed) {
            if ($user->hasPermission($allowed)) {
                return;
            }
        }

        foreach ($allowRoles as $role) {
            if ($user->hasRole($role)) {
                return;
            }
        }

        abort(403, 'You are not allowed to perform this action.');
    }

    /**
     * Abort with 403 unless the authenticated user holds one of the given
     * back-office roles.
     *
     * This is the guard used by the endpoints that configure the network
     * itself: registering a Master Distributor or a distributor, or editing
     * any of them, is a Super Admin decision and never a network one.
     *
     * @param  array<int, string>  $roles
     */
    protected function authorizeRoles(Request $request, array $roles, string $message = 'Only authorised staff can perform this action.'): void
    {
        $user = $request->user();

        abort_if(! $user, 401);

        if (! $user->hasRole(...$roles)) {
            abort(403, $message);
        }
    }

    protected function audit(
        Request $request,
        string $action,
        ?string $subjectType = null,
        ?int $subjectId = null,
        ?string $description = null,
        array $oldValues = [],
        array $newValues = []
    ): void {
        $user = $request->user();

        AuditLog::create([
            'user_id' => $user?->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'description' => $description ? Str::limit($description, 250) : null,
            'old_values' => $oldValues === [] ? null : $oldValues,
            'new_values' => $newValues === [] ? null : $newValues,
            'ip_address' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 250),
        ]);
    }

    protected function perPage(Request $request, int $default = 20, int $max = 200): int
    {
        $perPage = (int) $request->input('per_page', $default);

        return max(1, min($perPage, $max));
    }

    /**
     * Attach the related user (with role) to a model without relying on
     * Eloquent relations defined on the shared model classes.
     */
    protected function withUser(Model $model): Model
    {
        if (! $model->getAttribute('user_id')) {
            return $model;
        }

        $user = User::find($model->getAttribute('user_id'));

        if (! $user) {
            return $model;
        }

        $user->setRelation('role', Role::find($user->role_id));

        $model->setRelation('user', $user);

        return $model;
    }

    /**
     * Normalise a monetary value to a decimal string (never a float).
     */
    protected function money(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '0.00';
        }

        return number_format((float) $value, 2, '.', '');
    }
}
