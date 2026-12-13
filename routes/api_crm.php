<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\BlogBannerController;
use App\Http\Controllers\Api\BlogCategoryController;
use App\Http\Controllers\Api\BlogController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\NotificationTemplateController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\ReportExportController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\TicketController;
use Illuminate\Support\Facades\Route;

return function () {
    /*
    |--------------------------------------------------------------------------
    | SetuServe CRM API routes
    |--------------------------------------------------------------------------
    |
    | The file returns a closure so it can be required and invoked from the
    | application bootstrap. Routes live under the /api/v1 prefix which keeps
    | them aligned with the shared API contract:
    |
    |   /api/v1/customers, /api/v1/blog, /api/v1/tickets,
    |   /api/v1/notifications, /api/v1/settings, /api/v1/audit-logs,
    |   /api/v1/reports
    |
    | Genuinely additional endpoints live under the /api/v1/crm prefix.
    |
    */

    Route::prefix('api/v1')->middleware(['api', 'auth:sanctum'])->group(function () {
        /*
        | Customers
        */
        Route::get('/customers', [CustomerController::class, 'index']);
        Route::post('/customers', [CustomerController::class, 'store']);
        Route::get('/customers/{id}', [CustomerController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/customers/{id}', [CustomerController::class, 'update'])->where('id', '[0-9]+');
        Route::get('/customers/{id}/applications', [CustomerController::class, 'applications'])->where('id', '[0-9]+');

        /*
        | Blog
        */
        Route::get('/blog/categories', [BlogCategoryController::class, 'index']);
        Route::post('/blog/categories', [BlogCategoryController::class, 'store']);
        Route::patch('/blog/categories/{id}', [BlogCategoryController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/blog/categories/{id}', [BlogCategoryController::class, 'destroy'])->where('id', '[0-9]+');

        Route::get('/blog', [BlogController::class, 'index']);
        Route::post('/blog', [BlogController::class, 'store']);
        Route::get('/blog/banners', [BlogBannerController::class, 'index']);
        Route::post('/blog/banners', [BlogBannerController::class, 'store']);
        Route::patch('/blog/banners/{id}', [BlogBannerController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/blog/banners/{id}', [BlogBannerController::class, 'destroy'])->where('id', '[0-9]+');
        Route::get('/blog/{id}', [BlogController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/blog/{id}', [BlogController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/blog/{id}', [BlogController::class, 'destroy'])->where('id', '[0-9]+');
        Route::post('/blog/{id}/publish', [BlogController::class, 'publish'])->where('id', '[0-9]+');
        Route::post('/blog/{id}/unpublish', [BlogController::class, 'unpublish'])->where('id', '[0-9]+');
        Route::post('/blog/{id}/schedule', [BlogController::class, 'schedule'])->where('id', '[0-9]+');

        /*
        | Support tickets
        */
        Route::get('/tickets', [TicketController::class, 'index']);
        Route::post('/tickets', [TicketController::class, 'store']);
        Route::get('/tickets/{id}', [TicketController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/tickets/{id}', [TicketController::class, 'update'])->where('id', '[0-9]+');
        Route::post('/tickets/{id}/messages', [TicketController::class, 'storeMessage'])->where('id', '[0-9]+');
        Route::post('/tickets/{id}/assign', [TicketController::class, 'assign'])->where('id', '[0-9]+');
        Route::post('/tickets/{id}/close', [TicketController::class, 'close'])->where('id', '[0-9]+');

        /*
        | Notifications
        */
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::post('/notifications/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/send', [NotificationController::class, 'send']);

        Route::get('/notification-templates', [NotificationTemplateController::class, 'index']);
        Route::post('/notification-templates', [NotificationTemplateController::class, 'store']);
        Route::get('/notification-templates/{id}', [NotificationTemplateController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/notification-templates/{id}', [NotificationTemplateController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/notification-templates/{id}', [NotificationTemplateController::class, 'destroy'])->where('id', '[0-9]+');

        /*
        | Settings
        */
        Route::get('/settings', [SettingController::class, 'index']);
        Route::get('/settings/{group}', [SettingController::class, 'show'])->where('group', '[A-Za-z_-]+');
        Route::put('/settings/{group}', [SettingController::class, 'update'])->where('group', '[A-Za-z_-]+');

        /*
        | Audit logs
        */
        Route::get('/audit-logs', [AuditLogController::class, 'index']);

        /*
        | Reports
        */
        Route::get('/reports', [ReportController::class, 'index']);
        Route::get('/reports/{type}/export', [ReportExportController::class, '__invoke'])->where('type', '[a-z-]+');
        Route::get('/reports/{type}', [ReportController::class, 'show'])->where('type', '[a-z-]+');
    });

    /*
    |--------------------------------------------------------------------------
    | Additional (non-contract) CRM routes
    |--------------------------------------------------------------------------
    */
    Route::prefix('api/v1/crm')->middleware(['api', 'auth:sanctum'])->group(function () {
        Route::get('/reports', [ReportController::class, 'index']);
        Route::get('/blog/categories/{id}', [BlogCategoryController::class, 'show'])->where('id', '[0-9]+');
    });
};
