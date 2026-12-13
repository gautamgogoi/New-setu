<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The Master Distributor pricing and onboarding tables.
 *
 * `service_payout_limits` is the Super Admin's control over a service: the
 * lowest customer charge that may be charged and the largest payout that may
 * be allocated to a Master Distributor's network for one eligible
 * transaction. The Master Distributor works strictly inside these two
 * numbers.
 *
 * `master_distributor_service_pricing` holds the customer charge the Master
 * Distributor actually charges for a service.
 *
 * `distributor_service_margins` holds the Master Distributor's allocation to
 * one of its distributors, and `retailer_service_margins` holds the
 * allocation to one of its direct retail partners. A direct retailer is
 * priced independently of any distributor, so the two tables never mix.
 *
 * `pricing_configuration_history` records every change to those numbers so a
 * pricing decision can always be explained after the fact.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_payout_limits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();

            // The lowest customer charge the service may be sold at.
            $table->decimal('minimum_customer_charge', 14, 2)->default(0);

            // The largest payout that may be allocated to a Master
            // Distributor's network for one eligible transaction.
            $table->decimal('maximum_master_distributor_payout', 14, 2)->default(0);

            // The service cost, when the service has one.
            $table->decimal('service_cost', 14, 2)->default(0);

            // percentage | fixed
            $table->string('commission_calculation_type', 40)->default('percentage');

            // customer_charge | service_cost | disbursed_amount
            $table->string('commission_base', 40)->default('customer_charge');

            // The largest share of the payout that may be passed downstream.
            $table->decimal('maximum_downstream_allocation', 8, 3)->default(0);

            // application_submitted | service_completed | verified_disbursement
            $table->string('commission_trigger', 60)->default('service_completed');

            // inclusive | exclusive | none
            $table->string('tax_treatment', 40)->default('inclusive');

            $table->date('effective_from')->nullable();
            $table->string('status', 40)->default('active')->index();
            $table->timestamps();

            $table->unique('service_id', 'service_payout_limit_unique');
        });

        Schema::create('master_distributor_service_pricing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('master_distributor_id')->constrained('master_distributors')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();

            // The charge this Master Distributor quotes to the customer.
            $table->decimal('customer_charge', 14, 2)->default(0);

            $table->date('effective_from')->nullable();
            $table->string('status', 40)->default('active')->index();
            $table->timestamps();

            $table->unique(
                ['master_distributor_id', 'service_id'],
                'master_distributor_service_pricing_unique'
            );
        });

        Schema::create('distributor_service_margins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('master_distributor_id')->constrained('master_distributors')->cascadeOnDelete();
            $table->foreignId('distributor_id')->constrained('distributors')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();

            $table->decimal('customer_charge', 14, 2)->default(0);
            $table->decimal('distributor_margin', 14, 2)->default(0);
            $table->decimal('retailer_allocation', 14, 2)->default(0);

            $table->date('effective_from')->nullable();
            $table->string('status', 40)->default('active')->index();
            $table->timestamps();

            $table->unique(
                ['master_distributor_id', 'distributor_id', 'service_id'],
                'distributor_service_margin_unique'
            );
        });

        Schema::create('retailer_service_margins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('master_distributor_id')->constrained('master_distributors')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();

            $table->decimal('customer_charge', 14, 2)->default(0);
            $table->decimal('retailer_margin', 14, 2)->default(0);

            $table->date('effective_from')->nullable();
            $table->string('status', 40)->default('active')->index();
            $table->timestamps();

            $table->unique(
                ['master_distributor_id', 'partner_id', 'service_id'],
                'retailer_service_margin_unique'
            );
        });

        Schema::create('pricing_configuration_history', function (Blueprint $table) {
            $table->id();

            // master_distributor | admin
            $table->string('level', 40)->default('master_distributor')->index();

            // service_pricing | distributor_margin | retailer_margin | payout_limit
            $table->string('configuration_type', 60)->index();

            $table->unsignedBigInteger('master_distributor_id')->nullable()->index();
            $table->unsignedBigInteger('distributor_id')->nullable()->index();
            $table->unsignedBigInteger('partner_id')->nullable()->index();
            $table->foreignId('service_id')->nullable()->constrained('services')->nullOnDelete();

            $table->decimal('customer_charge', 14, 2)->default(0);
            $table->decimal('allocation', 14, 2)->default(0);
            $table->decimal('remaining_margin', 14, 2)->default(0);

            $table->text('payload')->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('onboarding_applications', function (Blueprint $table) {
            $table->id();
            $table->string('reference_no')->unique();

            // distributor | retail_partner
            $table->string('applicant_type', 40)->index();

            $table->foreignId('master_distributor_id')->nullable()->constrained('master_distributors')->nullOnDelete();
            $table->foreignId('distributor_id')->nullable()->constrained('distributors')->nullOnDelete();

            $table->string('name', 150);
            $table->string('business_name', 190)->nullable();
            $table->string('owner_name', 150)->nullable();
            $table->string('mobile', 20)->index();
            $table->string('email', 190)->nullable();
            $table->string('state', 80)->nullable()->index();
            $table->string('district', 80)->nullable()->index();
            $table->string('pincode', 10)->nullable();
            $table->text('address')->nullable();
            $table->string('business_type', 80)->nullable();
            $table->string('pan_number', 20)->nullable();
            $table->string('bank_name', 120)->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_account_name', 120)->nullable();
            $table->string('bank_ifsc', 20)->nullable();
            $table->string('kyc_status', 40)->default('pending')->index();
            $table->string('status', 40)->default('pending')->index();

            // pending | approved | rejected
            $table->string('approval_status', 40)->default('pending')->index();
            $table->text('rejection_reason')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();

            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('onboarding_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('onboarding_application_id')->constrained('onboarding_applications')->cascadeOnDelete();
            $table->string('doc_type', 60)->index();
            $table->string('file_path');
            $table->string('original_name')->nullable();
            $table->string('mime_type', 120)->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            $table->string('status', 40)->default('pending')->index();
            $table->text('remarks')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
        });

        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->string('title', 190);
            $table->text('body');
            $table->string('channel', 40)->default('in_app')->index();

            // all | distributors | direct_retailers | distributors_and_retailers
            $table->string('audience', 60)->default('all')->index();

            $table->foreignId('master_distributor_id')->nullable()->constrained('master_distributors')->nullOnDelete();
            $table->foreignId('sent_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        Schema::create('announcement_recipients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('announcement_id')->constrained('announcements')->cascadeOnDelete();
            $table->string('recipient_type', 40)->index();
            $table->unsignedBigInteger('recipient_id')->index();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->unique(['announcement_id', 'recipient_type', 'recipient_id'], 'announcement_recipient_unique');
        });

        Schema::create('login_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('identifier', 190)->nullable()->index();
            $table->string('ip_address', 60)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->string('device', 60)->nullable();
            $table->string('status', 40)->default('success')->index();
            $table->text('remarks')->nullable();
            $table->timestamp('logged_in_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('login_histories');
        Schema::dropIfExists('announcement_recipients');
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('onboarding_documents');
        Schema::dropIfExists('onboarding_applications');
        Schema::dropIfExists('pricing_configuration_history');
        Schema::dropIfExists('retailer_service_margins');
        Schema::dropIfExists('distributor_service_margins');
        Schema::dropIfExists('master_distributor_service_pricing');
        Schema::dropIfExists('service_payout_limits');
    }
};
