<?php

use App\Http\Controllers\Api\ApplicationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CommissionController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\GrievanceController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PublicController;
use App\Http\Controllers\Api\PublicRegistrationController;
use App\Http\Controllers\Api\TrackingController;
use App\Http\Controllers\Api\WalletController;
use Illuminate\Support\Facades\Route;

return function () {
    Route::prefix('v1')->group(function () {
    /*
    |--------------------------------------------------------------------------
    | Public endpoints
    |--------------------------------------------------------------------------
    */
    Route::get('/public/settings', [PublicController::class, 'settings']);
    Route::get('/public/services', [PublicController::class, 'services']);
    Route::get('/public/services/{slug}', [PublicController::class, 'service']);
    Route::get('/public/blog', [PublicController::class, 'blog']);
    Route::get('/public/blog/banners', [PublicController::class, 'blogBanners']);
    Route::get('/public/blog/categories', [PublicController::class, 'blogCategories']);
    Route::get('/public/blog/{slug}', [PublicController::class, 'blogPost']);
    Route::get('/public/testimonials', [PublicController::class, 'testimonials']);
    Route::get('/public/faqs', [PublicController::class, 'faqs']);
    Route::get('/public/stats', [PublicController::class, 'stats']);
    Route::get('/public/stats/summary', [PublicController::class, 'summary']);
    Route::post('/public/track', [TrackingController::class, 'track']);

    /*
    |--------------------------------------------------------------------------
    | Public registrations
    |--------------------------------------------------------------------------
    |
    | The website collects a centre registration and a field agent
    | application before any account exists. Both are stored as pending
    | records and are reviewed by the partner team.
    |
    */
    Route::post('/public/partner/register', [PublicRegistrationController::class, 'registerPartner'])->middleware('throttle:10,1');
    Route::post('/public/field-agent/register', [PublicRegistrationController::class, 'registerFieldAgent'])->middleware('throttle:10,1');

    /*
    |--------------------------------------------------------------------------
    | Grievance redressal centre
    |--------------------------------------------------------------------------
    |
    | A complaint is filed without an account and receives a unique ticket
    | number, which the complainant then uses to track it.
    |
    */
    Route::get('/public/grievances/categories', [GrievanceController::class, 'index']);
    Route::post('/public/grievances', [GrievanceController::class, 'store'])->middleware('throttle:10,1');
    Route::post('/public/grievances/{ticketNumber}', [GrievanceController::class, 'show'])->middleware('throttle:20,1');

    /*
    |--------------------------------------------------------------------------
    | Authentication
    |--------------------------------------------------------------------------
    */
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

    /*
    |--------------------------------------------------------------------------
    | Password reset
    |--------------------------------------------------------------------------
    |
    | Role neutral: every account (retail partner, field agent, admin, RM,
    | distributor, customer) signs in with the same credentials, so the reset
    | flow is available to all of them.
    |
    */
    Route::post('/auth/forgot-password', [PasswordResetController::class, 'requestLink'])->middleware('throttle:5,1');
    Route::post('/auth/reset-password/verify', [PasswordResetController::class, 'verifyLink'])->middleware('throttle:20,1');
    Route::post('/auth/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:10,1');

    /*
    |--------------------------------------------------------------------------
    | Authenticated endpoints
    |--------------------------------------------------------------------------
    */
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::get('/dashboard/charts', [DashboardController::class, 'charts']);

        Route::get('/rm-workload', [\App\Http\Controllers\Api\RmWorkloadController::class, 'index']);
        Route::post('/rm-workload/{rmId}/availability', [\App\Http\Controllers\Api\RmWorkloadController::class, 'availability'])->where('rmId', '[0-9]+');
        Route::post('/rm-workload/balance', [\App\Http\Controllers\Api\RmWorkloadController::class, 'balance']);
        Route::post('/applications/{applicationId}/transfer', [\App\Http\Controllers\Api\RmWorkloadController::class, 'transferOwnCase'])->where('applicationId', '[0-9]+');

        Route::get('/documents-vault', [\App\Http\Controllers\Api\DocumentsVaultController::class, 'index']);
        Route::get('/documents-vault/{applicationId}', [\App\Http\Controllers\Api\DocumentsVaultController::class, 'show'])->where('applicationId', '[0-9]+');
        Route::post('/documents-vault/{applicationId}/generate-form', [\App\Http\Controllers\Api\DocumentsVaultController::class, 'generateForm'])->where('applicationId', '[0-9]+');
        Route::post('/documents-vault/{applicationId}/requests', [\App\Http\Controllers\Api\DocumentsVaultController::class, 'requestDocument'])->where('applicationId', '[0-9]+');
        Route::post('/documents-vault/{applicationId}/documents', [\App\Http\Controllers\Api\DocumentsVaultController::class, 'upload'])->where('applicationId', '[0-9]+');
        Route::get('/documents-vault/{applicationId}/documents/{itemId}/download', [\App\Http\Controllers\Api\DocumentsVaultController::class, 'download'])->where(['applicationId' => '[0-9]+', 'itemId' => '[0-9]+']);

        Route::get('/applications', [ApplicationController::class, 'index']);
        Route::post('/applications', [ApplicationController::class, 'store']);
        Route::get('/applications/queue', [ApplicationController::class, 'queue']);
        Route::get('/applications/{id}', [ApplicationController::class, 'show'])->where('id', '[0-9]+');
        Route::post('/applications/{id}/status', [ApplicationController::class, 'updateStatus'])->where('id', '[0-9]+');
        Route::post('/applications/{id}/remarks', [ApplicationController::class, 'addRemark'])->where('id', '[0-9]+');
        Route::post('/applications/{id}/assign', [ApplicationController::class, 'assign'])->where('id', '[0-9]+');
        Route::get('/applications/{id}/documents/{documentId}', [ApplicationController::class, 'downloadDocument'])
            ->name('api.applications.document.download')
            ->where(['id' => '[0-9]+', 'documentId' => '[0-9]+']);
        Route::post('/applications/{id}/documents/{documentId}/verify', [ApplicationController::class, 'verifyDocument'])
            ->where(['id' => '[0-9]+', 'documentId' => '[0-9]+']);
        Route::post('/applications/{id}/communications', [ApplicationController::class, 'sendCommunication'])->where('id', '[0-9]+');
        Route::get('/applications/{id}/communications', [ApplicationController::class, 'communications'])->where('id', '[0-9]+');
        Route::post('/applications/{id}/disbursement', [ApplicationController::class, 'recordDisbursement'])->where('id', '[0-9]+');
        Route::post('/applications/{id}/disbursement/{disbursementId}/verify', [ApplicationController::class, 'verifyDisbursement'])
            ->where(['id' => '[0-9]+', 'disbursementId' => '[0-9]+']);

        Route::get('/wallet', [WalletController::class, 'index']);
        Route::get('/wallet/transactions', [WalletController::class, 'transactions']);
        Route::get('/wallet/statement', [WalletController::class, 'statement']);
        Route::get('/wallet/payouts', [WalletController::class, 'payouts']);
        Route::post('/wallet/payouts', [WalletController::class, 'requestPayout']);
        Route::post('/wallet/recharge', [WalletController::class, 'recharge']);
        Route::post('/wallet/recharge/verify', [WalletController::class, 'verifyRecharge']);

        Route::get('/commission', [CommissionController::class, 'index']);
        Route::get('/commission/summary', [CommissionController::class, 'summary']);
        Route::get('/commission/configurations', [CommissionController::class, 'configurations']);
        Route::post('/commission/configurations', [CommissionController::class, 'storeConfiguration']);
        Route::patch('/commission/configurations/{id}', [CommissionController::class, 'updateConfiguration'])->where('id', '[0-9]+');
        Route::get('/commission/payouts', [CommissionController::class, 'payouts']);
        Route::get('/commission/wallet-statement', [CommissionController::class, 'walletStatement']);
        Route::post('/commission/{id}/approve', [CommissionController::class, 'approve'])->where('id', '[0-9]+');
        Route::post('/commission/{id}/reject', [CommissionController::class, 'reject'])->where('id', '[0-9]+');
        Route::post('/commission/{id}/reverse', [CommissionController::class, 'reverse'])->where('id', '[0-9]+');
        Route::post('/commission/payouts/{id}/approve', [CommissionController::class, 'approvePayout'])->where('id', '[0-9]+');
        Route::post('/commission/payouts/{id}/reject', [CommissionController::class, 'rejectPayout'])->where('id', '[0-9]+');
    });
    });
};
