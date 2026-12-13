<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The service composer schema.
 *
 * This adds the pieces an Admin needs to build a marketplace service from a
 * single integrated screen:
 *
 *  - `service_types` makes the service type vocabulary admin managed, so a
 *    new type can be added without a code release.
 *  - `service_visibility_rules` records, per service and product, which
 *    marketplace contexts the service is allowed to appear in.
 *  - `service_configuration_versions` keeps an immutable snapshot of the
 *    configuration each time a service is saved or published, so a historical
 *    application always keeps the pricing it was created with.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_types', function (Blueprint $table) {
            $table->id();
            $table->string('code', 60)->unique();
            $table->string('label', 120);
            $table->text('description')->nullable();
            $table->string('icon', 60)->nullable();

            // Which configuration sections the composer shows for this type.
            $table->boolean('supports_application_form')->default(true);
            $table->boolean('supports_document_requirements')->default(true);
            $table->boolean('supports_referral')->default(false);
            $table->boolean('supports_lead_form')->default(false);
            $table->boolean('supports_pricing')->default(true);
            $table->boolean('supports_commission')->default(true);

            $table->boolean('is_active')->default(true)->index();
            $table->boolean('is_system')->default(false);
            $table->unsignedInteger('sort_order')->default(0)->index();
            $table->timestamps();
        });

        Schema::create('service_visibility_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->cascadeOnDelete();

            // general | featured | new | high_commission | popular | trending
            // | best_seller | free_services | special_offers
            $table->string('context', 60)->index();
            $table->boolean('is_visible')->default(true);
            $table->unsignedInteger('display_order')->default(0);
            $table->date('publish_on')->nullable();
            $table->date('expire_on')->nullable();
            $table->timestamps();

            $table->unique(['service_id', 'product_id', 'context'], 'service_visibility_rule_unique');
        });

        Schema::create('service_configuration_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->json('snapshot');
            $table->boolean('is_published')->default(false);
            $table->timestamp('published_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['service_id', 'version']);
        });

        Schema::table('service_categories', function (Blueprint $table) {
            $table->boolean('is_visible')->default(true)->index();
        });

        Schema::table('services', function (Blueprint $table) {
            $table->string('service_code', 60)->nullable()->index();
            $table->string('cta_label', 80)->nullable();
            $table->text('partner_instructions')->nullable();
            $table->text('customer_instructions')->nullable();
            $table->text('processing_info')->nullable();
            $table->text('important_notes')->nullable();
            $table->text('refund_policy')->nullable();
            $table->text('disclaimer')->nullable();
            $table->date('publish_on')->nullable();
            $table->date('expire_on')->nullable();
        });

        Schema::table('service_pricing', function (Blueprint $table) {
            $table->string('partner_pricing_type', 40)->default('fixed');
            $table->decimal('other_charge_amount', 14, 2)->default(0);
            $table->string('charge_description', 190)->nullable();
        });

        Schema::table('commission_configurations', function (Blueprint $table) {
            $table->string('commission_trigger', 60)->nullable();
            $table->text('commission_description')->nullable();
            $table->string('eligible_amount_basis', 60)->default('customer_charge');
        });
    }

    public function down(): void
    {
        Schema::table('commission_configurations', function (Blueprint $table) {
            $table->dropColumn(['commission_trigger', 'commission_description', 'eligible_amount_basis']);
        });

        Schema::table('service_pricing', function (Blueprint $table) {
            $table->dropColumn(['partner_pricing_type', 'other_charge_amount', 'charge_description']);
        });

        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn([
                'service_code',
                'cta_label',
                'partner_instructions',
                'customer_instructions',
                'processing_info',
                'important_notes',
                'refund_policy',
                'disclaimer',
                'publish_on',
                'expire_on',
            ]);
        });

        Schema::table('service_categories', function (Blueprint $table) {
            $table->dropColumn('is_visible');
        });

        Schema::dropIfExists('service_configuration_versions');
        Schema::dropIfExists('service_visibility_rules');
        Schema::dropIfExists('service_types');
    }
};
