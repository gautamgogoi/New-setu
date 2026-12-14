<?php

use App\Http\Controllers\Api\AdminMasterDistributorOnboardingController;
use App\Http\Controllers\Api\DistributorController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\FieldAgentController;
use App\Http\Controllers\Api\FormAiController;
use App\Http\Controllers\Api\FormController;
use App\Http\Controllers\Api\MasterDistributorAnnouncementController;
use App\Http\Controllers\Api\MasterDistributorController;
use App\Http\Controllers\Api\MasterDistributorLoginHistoryController;
use App\Http\Controllers\Api\MasterDistributorOnboardingController;
use App\Http\Controllers\Api\MasterDistributorPanelController;
use App\Http\Controllers\Api\MasterDistributorPricingController;
use App\Http\Controllers\Api\MasterDistributorSupportController;
use App\Http\Controllers\Api\PartnerController;
use App\Http\Controllers\Api\RelationshipManagerController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\ServicePayoutLimitController;
use Illuminate\Support\Facades\Route;

return function () {
    Route::middleware('auth:sanctum')->group(function () {
        /*
         * Partners
         */
        Route::prefix('partners')->group(function () {
            Route::get('/', [PartnerController::class, 'index']);
            Route::post('/', [PartnerController::class, 'store']);
            Route::get('/{id}', [PartnerController::class, 'show']);
            Route::patch('/{id}', [PartnerController::class, 'update']);
            Route::post('/{id}/approve', [PartnerController::class, 'approve']);
            Route::post('/{id}/reject', [PartnerController::class, 'reject']);
            Route::post('/{id}/suspend', [PartnerController::class, 'suspend']);
            Route::post('/{id}/reactivate', [PartnerController::class, 'reactivate']);
            Route::post('/{id}/assign', [PartnerController::class, 'assign']);
            Route::get('/{id}/wallet', [PartnerController::class, 'wallet']);
            Route::get('/{id}/commission', [PartnerController::class, 'commission']);
            Route::get('/{id}/applications', [PartnerController::class, 'applications']);
            Route::get('/{id}/documents/{documentId}', [PartnerController::class, 'downloadDocument']);
        });

        /*
         * Employees & relationship managers
         */
        Route::prefix('employees')->group(function () {
            Route::get('/', [EmployeeController::class, 'index']);
            Route::post('/', [EmployeeController::class, 'store']);
            Route::patch('/{id}', [EmployeeController::class, 'update']);
            Route::delete('/{id}', [EmployeeController::class, 'destroy']);
        });

        // RM workload overview used by the admin workload dashboard.
        Route::get('/rm-workload', [RelationshipManagerController::class, 'workload']);

        Route::prefix('rms')->group(function () {
            Route::get('/', [RelationshipManagerController::class, 'index']);
            Route::post('/', [RelationshipManagerController::class, 'store']);
            Route::patch('/{id}', [RelationshipManagerController::class, 'update']);
            Route::delete('/{id}', [RelationshipManagerController::class, 'destroy']);
        });

        /*
         * Services catalogue.
         *
         * Static sub-paths are registered BEFORE /services/{id} so that they
         * are not swallowed by the wildcard route.
         */
        Route::prefix('services')->group(function () {
            Route::get('/categories', [ServiceController::class, 'categories']);
            Route::post('/categories', [ServiceController::class, 'storeCategory']);
            Route::patch('/categories/{id}', [ServiceController::class, 'updateCategory']);
            Route::delete('/categories/{id}', [ServiceController::class, 'destroyCategory']);

            Route::post('/products', [ServiceController::class, 'storeProduct']);
            Route::patch('/products/{id}', [ServiceController::class, 'updateProduct']);
            Route::delete('/products/{id}', [ServiceController::class, 'destroyProduct']);
            Route::post('/products/{id}/publish', [ServiceController::class, 'publishProduct'])->where('id', '[0-9]+');
            Route::post('/products/{id}/unpublish', [ServiceController::class, 'unpublishProduct'])->where('id', '[0-9]+');

            Route::post('/pricing', [ServiceController::class, 'storePricing']);
            Route::patch('/pricing/{id}', [ServiceController::class, 'updatePricing']);

            Route::post('/document-rules', [ServiceController::class, 'storeDocumentRule']);
            Route::patch('/document-rules/{id}', [ServiceController::class, 'updateDocumentRule']);
            Route::delete('/document-rules/{id}', [ServiceController::class, 'destroyDocumentRule']);

            Route::get('/', [ServiceController::class, 'index']);
            Route::post('/', [ServiceController::class, 'store']);
            Route::get('/{id}', [ServiceController::class, 'show']);
            Route::patch('/{id}', [ServiceController::class, 'update']);
            Route::delete('/{id}', [ServiceController::class, 'destroy']);
            Route::get('/{id}/products', [ServiceController::class, 'products']);
            Route::get('/{id}/pricing', [ServiceController::class, 'pricing']);
            Route::get('/{id}/document-rules', [ServiceController::class, 'documentRules']);
            Route::patch('/{id}/visibility', [ServiceController::class, 'updateVisibility']);
            Route::post('/{id}/publish', [ServiceController::class, 'publish'])->where('id', '[0-9]+');
            Route::post('/{id}/unpublish', [ServiceController::class, 'unpublish'])->where('id', '[0-9]+');
        });

        /*
         * Form builder.
         *
         * /forms/ai-generate is registered BEFORE /forms/{id}.
         */
        Route::prefix('forms')->group(function () {
            Route::post('/ai-generate', [FormAiController::class, 'generate']);

            Route::get('/', [FormController::class, 'index']);
            Route::post('/', [FormController::class, 'store']);
            Route::get('/{id}', [FormController::class, 'show']);
            Route::patch('/{id}', [FormController::class, 'update']);
            Route::delete('/{id}', [FormController::class, 'destroy']);
            Route::put('/{id}/sections', [FormController::class, 'putSections']);
            Route::post('/{id}/versions', [FormController::class, 'storeVersion']);
            Route::post('/{id}/publish', [FormController::class, 'publish']);
            Route::post('/{id}/unpublish', [FormController::class, 'unpublish']);
            Route::post('/{id}/duplicate', [FormController::class, 'duplicate']);
            Route::get('/{id}/preview', [FormController::class, 'preview']);
        });

        /*
         * Field agent / distributor / master distributor network.
         */
        Route::prefix('network')->group(function () {
            Route::prefix('field-agents')->group(function () {
                Route::get('/', [FieldAgentController::class, 'index']);
                Route::get('/{id}', [FieldAgentController::class, 'show']);
                Route::post('/{id}/visits', [FieldAgentController::class, 'storeVisit']);
                Route::get('/{id}/incentives', [FieldAgentController::class, 'incentives']);
                Route::get('/{id}/commission', [FieldAgentController::class, 'commission']);
            });

            Route::prefix('distributors')->group(function () {
                Route::get('/', [DistributorController::class, 'index']);
                Route::post('/', [DistributorController::class, 'store']);
                Route::get('/{id}', [DistributorController::class, 'show']);
                Route::patch('/{id}', [DistributorController::class, 'update']);
                Route::post('/{id}/members', [DistributorController::class, 'storeMember']);
                Route::get('/{id}/team-performance', [DistributorController::class, 'teamPerformance']);
            });

            Route::prefix('master-distributors')->group(function () {
                Route::get('/', [MasterDistributorController::class, 'index']);
                Route::post('/', [MasterDistributorController::class, 'store']);
                Route::get('/{id}', [MasterDistributorController::class, 'show']);
                Route::patch('/{id}', [MasterDistributorController::class, 'update']);
                Route::get('/{id}/network', [MasterDistributorController::class, 'network']);
            });

            /*
             * The Super Admin review of the onboarding applications a Master
             * Distributor raised for its own network. The account is created
             * at the moment of the approval and never before.
             */
            Route::prefix('master-distributor-onboarding')->group(function () {
                Route::get('/', [AdminMasterDistributorOnboardingController::class, 'index']);
                Route::get('/{id}', [AdminMasterDistributorOnboardingController::class, 'show'])->where('id', '[0-9]+');
                Route::post('/{id}/approve', [AdminMasterDistributorOnboardingController::class, 'approve'])->where('id', '[0-9]+');
                Route::post('/{id}/reject', [AdminMasterDistributorOnboardingController::class, 'reject'])->where('id', '[0-9]+');
                Route::post('/{id}/documents', [AdminMasterDistributorOnboardingController::class, 'reviewDocuments'])->where('id', '[0-9]+');
                Route::get('/{id}/documents/{documentId}', [AdminMasterDistributorOnboardingController::class, 'downloadDocument'])
                    ->where(['id' => '[0-9]+', 'documentId' => '[0-9]+']);
            });

            /*
             * The payout limits the Super Admin sets for a service.
             */
            Route::prefix('service-payout-limits')->group(function () {
                Route::get('/', [ServicePayoutLimitController::class, 'index']);
                Route::post('/{serviceId}', [ServicePayoutLimitController::class, 'store'])->where('serviceId', '[0-9]+');
            });
        });

        /*
         * The Master Distributor panel.
         *
         * Every endpoint resolves the Master Distributor from the signed in
         * user and scopes the data to that account, so one Master Distributor
         * can never read or change another one's network.
         */
        Route::middleware('auth:sanctum')->prefix('master-distributor')->group(function () {
            Route::get('/dashboard', [MasterDistributorPanelController::class, 'dashboard']);
            Route::get('/network/distributors', [MasterDistributorPanelController::class, 'distributors']);
            Route::get('/network/direct-partners', [MasterDistributorPanelController::class, 'directPartners']);
            Route::get('/network/hierarchy', [MasterDistributorPanelController::class, 'hierarchy']);
            Route::get('/applications', [MasterDistributorPanelController::class, 'applications']);
            Route::get('/transactions', [MasterDistributorPanelController::class, 'transactions']);
            Route::get('/wallet', [MasterDistributorPanelController::class, 'wallet']);
            Route::get('/wallet/transactions', [MasterDistributorPanelController::class, 'walletTransactions']);
            Route::get('/commission/transactions', [MasterDistributorPanelController::class, 'commissionTransactions']);
            Route::get('/payouts', [MasterDistributorPanelController::class, 'payouts']);
            Route::post('/payouts', [MasterDistributorPanelController::class, 'requestPayout']);
            Route::get('/profile', [MasterDistributorPanelController::class, 'profile']);
            Route::patch('/profile', [MasterDistributorPanelController::class, 'updateProfile']);

            // Commission summary and network reports.
            Route::get('/commission', [MasterDistributorPanelController::class, 'commissionSummary']);
            Route::get('/reports', [MasterDistributorPanelController::class, 'reports']);

            // Support tickets of the network.
            Route::prefix('/support')->group(function () {
                Route::get('/tickets', [MasterDistributorSupportController::class, 'index']);
                Route::post('/tickets', [MasterDistributorSupportController::class, 'store']);
                Route::get('/tickets/{id}', [MasterDistributorSupportController::class, 'show'])->where('id', '[0-9]+');
                Route::post('/tickets/{id}/reply', [MasterDistributorSupportController::class, 'reply'])->where('id', '[0-9]+');
            });

            // Service charges and network margins.
            Route::prefix('pricing')->group(function () {
                Route::get('/services', [MasterDistributorPricingController::class, 'services']);
                Route::get('/limits', [MasterDistributorPricingController::class, 'limits']);
                Route::get('/history', [MasterDistributorPricingController::class, 'history']);
                Route::post('/preview', [MasterDistributorPricingController::class, 'preview']);
                Route::post('/services/{serviceId}', [MasterDistributorPricingController::class, 'saveServicePricing'])->where('serviceId', '[0-9]+');
                Route::get('/distributors/{distributorId}', [MasterDistributorPricingController::class, 'distributorMargins'])->where('distributorId', '[0-9]+');
                Route::post('/distributors/{distributorId}/services/{serviceId}', [MasterDistributorPricingController::class, 'saveDistributorMargin'])->where(['distributorId' => '[0-9]+', 'serviceId' => '[0-9]+']);
                Route::get('/retailers/{partnerId}', [MasterDistributorPricingController::class, 'retailerMargins'])->where('partnerId', '[0-9]+');
                Route::post('/retailers/{partnerId}/services/{serviceId}', [MasterDistributorPricingController::class, 'saveRetailerMargin'])->where(['partnerId' => '[0-9]+', 'serviceId' => '[0-9]+']);
            });

            // Onboarding.
            Route::prefix('onboarding')->group(function () {
                Route::get('/', [MasterDistributorOnboardingController::class, 'index']);
                Route::get('/kyc-status', [MasterDistributorOnboardingController::class, 'kycStatus']);
                Route::get('/{id}', [MasterDistributorOnboardingController::class, 'show'])->where('id', '[0-9]+');
                Route::post('/distributors', [MasterDistributorOnboardingController::class, 'storeDistributor']);
                Route::post('/direct-partners', [MasterDistributorOnboardingController::class, 'storeDirectPartner']);
                Route::post('/{id}/documents', [MasterDistributorOnboardingController::class, 'uploadDocument'])->where('id', '[0-9]+');
            });

            // Announcements.
            Route::prefix('announcements')->group(function () {
                Route::get('/', [MasterDistributorAnnouncementController::class, 'index']);
                Route::get('/inbox', [MasterDistributorAnnouncementController::class, 'inbox']);
                Route::post('/', [MasterDistributorAnnouncementController::class, 'store']);
            });

            // Login history of the signed in account.
            Route::get('/login-history', [MasterDistributorLoginHistoryController::class, 'index']);
        });
    });
};
