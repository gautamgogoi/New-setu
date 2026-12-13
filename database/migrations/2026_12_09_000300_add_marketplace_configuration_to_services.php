<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Admin controlled marketplace configuration.
 *
 * Adds the service type, provider link, publishing switch, the per-service
 * display switches that decide what a Partner is allowed to see, and the
 * pricing / commission models the marketplace card renders from.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_categories', function (Blueprint $table) {
            $table->foreignId('parent_id')->nullable()->constrained('service_categories')->nullOnDelete();
            $table->string('code', 60)->nullable()->index();
            $table->string('image_path', 255)->nullable();
            $table->boolean('is_published')->default(true)->index();
            $table->boolean('is_archived')->default(false)->index();
            $table->string('seo_title', 190)->nullable();
            $table->text('seo_description')->nullable();
            $table->text('seo_keywords')->nullable();
        });

        Schema::table('services', function (Blueprint $table) {
            $table->foreignId('service_provider_id')->nullable()->constrained('service_providers')->nullOnDelete();
            $table->string('service_type', 60)->default('internal_application')->index();
            $table->text('short_description')->nullable();
            $table->string('service_icon', 60)->nullable();
            $table->string('service_image', 255)->nullable();
            $table->text('terms_conditions')->nullable();
            $table->boolean('is_published')->default(false)->index();

            // Display switches — Admin decides what the Partner sees.
            $table->boolean('show_customer_charge')->default(true);
            $table->boolean('show_partner_charge')->default(true);
            $table->boolean('show_partner_commission')->default(true);
            $table->boolean('show_commission_percentage')->default(true);
            $table->boolean('show_commission_basis')->default(true);
            $table->boolean('show_provider_name')->default(true);
            $table->boolean('show_referral_code')->default(true);
            $table->boolean('show_promotional_price')->default(true);
            $table->boolean('show_service_type')->default(true);
            $table->boolean('show_tags')->default(true);

            // Custom labels so the copy can be reworded without a release.
            $table->string('customer_charge_label', 80)->default('Customer Charge');
            $table->string('partner_charge_label', 80)->default('Partner Charge');
            $table->string('partner_commission_label', 80)->default('Partner Commission');

            // Copy shown when the commission is conditional rather than fixed.
            $table->string('commission_display_note', 190)->nullable();
            $table->boolean('commission_requires_verification')->default(true);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->text('short_description')->nullable();
            $table->string('service_icon', 60)->nullable();
            $table->string('service_image', 255)->nullable();
            $table->boolean('is_published')->default(false)->index();
            $table->boolean('show_customer_charge')->default(true);
            $table->boolean('show_partner_charge')->default(true);
            $table->boolean('show_partner_commission')->default(true);
            $table->boolean('show_commission_percentage')->default(true);
            $table->boolean('show_commission_basis')->default(true);
            $table->boolean('show_provider_name')->default(true);
            $table->boolean('show_referral_code')->default(true);
            $table->boolean('show_promotional_price')->default(true);
            $table->boolean('show_service_type')->default(true);
            $table->boolean('show_tags')->default(true);
            $table->string('customer_charge_label', 80)->default('Customer Charge');
            $table->string('partner_charge_label', 80)->default('Partner Charge');
            $table->string('partner_commission_label', 80)->default('Partner Commission');
            $table->string('commission_display_note', 190)->nullable();
            $table->boolean('commission_requires_verification')->default(true);
        });

        Schema::table('service_pricing', function (Blueprint $table) {
            $table->decimal('platform_fee', 14, 2)->default(0);
            $table->decimal('tax_percentage', 8, 3)->default(0);
            $table->decimal('tax_amount', 14, 2)->default(0);
            $table->decimal('provider_fee', 14, 2)->default(0);
            $table->decimal('promotional_price', 14, 2)->nullable();
            $table->decimal('minimum_amount', 14, 2)->nullable();
            $table->decimal('maximum_amount', 14, 2)->nullable();
            $table->boolean('quote_required')->default(false);
            $table->boolean('contact_for_price')->default(false);
            $table->string('charged_to', 40)->default('customer');
            $table->string('display_label', 80)->nullable();
        });

        Schema::table('commission_configurations', function (Blueprint $table) {
            $table->string('commission_type', 60)->default('per_application')->index();
            $table->string('partner_level', 60)->nullable()->index();
            $table->foreignId('service_provider_id')->nullable()->constrained('service_providers')->nullOnDelete();
            $table->text('calculation_basis')->nullable();
            $table->decimal('minimum_eligible_amount', 14, 2)->default(0);
            $table->decimal('maximum_eligible_amount', 14, 2)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('commission_configurations', function (Blueprint $table) {
            $table->dropColumn([
                'commission_type',
                'partner_level',
                'service_provider_id',
                'calculation_basis',
                'minimum_eligible_amount',
                'maximum_eligible_amount',
            ]);
        });

        Schema::table('service_pricing', function (Blueprint $table) {
            $table->dropColumn([
                'platform_fee',
                'tax_percentage',
                'tax_amount',
                'provider_fee',
                'promotional_price',
                'minimum_amount',
                'maximum_amount',
                'quote_required',
                'contact_for_price',
                'charged_to',
                'display_label',
            ]);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn([
                'short_description',
                'service_icon',
                'service_image',
                'is_published',
                'show_customer_charge',
                'show_partner_charge',
                'show_partner_commission',
                'show_commission_percentage',
                'show_commission_basis',
                'show_provider_name',
                'show_referral_code',
                'show_promotional_price',
                'show_service_type',
                'show_tags',
                'customer_charge_label',
                'partner_charge_label',
                'partner_commission_label',
                'commission_display_note',
                'commission_requires_verification',
            ]);
        });

        Schema::table('services', function (Blueprint $table) {
            $table->dropForeign(['service_provider_id']);
            $table->dropColumn([
                'service_provider_id',
                'service_type',
                'short_description',
                'service_icon',
                'service_image',
                'terms_conditions',
                'is_published',
                'show_customer_charge',
                'show_partner_charge',
                'show_partner_commission',
                'show_commission_percentage',
                'show_commission_basis',
                'show_provider_name',
                'show_referral_code',
                'show_promotional_price',
                'show_service_type',
                'show_tags',
                'customer_charge_label',
                'partner_charge_label',
                'partner_commission_label',
                'commission_display_note',
                'commission_requires_verification',
            ]);
        });

        Schema::table('service_categories', function (Blueprint $table) {
            $table->dropForeign(['parent_id']);
            $table->dropColumn([
                'parent_id',
                'code',
                'image_path',
                'is_published',
                'is_archived',
                'seo_title',
                'seo_description',
                'seo_keywords',
            ]);
        });
    }
};
