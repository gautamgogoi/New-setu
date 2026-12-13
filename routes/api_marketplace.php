<?php

use App\Http\Controllers\Api\MarketplaceAdminController;
use App\Http\Controllers\Api\PartnerApplicationController;
use App\Http\Controllers\Api\PartnerMarketplaceController;
use App\Http\Controllers\Api\PartnerPortalController;
use App\Http\Controllers\Api\ReferralAdminController;
use App\Http\Controllers\Api\OfflineReferralLeadController;
use App\Http\Controllers\Api\ReferralRedirectController;
use App\Http\Controllers\Api\ServiceComposerController;
use Illuminate\Support\Facades\Route;

return function () {
    /*
    |--------------------------------------------------------------------------
    | Public referral click tracking
    |--------------------------------------------------------------------------
    |
    | A click only records intent. It never creates a conversion and never
    | creates commission.
    |
    */
    Route::get('/r/{code}', [ReferralRedirectController::class, 'redirect']);

    Route::middleware('auth:sanctum')->group(function () {
        /*
        |----------------------------------------------------------------------
        | Partner facing Service Marketplace
        |----------------------------------------------------------------------
        */
        Route::prefix('partner/marketplace')->group(function () {
            Route::get('/sections', [PartnerMarketplaceController::class, 'sections']);
            Route::get('/catalogue', [PartnerMarketplaceController::class, 'catalogue']);
            Route::get('/categories', [PartnerMarketplaceController::class, 'categories']);
            Route::get('/facets', [PartnerMarketplaceController::class, 'facets']);
            Route::get('/services/{id}', [PartnerMarketplaceController::class, 'service'])->where('id', '[0-9]+');
            Route::get('/services/{id}/form', [PartnerMarketplaceController::class, 'serviceForm'])->where('id', '[0-9]+');

            Route::get('/referral-services', [PartnerMarketplaceController::class, 'referralServices']);
            Route::get('/referral-links', [PartnerMarketplaceController::class, 'referralLinks']);
            Route::post('/referral-links', [PartnerMarketplaceController::class, 'generateReferralLink']);
            Route::get('/referral-tracking', [PartnerMarketplaceController::class, 'referralTracking']);
            Route::get('/offline-leads', [OfflineReferralLeadController::class, 'partnerIndex']);
            Route::post('/offline-leads', [OfflineReferralLeadController::class, 'store']);
        });

        /*
        |----------------------------------------------------------------------
        | Super Admin marketplace control
        |----------------------------------------------------------------------
        */
        Route::prefix('admin/marketplace')->group(function () {
            // Promotional tags.
            Route::get('/tags', [MarketplaceAdminController::class, 'tags']);
            Route::post('/tags', [MarketplaceAdminController::class, 'storeTag']);
            Route::patch('/tags/{id}', [MarketplaceAdminController::class, 'updateTag'])->where('id', '[0-9]+');
            Route::delete('/tags/{id}', [MarketplaceAdminController::class, 'destroyTag'])->where('id', '[0-9]+');
            Route::post('/tags/{id}/assign', [MarketplaceAdminController::class, 'assignTag'])->where('id', '[0-9]+');
            Route::delete('/tag-assignments/{id}', [MarketplaceAdminController::class, 'unassignTag'])->where('id', '[0-9]+');
            Route::get('/tag-assignments/{type}/{id}', [MarketplaceAdminController::class, 'tagAssignments'])
                ->where(['type' => 'category|service|product', 'id' => '[0-9]+']);

            // Marketplace sections.
            Route::get('/sections', [MarketplaceAdminController::class, 'sections']);
            Route::post('/sections', [MarketplaceAdminController::class, 'storeSection']);
            Route::patch('/sections/{id}', [MarketplaceAdminController::class, 'updateSection'])->where('id', '[0-9]+');
            Route::delete('/sections/{id}', [MarketplaceAdminController::class, 'destroySection'])->where('id', '[0-9]+');
            Route::post('/sections/{id}/items', [MarketplaceAdminController::class, 'storeSectionItem'])->where('id', '[0-9]+');
            Route::delete('/sections/{id}/items/{itemId}', [MarketplaceAdminController::class, 'destroySectionItem'])
                ->where(['id' => '[0-9]+', 'itemId' => '[0-9]+']);

            // Promotional banners.
            Route::get('/banners', [MarketplaceAdminController::class, 'banners']);
            Route::post('/banners', [MarketplaceAdminController::class, 'storeBanner']);
            Route::patch('/banners/{id}', [MarketplaceAdminController::class, 'updateBanner'])->where('id', '[0-9]+');
            Route::delete('/banners/{id}', [MarketplaceAdminController::class, 'destroyBanner'])->where('id', '[0-9]+');

            // Service providers.
            Route::get('/providers', [MarketplaceAdminController::class, 'providers']);
            Route::post('/providers', [MarketplaceAdminController::class, 'storeProvider']);
            Route::patch('/providers/{id}', [MarketplaceAdminController::class, 'updateProvider'])->where('id', '[0-9]+');
            Route::delete('/providers/{id}', [MarketplaceAdminController::class, 'destroyProvider'])->where('id', '[0-9]+');

            // Referral configuration.
            Route::get('/referral-settings', [MarketplaceAdminController::class, 'referralSettings']);
            Route::post('/referral-settings', [MarketplaceAdminController::class, 'storeReferralSetting']);
            Route::patch('/referral-settings/{id}', [MarketplaceAdminController::class, 'updateReferralSetting'])->where('id', '[0-9]+');
            Route::delete('/referral-settings/{id}', [MarketplaceAdminController::class, 'destroyReferralSetting'])->where('id', '[0-9]+');

            // Referral commission rules.
            Route::get('/referral-rules', [MarketplaceAdminController::class, 'referralRules']);
            Route::post('/referral-rules', [MarketplaceAdminController::class, 'storeReferralRule']);
            Route::patch('/referral-rules/{id}', [MarketplaceAdminController::class, 'updateReferralRule'])->where('id', '[0-9]+');
            Route::delete('/referral-rules/{id}', [MarketplaceAdminController::class, 'destroyReferralRule'])->where('id', '[0-9]+');
        });

        /*
        |----------------------------------------------------------------------
        | Admin service composer
        |----------------------------------------------------------------------
        |
        | The single integrated screen where an Admin builds a marketplace
        | service: catalogue options, the category manager (including
        | creating a category without leaving the form), the service save
        | and publish actions, and the live card preview.
        |
        */
        Route::prefix('admin/service-composer')->group(function () {
            // Catalogue options.
            Route::get('/options', [ServiceComposerController::class, 'options']);
            Route::post('/preview', [ServiceComposerController::class, 'previewCard']);

            // Category management.
            Route::get('/categories', [ServiceComposerController::class, 'categories']);
            Route::post('/categories', [ServiceComposerController::class, 'storeCategory']);
            Route::post('/categories/reorder', [ServiceComposerController::class, 'reorderCategories']);
            Route::patch('/categories/{id}', [ServiceComposerController::class, 'updateCategory'])->where('id', '[0-9]+');
            Route::delete('/categories/{id}', [ServiceComposerController::class, 'destroyCategory'])->where('id', '[0-9]+');
            Route::post('/categories/{id}/archive', [ServiceComposerController::class, 'archiveCategory'])->where('id', '[0-9]+');

            // Service types.
            Route::get('/service-types', [ServiceComposerController::class, 'serviceTypes']);
            Route::post('/service-types', [ServiceComposerController::class, 'storeServiceType']);
            Route::patch('/service-types/{id}', [ServiceComposerController::class, 'updateServiceType'])->where('id', '[0-9]+');
            Route::delete('/service-types/{id}', [ServiceComposerController::class, 'destroyServiceType'])->where('id', '[0-9]+');

            // Services.
            Route::get('/services/{id}', [ServiceComposerController::class, 'show'])->where('id', '[0-9]+');
            Route::post('/services', [ServiceComposerController::class, 'store']);
            Route::patch('/services/{id}', [ServiceComposerController::class, 'update'])->where('id', '[0-9]+');
            Route::post('/services/{id}/publish', [ServiceComposerController::class, 'publish'])->where('id', '[0-9]+');
            Route::post('/services/{id}/unpublish', [ServiceComposerController::class, 'unpublish'])->where('id', '[0-9]+');
            Route::get('/services/{id}/versions', [ServiceComposerController::class, 'versions'])->where('id', '[0-9]+');
        });

        /*
        |----------------------------------------------------------------------
        | Retail Partner self-service portal
        |----------------------------------------------------------------------
        |
        | Every endpoint resolves the partner from the authenticated user's
        | own account, so a partner can only ever reach their own records.
        |
        */
        Route::prefix('partner/portal')->group(function () {
            Route::get('/profile', [PartnerPortalController::class, 'profile']);
            Route::patch('/profile', [PartnerPortalController::class, 'updateProfile']);
            Route::get('/centre', [PartnerPortalController::class, 'centre']);

            Route::get('/documents', [PartnerPortalController::class, 'documents']);
            Route::post('/documents', [PartnerPortalController::class, 'uploadDocument']);
            Route::get('/document-types', [PartnerPortalController::class, 'documentTypes']);
            Route::get('/documents/{documentId}/download', [PartnerPortalController::class, 'downloadDocument'])
                ->where('documentId', '[0-9]+');

            Route::get('/agreements', [PartnerPortalController::class, 'agreements']);
            Route::post('/agreements/{versionId}/accept', [PartnerPortalController::class, 'acceptAgreement'])
                ->where('versionId', '[0-9]+');

            Route::get('/field-agent', [PartnerPortalController::class, 'fieldAgent']);
            Route::get('/relationship-manager', [PartnerPortalController::class, 'relationshipManager']);

            Route::get('/drafts', [PartnerPortalController::class, 'drafts']);
            Route::post('/drafts', [PartnerPortalController::class, 'storeDraft']);
            Route::get('/drafts/{id}', [PartnerPortalController::class, 'showDraft'])->where('id', '[0-9]+');
            Route::patch('/drafts/{id}', [PartnerPortalController::class, 'updateDraft'])->where('id', '[0-9]+');
            Route::delete('/drafts/{id}', [PartnerPortalController::class, 'destroyDraft'])->where('id', '[0-9]+');

            Route::get('/account', [PartnerPortalController::class, 'account']);
            Route::post('/password', [PartnerPortalController::class, 'changePassword']);
        });

        /*
        |----------------------------------------------------------------------
        | Retail Partner applications
        |----------------------------------------------------------------------
        |
        | The partner's own application list, detail view and actions. Every
        | endpoint resolves the partner from the authenticated user, and the
        | available actions are decided by the admin managed action matrix.
        |
        */
        Route::prefix('partner/applications')->group(function () {
            Route::get('/', [PartnerApplicationController::class, 'index']);
            Route::get('/filters', [PartnerApplicationController::class, 'filters']);
            Route::get('/{id}', [PartnerApplicationController::class, 'show'])->where('id', '[0-9]+');
            Route::get('/{id}/track', [PartnerApplicationController::class, 'track'])->where('id', '[0-9]+');
            Route::patch('/{id}', [PartnerApplicationController::class, 'update'])->where('id', '[0-9]+');
            Route::post('/{id}/cancel', [PartnerApplicationController::class, 'cancel'])->where('id', '[0-9]+');
            Route::post('/{id}/documents', [PartnerApplicationController::class, 'uploadDocument'])->where('id', '[0-9]+');
            Route::post('/{id}/tickets', [PartnerApplicationController::class, 'createTicket'])->where('id', '[0-9]+');
            Route::get('/{id}/summary', [PartnerApplicationController::class, 'summary'])->where('id', '[0-9]+');
            Route::get('/{id}/receipt', [PartnerApplicationController::class, 'receipt'])->where('id', '[0-9]+');
        });

        /*
        |----------------------------------------------------------------------
        | Referral conversion verification
        |----------------------------------------------------------------------
        */
        Route::prefix('admin/referrals')->group(function () {
            Route::get('/offline-leads', [OfflineReferralLeadController::class, 'adminIndex']);
            Route::post('/offline-leads/{id}/review', [OfflineReferralLeadController::class, 'review'])->where('id', '[0-9]+');
            Route::post('/offline-leads/{id}/verify', [OfflineReferralLeadController::class, 'verify'])->where('id', '[0-9]+');
            Route::post('/offline-leads/{id}/reject', [OfflineReferralLeadController::class, 'reject'])->where('id', '[0-9]+');
            Route::get('/offline-leads/{id}/events', [OfflineReferralLeadController::class, 'events'])->where('id', '[0-9]+');
            Route::get('/offline-leads/{id}/evidence', [OfflineReferralLeadController::class, 'evidence'])->where('id', '[0-9]+');
            Route::get('/conversions', [ReferralAdminController::class, 'conversions']);
            Route::post('/conversions', [ReferralAdminController::class, 'storeConversion']);
            Route::post('/conversions/{id}/verify', [ReferralAdminController::class, 'verifyConversion'])->where('id', '[0-9]+');
            Route::post('/conversions/{id}/reject', [ReferralAdminController::class, 'rejectConversion'])->where('id', '[0-9]+');
            Route::post('/conversions/{id}/approve', [ReferralAdminController::class, 'approveConversion'])->where('id', '[0-9]+');
            Route::get('/imports', [ReferralAdminController::class, 'importBatches']);
            Route::post('/imports', [ReferralAdminController::class, 'importConversions']);
        });
    });
};
