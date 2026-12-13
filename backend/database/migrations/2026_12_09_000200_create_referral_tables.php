<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * External referral programme.
 *
 * A click is never money: `referral_clicks` records intent, and a commission
 * only ever appears once an admin has verified a conversion row.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_referral_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->cascadeOnDelete();
            $table->foreignId('service_provider_id')->nullable()->constrained('service_providers')->nullOnDelete();

            $table->string('provider_name');
            $table->string('provider_website', 255)->nullable();
            $table->string('common_url', 1024)->nullable();
            $table->string('partner_url_template', 1024)->nullable();
            $table->string('referral_code', 120)->nullable();
            $table->string('coupon_code', 120)->nullable();
            $table->string('affiliate_id', 120)->nullable();
            $table->string('campaign_id', 120)->nullable();
            $table->string('tracking_id', 120)->nullable();

            $table->string('link_type', 40)->default('common_url');
            $table->text('instructions')->nullable();
            $table->text('provider_terms')->nullable();
            $table->date('expiry_date')->nullable()->index();

            // Whether the provider actually reports conversions back to us.
            // When false the admin must import a verified report.
            $table->boolean('supports_conversion_api')->default(false);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('referral_commission_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_referral_setting_id')->constrained('service_referral_settings')->cascadeOnDelete();
            $table->string('name');
            $table->string('commission_type', 60)->default('per_verified_referral');
            $table->decimal('amount', 14, 2)->default(0);
            $table->decimal('rate', 8, 3)->default(0);
            $table->decimal('cap_amount', 14, 2)->nullable();
            $table->decimal('minimum_eligible_amount', 14, 2)->default(0);
            $table->boolean('requires_approval')->default(true);
            $table->date('effective_from')->nullable();
            $table->date('effective_to')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('partner_referral_codes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('service_referral_setting_id')->constrained('service_referral_settings')->cascadeOnDelete();
            $table->string('code', 120);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['partner_id', 'service_referral_setting_id'], 'partner_referral_code_unique');
        });

        Schema::create('partner_referral_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('service_referral_setting_id')->constrained('service_referral_settings')->cascadeOnDelete();
            $table->foreignId('partner_referral_code_id')->nullable()->constrained('partner_referral_codes')->nullOnDelete();
            $table->string('url', 1024);
            $table->string('link_type', 40)->default('common_url');
            $table->string('status', 40)->default('GENERATED')->index();
            $table->unsignedInteger('clicks_count')->default(0);
            $table->timestamps();
        });

        Schema::create('referral_clicks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_referral_link_id')->constrained('partner_referral_links')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->string('ip_hash', 64)->nullable()->index();
            $table->string('user_agent', 255)->nullable();
            $table->string('referer', 255)->nullable();
            $table->timestamp('clicked_at')->nullable();
            $table->timestamp('redirected_at')->nullable();
            $table->timestamp('converted_at')->nullable();
            $table->timestamps();
        });

        Schema::create('referral_conversions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_referral_link_id')->nullable()->constrained('partner_referral_links')->nullOnDelete();
            $table->foreignId('referral_click_id')->nullable()->constrained('referral_clicks')->nullOnDelete();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('service_referral_setting_id')->constrained('service_referral_settings')->cascadeOnDelete();
            $table->foreignId('referral_import_batch_id')->nullable();

            $table->string('external_reference', 190)->nullable();
            $table->string('customer_name', 180)->nullable();
            $table->string('customer_mobile', 20)->nullable();
            $table->decimal('eligible_amount', 14, 2)->default(0);
            $table->decimal('commission_amount', 14, 2)->default(0);

            $table->string('status', 40)->default('PENDING')->index();
            $table->string('source', 40)->default('manual');
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            // A provider reference must never be counted twice.
            $table->unique(
                ['service_referral_setting_id', 'external_reference'],
                'referral_conversion_external_unique'
            );
        });

        Schema::create('referral_import_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_provider_id')->nullable()->constrained('service_providers')->nullOnDelete();
            $table->foreignId('service_referral_setting_id')->nullable()->constrained('service_referral_settings')->nullOnDelete();
            $table->string('file_name');
            $table->foreignId('imported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 40)->default('PENDING')->index();
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('imported_rows')->default(0);
            $table->unsignedInteger('rejected_rows')->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('referral_commission_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('referral_conversion_id')->constrained('referral_conversions')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('wallet_transaction_id')->nullable();
            $table->string('transaction_no')->unique();
            $table->decimal('amount', 14, 2)->default(0);
            $table->string('status', 40)->default('PENDING')->index();
            $table->timestamp('credited_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referral_commission_transactions');
        Schema::dropIfExists('referral_import_batches');
        Schema::dropIfExists('referral_conversions');
        Schema::dropIfExists('referral_clicks');
        Schema::dropIfExists('partner_referral_links');
        Schema::dropIfExists('partner_referral_codes');
        Schema::dropIfExists('referral_commission_rules');
        Schema::dropIfExists('service_referral_settings');
    }
};
