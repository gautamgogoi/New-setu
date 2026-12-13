<?php

namespace App\Providers;

use App\Services\Setup\Paths;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // The installer has to boot before the environment file is complete.
        // A temporary key keeps sessions and encrypted cookies working during
        // the installation and is replaced by the real APP_KEY in step 5.
        if (! is_string(config('app.key')) || config('app.key') === '') {
            $file = Paths::tempKeyFile();

            $key = is_file($file) ? trim((string) @file_get_contents($file)) : '';

            if ($key === '') {
                $key = 'base64:'.base64_encode(random_bytes(32));

                @file_put_contents($file, $key);
                @chmod($file, 0600);
            }

            config(['app.key' => $key]);
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Production always serves over TLS. The reverse proxy terminates
        // HTTPS and forwards the original scheme in X-Forwarded-Proto.
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }
    }
}
