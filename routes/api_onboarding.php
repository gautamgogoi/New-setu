<?php

use App\Http\Controllers\Api\FieldAgentPanelController;
use App\Http\Controllers\Api\OnboardingAdminController;
use App\Http\Controllers\Api\OnboardingWebhookController;
use App\Http\Controllers\Api\PartnerOnboardingController;
use Illuminate\Support\Facades\Route;

return function () {
    /*
    |--------------------------------------------------------------------------
    | Field Agent / Partner Onboarding API
    |--------------------------------------------------------------------------
    |
    |   /api/v1/field-agent/*        the field agent's own panel
    |   /api/v1/partner/onboarding/* the partner facing registration status
    |   /api/v1/admin/onboarding/*   the Super Admin / finance control panel
    |
    | Every field agent endpoint is scoped to the signed in field agent on
    | the backend, not just hidden in the menu.
    |
    */

    /*
    |--------------------------------------------------------------------------
    | Public gateway webhook (signature verified server side)
    |--------------------------------------------------------------------------
    */
    Route::post('/webhooks/onboarding-payment', [OnboardingWebhookController::class, 'handle'])
        ->middleware('throttle:60,1');

    Route::middleware('auth:sanctum')->group(function () {
        /*
        |----------------------------------------------------------------------
        | Field agent panel
        |----------------------------------------------------------------------
        */
        Route::prefix('field-agent')->group(function () {
            Route::get('/dashboard', [FieldAgentPanelController::class, 'dashboard']);
            Route::get('/profile', [FieldAgentPanelController::class, 'profile']);
            Route::patch('/profile', [FieldAgentPanelController::class, 'updateProfile']);
            Route::post('/profile/password', [FieldAgentPanelController::class, 'changePassword']);
            Route::get('/notifications', [FieldAgentPanelController::class, 'notifications']);

            // Reference data used by the onboarding wizard.
            Route::get('/centre-categories', [FieldAgentPanelController::class, 'categories']);
            Route::get('/services', [FieldAgentPanelController::class, 'services']);

            // Centre registrations.
            Route::get('/registrations', [FieldAgentPanelController::class, 'registrations']);
            Route::post('/registrations', [FieldAgentPanelController::class, 'storeRegistration']);
            Route::get('/registrations/{id}', [FieldAgentPanelController::class, 'showRegistration'])->where('id', '[0-9]+');
            Route::patch('/registrations/{id}', [FieldAgentPanelController::class, 'updateRegistration'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/documents', [FieldAgentPanelController::class, 'uploadDocuments'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/submit', [FieldAgentPanelController::class, 'submitRegistration'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/payment/verify', [FieldAgentPanelController::class, 'verifyPayment'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/payment/failed', [FieldAgentPanelController::class, 'paymentFailed'])->where('id', '[0-9]+');

            // Daily visit reports.
            Route::get('/visits', [FieldAgentPanelController::class, 'visits']);
            Route::post('/visits', [FieldAgentPanelController::class, 'storeVisit']);

            // Check-in / check-out.
            Route::get('/checkins', [FieldAgentPanelController::class, 'checkins']);
            Route::post('/checkins', [FieldAgentPanelController::class, 'checkIn']);
            Route::post('/checkins/checkout', [FieldAgentPanelController::class, 'checkOut']);

            // Follow-up reminders.
            Route::get('/followups', [FieldAgentPanelController::class, 'followups']);
            Route::post('/followups', [FieldAgentPanelController::class, 'storeFollowup']);
            Route::post('/followups/{id}/complete', [FieldAgentPanelController::class, 'completeFollowup'])->where('id', '[0-9]+');

            // Leads.
            Route::get('/leads', [FieldAgentPanelController::class, 'leads']);
            Route::post('/leads', [FieldAgentPanelController::class, 'storeLead']);

            // Incentives and payouts.
            Route::get('/incentives', [FieldAgentPanelController::class, 'incentives']);
            Route::get('/payouts', [FieldAgentPanelController::class, 'payouts']);

            // Performance.
            Route::get('/performance', [FieldAgentPanelController::class, 'performance']);

            // Support (scoped to the signed in agent).
            Route::get('/support-tickets', [FieldAgentPanelController::class, 'supportTickets']);
            Route::post('/support-tickets', [FieldAgentPanelController::class, 'storeSupportTicket']);
            Route::get('/support-tickets/{id}', [FieldAgentPanelController::class, 'showSupportTicket'])->where('id', '[0-9]+');
            Route::post('/support-tickets/{id}/reply', [FieldAgentPanelController::class, 'replySupportTicket'])->where('id', '[0-9]+');
        });

        /*
        |----------------------------------------------------------------------
        | Partner facing registration status and wallet
        |----------------------------------------------------------------------
        */
        Route::prefix('partner/onboarding')->group(function () {
            Route::get('/registrations', [PartnerOnboardingController::class, 'registrations']);
            Route::get('/registrations/{id}', [PartnerOnboardingController::class, 'show'])->where('id', '[0-9]+');
            Route::get('/wallet', [PartnerOnboardingController::class, 'wallet']);
            Route::get('/wallet/transactions', [PartnerOnboardingController::class, 'transactions']);
            Route::post('/registrations/{id}/refund-request', [PartnerOnboardingController::class, 'requestRefund'])->where('id', '[0-9]+');
        });

        /*
        |----------------------------------------------------------------------
        | Super Admin / finance control panel
        |----------------------------------------------------------------------
        */
        Route::prefix('admin/onboarding')->group(function () {
            // Centre applications.
            Route::get('/registrations', [OnboardingAdminController::class, 'registrations']);
            Route::get('/registrations/{id}', [OnboardingAdminController::class, 'showRegistration'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/approve', [OnboardingAdminController::class, 'approve'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/reject', [OnboardingAdminController::class, 'reject'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/request-documents', [OnboardingAdminController::class, 'requestDocuments'])->where('id', '[0-9]+');
            Route::post('/registrations/{id}/assign', [OnboardingAdminController::class, 'assign'])->where('id', '[0-9]+');
            Route::patch('/registrations/{id}/notes', [OnboardingAdminController::class, 'updateNotes'])->where('id', '[0-9]+');
            Route::get('/registrations/{id}/documents/{documentId}', [OnboardingAdminController::class, 'downloadDocument'])
                ->where(['id' => '[0-9]+', 'documentId' => '[0-9]+']);

            // Centre categories.
            Route::get('/centre-categories', [OnboardingAdminController::class, 'categories']);
            Route::post('/centre-categories', [OnboardingAdminController::class, 'storeCategory']);
            Route::patch('/centre-categories/{id}', [OnboardingAdminController::class, 'updateCategory'])->where('id', '[0-9]+');
            Route::delete('/centre-categories/{id}', [OnboardingAdminController::class, 'destroyCategory'])->where('id', '[0-9]+');

            // Payments.
            Route::get('/payments/metrics', [OnboardingAdminController::class, 'paymentMetrics']);
            Route::get('/payments', [OnboardingAdminController::class, 'payments']);
            Route::get('/payments/transactions', [OnboardingAdminController::class, 'paymentTransactions']);

            // Wallet credit monitoring.
            Route::get('/wallet-credits', [OnboardingAdminController::class, 'walletCredits']);
            Route::post('/wallet-credits/{id}/retry', [OnboardingAdminController::class, 'retryWalletCredit'])->where('id', '[0-9]+');

            // Refunds.
            Route::get('/refunds', [OnboardingAdminController::class, 'refunds']);
            Route::post('/refunds/{id}', [OnboardingAdminController::class, 'processRefund'])->where('id', '[0-9]+');

            // Field agents.
            Route::get('/agents', [OnboardingAdminController::class, 'agents']);
            Route::post('/agents', [OnboardingAdminController::class, 'storeAgent']);
            Route::patch('/agents/{id}', [OnboardingAdminController::class, 'updateAgent'])->where('id', '[0-9]+');
            Route::post('/agents/{id}/status', [OnboardingAdminController::class, 'updateAgentStatus'])->where('id', '[0-9]+');
            Route::get('/agents/{id}/performance', [OnboardingAdminController::class, 'agentPerformance'])->where('id', '[0-9]+');

            // Incentives.
            Route::get('/incentive-configs', [OnboardingAdminController::class, 'incentiveConfigs']);
            Route::post('/incentive-configs', [OnboardingAdminController::class, 'storeIncentiveConfig']);
            Route::patch('/incentive-configs/{id}', [OnboardingAdminController::class, 'updateIncentiveConfig'])->where('id', '[0-9]+');
            Route::get('/incentives', [OnboardingAdminController::class, 'incentives']);
            Route::post('/incentives/{id}/approve', [OnboardingAdminController::class, 'approveIncentive'])->where('id', '[0-9]+');
            Route::post('/incentives/{id}/reject', [OnboardingAdminController::class, 'rejectIncentive'])->where('id', '[0-9]+');

            // Payouts.
            Route::get('/payouts', [OnboardingAdminController::class, 'payouts']);
            Route::post('/payouts', [OnboardingAdminController::class, 'storePayout']);
        });
    });
};
