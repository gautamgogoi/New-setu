<?php

namespace App\Http\Middleware;

use App\Services\Setup\Paths;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\Response;

/**
 * Prepares the request for the installer.
 *
 * The installer has to work before the application is configured, so it must
 * not depend on the database, on the cache or on the queue. It also needs a
 * stable application key so that the session cookie survives between the
 * steps. When no key exists yet a temporary one is generated and persisted
 * outside the document root; it is promoted to the real APP_KEY in step 5.
 */
class PrepareSetupRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        config([
            'app.debug' => false,
            'session.driver' => 'file',
            'cache.default' => 'file',
            'queue.default' => 'sync',
            'mail.default' => 'log',
        ]);

        // While the installer runs, generated links must point back at the
        // host and scheme the operator is actually using. The configured
        // APP_URL takes over once the installation is finished.
        URL::forceRootUrl($request->getSchemeAndHttpHost());
        URL::forceScheme($request->getScheme());

        $key = (string) config('app.key');

        if ($key === '') {
            $key = $this->resolveTemporaryKey();

            config(['app.key' => $key]);
        }

        return $next($request);
    }

    /**
     * Returns the persisted temporary key, creating it when necessary.
     */
    private function resolveTemporaryKey(): string
    {
        $file = Paths::tempKeyFile();

        if (is_file($file)) {
            $stored = trim((string) @file_get_contents($file));

            if ($stored !== '') {
                return $stored;
            }
        }

        $key = 'base64:'.base64_encode(random_bytes(32));

        @file_put_contents($file, $key);
        @chmod($file, 0600);

        return $key;
    }
}
