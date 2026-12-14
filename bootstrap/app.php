<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Console\Scheduling\Schedule;
use App\Services\PaymentReconciliationService;
use App\Services\UpiPaymentService;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function () {
            // The Next.js frontend and the rest of the API use the
            // versioned /api/v1 contract. Register core auth, public and
            // account endpoints on the same prefix so the frontend proxy
            // does not receive 404 responses for login and public services.
            // api_core.php already defines its own v1 route group.
            // Keep only the framework's /api prefix here to avoid
            // accidentally registering auth and public endpoints at
            // /api/v1/v1.
            Route::middleware('api')
                ->prefix('api')
                ->group(function () {
                    $coreRoutes = require base_path('routes/api_core.php');

                    $coreRoutes();
                });

            Route::middleware('api')
                ->prefix('api/v1')
                ->group(function () {
                    $routes = require base_path('routes/api_network.php');

                    $routes();
                });

            Route::middleware('api')
                ->prefix('api/v1')
                ->group(function () {
                    $routes = require base_path('routes/api_payments.php');

                    $routes();
                });

            Route::middleware('api')
                ->prefix('api/v1')
                ->group(function () {
                    $routes = require base_path('routes/api_onboarding.php');

                    $routes();
                });

            Route::middleware('api')
                ->prefix('api/v1')
                ->group(function () {
                    $routes = require base_path('routes/api_marketplace.php');

                    $routes();
                });

            // The public SEO endpoints, the machine readable SEO files and
            // the SEO Management panel.
            Route::middleware('api')
                ->prefix('api/v1')
                ->group(function () {
                    $routes = require base_path('routes/api_seo.php');

                    $routes();
                });

            // Register authenticated Hostinger mailbox and administrator mapping endpoints.
            $mailboxRoutes = require base_path('routes/api_mailbox.php');

            $mailboxRoutes();

            $crmRoutes = require base_path('routes/api_crm.php');

            $crmRoutes();

            // One-time production installer. The route file applies the
            // "web" group plus the installer preparation middleware, and the
            // controller refuses to serve anything once the install lock file
            // exists.
            Route::prefix('setup')
                ->group(function () {
                    require base_path('routes/setup.php');
                });
        },
    )
    ->withSchedule(function (Schedule $schedule): void {
        // Expire collection orders whose payment window has closed.
        $schedule->call(function (): void {
            app(UpiPaymentService::class)->expireStaleOrders();
        })->name('upi-expire-stale-orders')->everyMinute()->withoutOverlapping();

        // Retry reconciliation for pending orders and unmatched statement rows.
        $schedule->call(function (): void {
            app(PaymentReconciliationService::class)->reconcile();
        })->name('upi-reconcile-pending-payments')->everyFiveMinutes()->withoutOverlapping();
    })
    ->withMiddleware(function (Middleware $middleware): void {
        // API clients must receive a 401, never an HTML redirect.
        $middleware->redirectGuestsTo(fn () => null);

        // Behind Nginx/Apache on a shared or managed host the client IP and
        // original scheme arrive in proxy headers.
        $middleware->trustProxies(
            at: env('TRUSTED_PROXIES', '*'),
            headers: Request::HEADER_X_FORWARDED_FOR
                | Request::HEADER_X_FORWARDED_HOST
                | Request::HEADER_X_FORWARDED_PORT
                | Request::HEADER_X_FORWARDED_PROTO
                | Request::HEADER_X_FORWARDED_AWS_ELB,
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // The API surface is JSON only.
        $exceptions->shouldRenderJsonWhen(fn ($request) => $request->is('api/*') || $request->expectsJson());

        // Unauthenticated API calls must return 401, never a redirect to a
        // non-existent web login route.
        $exceptions->render(function (AuthenticationException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['message' => 'Unauthenticated. Please sign in to continue.'], 401);
            }

            return null;
        });
    })->create();
