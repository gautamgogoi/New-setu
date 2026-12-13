<?php

use App\Http\Controllers\Api\PublicSeoController;
use App\Http\Controllers\Api\SeoFilesController;
use App\Http\Controllers\Api\Seo\SeoContentController;
use App\Http\Controllers\Api\Seo\SeoDashboardController;
use App\Http\Controllers\Api\Seo\SeoKeywordController;
use App\Http\Controllers\Api\Seo\SeoLocationController;
use App\Http\Controllers\Api\Seo\SeoMetadataController;
use App\Http\Controllers\Api\Seo\SeoRedirectController;
use App\Http\Controllers\Api\Seo\SeoSettingsController;
use Illuminate\Support\Facades\Route;

return function () {
    /*
    |--------------------------------------------------------------------------
    | Public SEO endpoints
    |--------------------------------------------------------------------------
    |
    | These expose only what is genuinely published. They are unauthenticated
    | because a search engine and a language model read them directly.
    |
    */
    Route::prefix('public/seo')->group(function () {
        Route::get('/locations', [PublicSeoController::class, 'locations']);
        Route::get('/locations/{slug}', [PublicSeoController::class, 'location']);
        Route::get('/faqs', [PublicSeoController::class, 'faqs']);
        Route::get('/contents', [PublicSeoController::class, 'contents']);
        Route::get('/contents/{slug}', [PublicSeoController::class, 'content']);
        Route::get('/legal-links', [PublicSeoController::class, 'legalLinks']);
        Route::get('/business', [PublicSeoController::class, 'business']);
        Route::get('/metadata', [PublicSeoController::class, 'metadata']);
    });

    /*
    |--------------------------------------------------------------------------
    | The machine readable SEO files
    |--------------------------------------------------------------------------
    |
    | The sitemap index, the child sitemaps, robots.txt and llms.txt are
    | generated at request time from the real published content. The
    | frontend serves them at the root of the domain and reads them from
    | these endpoints.
    |
    */
    Route::prefix('public/seo/files')->group(function () {
        Route::get('/sitemap-index', [SeoFilesController::class, 'sitemapIndex']);
        Route::get('/sitemap/{type}', [SeoFilesController::class, 'sitemap']);
        Route::get('/robots', [SeoFilesController::class, 'robots']);
        Route::get('/llms', [SeoFilesController::class, 'llms']);
    });

    /*
    |--------------------------------------------------------------------------
    | The SEO Management panel
    |--------------------------------------------------------------------------
    |
    | Every endpoint requires the signed in administrator and the matching
    | `seo.*` permission. No SEO configuration is reachable by a partner,
    | an agent or a customer.
    |
    */
    Route::middleware('auth:sanctum')->prefix('seo')->group(function () {
        // Overview and the work list of pages.
        Route::get('/dashboard', [SeoDashboardController::class, 'index']);
        Route::get('/dashboard/pages', [SeoDashboardController::class, 'pages']);

        // Page metadata.
        Route::get('/metadata', [SeoMetadataController::class, 'index']);
        Route::post('/metadata', [SeoMetadataController::class, 'store']);
        Route::get('/metadata/{id}', [SeoMetadataController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/metadata/{id}', [SeoMetadataController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/metadata/{id}', [SeoMetadataController::class, 'destroy'])->where('id', '[0-9]+');

        // Keyword library and the keyword to page mapping.
        Route::get('/keywords', [SeoKeywordController::class, 'index']);
        Route::post('/keywords', [SeoKeywordController::class, 'store']);
        Route::patch('/keywords/{id}', [SeoKeywordController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/keywords/{id}', [SeoKeywordController::class, 'destroy'])->where('id', '[0-9]+');
        Route::get('/keyword-mappings', [SeoKeywordController::class, 'mappings']);
        Route::post('/keyword-mappings', [SeoKeywordController::class, 'storeMapping']);
        Route::delete('/keyword-mappings/{id}', [SeoKeywordController::class, 'destroyMapping'])->where('id', '[0-9]+');

        // Location manager and the service areas.
        Route::get('/locations', [SeoLocationController::class, 'index']);
        Route::post('/locations', [SeoLocationController::class, 'store']);
        Route::get('/locations/{id}', [SeoLocationController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/locations/{id}', [SeoLocationController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/locations/{id}', [SeoLocationController::class, 'destroy'])->where('id', '[0-9]+');
        Route::get('/service-areas', [SeoLocationController::class, 'serviceAreas']);
        Route::post('/service-areas', [SeoLocationController::class, 'storeServiceArea']);
        Route::patch('/service-areas/{id}', [SeoLocationController::class, 'updateServiceArea'])->where('id', '[0-9]+');
        Route::delete('/service-areas/{id}', [SeoLocationController::class, 'destroyServiceArea'])->where('id', '[0-9]+');

        // Editorial content and the FAQ library.
        Route::get('/contents', [SeoContentController::class, 'index']);
        Route::post('/contents', [SeoContentController::class, 'store']);
        Route::get('/contents/{id}', [SeoContentController::class, 'show'])->where('id', '[0-9]+');
        Route::patch('/contents/{id}', [SeoContentController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/contents/{id}', [SeoContentController::class, 'destroy'])->where('id', '[0-9]+');
        Route::get('/faqs', [SeoContentController::class, 'faqs']);
        Route::post('/faqs', [SeoContentController::class, 'storeFaq']);
        Route::patch('/faqs/{id}', [SeoContentController::class, 'updateFaq'])->where('id', '[0-9]+');
        Route::delete('/faqs/{id}', [SeoContentController::class, 'destroyFaq'])->where('id', '[0-9]+');

        // Redirects and internal links.
        Route::get('/redirects', [SeoRedirectController::class, 'index']);
        Route::post('/redirects', [SeoRedirectController::class, 'store']);
        Route::patch('/redirects/{id}', [SeoRedirectController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('/redirects/{id}', [SeoRedirectController::class, 'destroy'])->where('id', '[0-9]+');
        Route::get('/internal-links', [SeoRedirectController::class, 'links']);
        Route::post('/internal-links', [SeoRedirectController::class, 'storeLink']);
        Route::patch('/internal-links/{id}', [SeoRedirectController::class, 'updateLink'])->where('id', '[0-9]+');
        Route::delete('/internal-links/{id}', [SeoRedirectController::class, 'destroyLink'])->where('id', '[0-9]+');

        // Global settings, business profile, structured data and socials.
        Route::get('/settings', [SeoSettingsController::class, 'index']);
        Route::post('/settings', [SeoSettingsController::class, 'storeSetting']);
        Route::patch('/settings/{id}', [SeoSettingsController::class, 'updateSetting'])->where('id', '[0-9]+');
        Route::delete('/settings/{id}', [SeoSettingsController::class, 'destroySetting'])->where('id', '[0-9]+');
        Route::get('/business-profiles', [SeoSettingsController::class, 'businessProfiles']);
        Route::post('/business-profiles', [SeoSettingsController::class, 'storeBusinessProfile']);
        Route::patch('/business-profiles/{id}', [SeoSettingsController::class, 'updateBusinessProfile'])->where('id', '[0-9]+');
        Route::delete('/business-profiles/{id}', [SeoSettingsController::class, 'destroyBusinessProfile'])->where('id', '[0-9]+');
        Route::get('/schema-settings', [SeoSettingsController::class, 'schemaSettings']);
        Route::post('/schema-settings', [SeoSettingsController::class, 'storeSchemaSetting']);
        Route::delete('/schema-settings/{id}', [SeoSettingsController::class, 'destroySchemaSetting'])->where('id', '[0-9]+');
        Route::get('/social-profiles', [SeoSettingsController::class, 'socialProfiles']);
        Route::post('/social-profiles', [SeoSettingsController::class, 'storeSocialProfile']);
        Route::patch('/social-profiles/{id}', [SeoSettingsController::class, 'updateSocialProfile'])->where('id', '[0-9]+');
        Route::delete('/social-profiles/{id}', [SeoSettingsController::class, 'destroySocialProfile'])->where('id', '[0-9]+');

        // The audit, the sitemaps, the local checklist and the analytics.
        Route::post('/audit/run', [SeoSettingsController::class, 'runAudit']);
        Route::get('/audit/findings', [SeoSettingsController::class, 'auditFindings']);
        Route::post('/audit/findings/{id}/resolve', [SeoSettingsController::class, 'resolveFinding'])->where('id', '[0-9]+');
        Route::get('/sitemaps', [SeoSettingsController::class, 'sitemapOverview']);
        Route::get('/sitemaps/{type}', [SeoSettingsController::class, 'sitemapUrls']);
        Route::get('/local-checklist', [SeoSettingsController::class, 'localChecklist']);
        Route::get('/analytics', [SeoSettingsController::class, 'analyticsStatus']);
    });
};
