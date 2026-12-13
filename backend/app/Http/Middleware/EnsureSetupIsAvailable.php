<?php

namespace App\Http\Middleware;

use App\Services\Setup\InstallerLock;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Permanently disables the installer once the installation is complete.
 */
class EnsureSetupIsAvailable
{
    public function handle(Request $request, Closure $next): Response
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        return $next($request);
    }
}
