<?php

use App\Http\Controllers\Api\UpiCheckoutController;
use App\Http\Controllers\Api\UpiPaymentController;
use Illuminate\Support\Facades\Route;

return function () {
    /*
    |--------------------------------------------------------------------------
    | SetuServe UPI QR collection API
    |--------------------------------------------------------------------------
    |
    | Public routes power the customer checkout page and the authorized
    | transaction notification feed. Everything else is restricted to
    | authenticated back-office users and is guarded by the `upi.*`
    | permissions registered in the PermissionRegistry.
    |
    */

    /*
    |--------------------------------------------------------------------------
    | Public checkout
    |--------------------------------------------------------------------------
    */
    Route::prefix('upi')->group(function () {
        Route::get('/checkout/{token}', [UpiCheckoutController::class, 'show']);
        Route::post('/checkout/{token}/utr', [UpiCheckoutController::class, 'submitUtr']);

        // Authorized transaction notification feed (bank/aggregator push).
        Route::post('/feed/notifications', [UpiCheckoutController::class, 'notificationFeed'])
            ->middleware('throttle:30,1');
    });

    /*
    |--------------------------------------------------------------------------
    | Authenticated collection endpoints
    |--------------------------------------------------------------------------
    */
    Route::middleware('auth:sanctum')->group(function () {
        // Creating a collection order (wallet recharge, service charge, ...).
        Route::post('/upi/orders', [UpiCheckoutController::class, 'store']);

        // Merchant configuration (Super Admin / finance).
        Route::get('/upi/settings', [UpiPaymentController::class, 'settings']);
        Route::put('/upi/settings', [UpiPaymentController::class, 'updateSettings']);
        Route::get('/upi/merchant-qr', [UpiPaymentController::class, 'merchantQr']);

        // Payment manager dashboard.
        Route::get('/upi/dashboard', [UpiPaymentController::class, 'dashboard']);

        // Orders.
        Route::get('/upi/orders', [UpiPaymentController::class, 'orders']);
        Route::get('/upi/orders/{id}', [UpiPaymentController::class, 'order'])->where('id', '[0-9]+');
        Route::post('/upi/orders/{id}/refund', [UpiPaymentController::class, 'refund'])->where('id', '[0-9]+');

        // Bank statement imports and reconciliation.
        Route::get('/upi/imports', [UpiPaymentController::class, 'imports']);
        Route::post('/upi/imports', [UpiPaymentController::class, 'importStatement']);
        Route::get('/upi/transactions', [UpiPaymentController::class, 'transactions']);
        Route::post('/upi/reconcile', [UpiPaymentController::class, 'reconcile']);
        Route::get('/upi/logs', [UpiPaymentController::class, 'logs']);
    });
};
