<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Http\Request;

trait ChecksPermissions
{
    /**
     * Abort with 403 unless the authenticated user holds the given permission.
     */
    protected function authorize(Request $request, string $permission): void
    {
        abort_unless($request->user() && $request->user()->hasPermission($permission), 403, 'Forbidden: missing permission '.$permission);
    }

    /**
     * Abort with 403 unless the authenticated user is a super admin.
     */
    protected function authorizeSuperAdmin(Request $request): void
    {
        abort_unless($request->user() && $request->user()->hasRole('super_admin'), 403, 'Forbidden: super admin only');
    }
}
