<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        /*
        |----------------------------------------------------------------------
        | Admin managed centre categories
        |----------------------------------------------------------------------
        */
        Schema::create('centre_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120)->unique();
            $table->string('slug', 120)->unique();
            $table->text('description')->nullable();
            $table->string('icon', 60)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        /*
        |----------------------------------------------------------------------
        | Centre registration applications (the onboarding workflow)
        |----------------------------------------------------------------------
        */
        Schema::create('centre_registrations', function (Blueprint $table) {
            $table->id();
            $table->string('registration_id', 40)->unique();
            $table->foreignId('field_agent_id')->nullable()->constrained('field_agents')->nullOnDelete();
            $table->foreignId('centre_category_id')->nullable()->constrained('centre_categories')->nullOnDelete();

            // Centre information.
            $table->string('centre_name', 180);
            $table->string('owner_name', 180);
            $table->string('owner_mobile', 20)->index();
            $table->string('alternate_mobile', 20)->nullable();
            $table->string('email', 180)->nullable();
            $table->date('owner_dob')->nullable();
            $table->string('gender', 20)->nullable();
            $table->string('state', 80)->index();
            $table->string('district', 80)->index();
            $table->string('subdivision', 120)->nullable();
            $table->string('village_town', 120)->nullable();
            $table->text('address')->nullable();
            $table->string('pincode', 10)->nullable();
            $table->string('business_type', 80)->nullable();
            $table->json('services_offered')->nullable();

            // Owner KYC.
            $table->string('pan_number', 20)->nullable();
            $table->string('aadhaar_last4', 4)->nullable();
            $table->string('bank_name', 160)->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_account_name', 180)->nullable();
            $table->string('bank_ifsc', 20)->nullable();

            // GPS capture (only at the moment of capture, never tracked).
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamp('location_captured_at')->nullable();
            $table->boolean('location_consent_given')->default(false);

            // Workflow.
            $table->enum('status', [
                'DRAFT',
                'PAYMENT_PENDING',
                'PAYMENT_SUCCESS',
                'UNDER_REVIEW',
                'APPROVED',
                'REJECTED',
            ])->default('DRAFT')->index();

            $table->enum('payment_status', [
                'PENDING',
                'SUCCESS',
                'FAILED',
                'REFUND_PENDING',
                'REFUNDED',
            ])->default('PENDING')->index();

            $table->decimal('application_fee', 16, 2)->default(2000.00);
            $table->foreignId('payment_order_id')->nullable();
            $table->foreignId('payment_transaction_id')->nullable();
            $table->string('payment_reference', 120)->nullable()->index();
            $table->timestamp('payment_verified_at')->nullable();

            // Partner + wallet credit.
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->string('partner_code', 40)->nullable()->index();
            $table->enum('wallet_credit_status', [
                'NOT_ELIGIBLE',
                'PENDING',
                'CREDITED',
                'FAILED',
            ])->default('NOT_ELIGIBLE')->index();
            $table->foreignId('wallet_transaction_id')->nullable()->constrained('wallet_transactions')->nullOnDelete();
            $table->timestamp('wallet_credited_at')->nullable();
            $table->text('wallet_credit_error')->nullable();

            // KYC review.
            $table->string('kyc_status', 40)->default('pending')->index();
            $table->text('additional_info_requested')->nullable();
            $table->timestamp('additional_info_requested_at')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('rejected_at')->nullable();
            $table->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('rejection_reason')->nullable();
            $table->text('admin_notes')->nullable();

            $table->timestamps();

            $table->index(['field_agent_id', 'status']);
            $table->index(['state', 'district']);
        });

        Schema::create('centre_registration_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('centre_registration_id')->constrained('centre_registrations')->cascadeOnDelete();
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

        Schema::create('centre_registration_services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('centre_registration_id')->constrained('centre_registrations')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['centre_registration_id', 'service_id'], 'centre_registration_service_unique');
        });

        /*
        |----------------------------------------------------------------------
        | Field agent day tracking (check-in / check-out)
        |----------------------------------------------------------------------
        */
        Schema::create('field_agent_checkins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('field_agent_id')->constrained('field_agents')->cascadeOnDelete();
            $table->timestamp('check_in_at')->nullable();
            $table->timestamp('check_out_at')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->boolean('consent_given')->default(false);
            $table->string('status', 30)->default('open')->index();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['field_agent_id', 'check_in_at']);
        });

        /*
        |----------------------------------------------------------------------
        | Field agent follow-ups
        |----------------------------------------------------------------------
        */
        Schema::create('field_agent_followups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('field_agent_id')->constrained('field_agents')->cascadeOnDelete();
            $table->foreignId('centre_registration_id')->nullable()->constrained('centre_registrations')->nullOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->string('centre_name', 180);
            $table->string('contact_person', 180)->nullable();
            $table->string('mobile', 20)->nullable();
            $table->string('purpose', 180);
            $table->date('follow_up_date')->index();
            $table->string('priority', 20)->default('normal')->index();
            $table->text('notes')->nullable();
            $table->enum('status', ['pending', 'completed', 'cancelled'])->default('pending')->index();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['field_agent_id', 'follow_up_date']);
        });

        /*
        |----------------------------------------------------------------------
        | Field agent leads
        |----------------------------------------------------------------------
        */
        Schema::create('field_agent_leads', function (Blueprint $table) {
            $table->id();
            $table->string('lead_id', 40)->unique();
            $table->foreignId('field_agent_id')->constrained('field_agents')->cascadeOnDelete();
            $table->foreignId('centre_registration_id')->nullable()->constrained('centre_registrations')->nullOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->string('customer_name', 180);
            $table->string('mobile', 20)->index();
            $table->string('service_category', 120)->nullable();
            $table->string('service_name', 180)->nullable();
            $table->string('application_status', 60)->default('new')->index();
            $table->date('follow_up_date')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['field_agent_id', 'application_status']);
        });

        /*
        |----------------------------------------------------------------------
        | Field agent incentives (completely separate from the Rs 2,000)
        |----------------------------------------------------------------------
        */
        Schema::create('field_agent_incentive_configs', function (Blueprint $table) {
            $table->id();
            $table->string('incentive_type', 80)->index();
            $table->string('label', 160);
            $table->decimal('amount', 16, 2)->default(0);
            $table->string('state', 80)->nullable()->index();
            $table->string('district', 80)->nullable()->index();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('field_agent_incentives', function (Blueprint $table) {
            $table->id();
            $table->string('incentive_id', 40)->unique();
            $table->foreignId('field_agent_id')->constrained('field_agents')->cascadeOnDelete();
            $table->foreignId('centre_registration_id')->nullable()->constrained('centre_registrations')->nullOnDelete();
            $table->foreignId('incentive_config_id')->nullable()->constrained('field_agent_incentive_configs')->nullOnDelete();
            $table->string('incentive_type', 80)->index();
            $table->decimal('amount', 16, 2)->default(0);
            $table->enum('eligibility_status', ['eligible', 'ineligible'])->default('eligible')->index();
            $table->enum('approval_status', ['pending', 'approved', 'rejected', 'reversed', 'paid'])->default('pending')->index();
            $table->text('reason')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('transaction_date')->nullable();
            $table->timestamp('payment_date')->nullable();
            $table->foreignId('payout_id')->nullable();
            $table->timestamps();
            $table->index(['field_agent_id', 'approval_status']);
        });

        Schema::create('field_agent_payouts', function (Blueprint $table) {
            $table->id();
            $table->string('payout_id', 40)->unique();
            $table->foreignId('field_agent_id')->constrained('field_agents')->cascadeOnDelete();
            $table->decimal('amount', 16, 2);
            $table->string('payment_mode', 40)->default('bank_transfer');
            $table->string('transaction_reference', 120)->nullable()->index();
            $table->enum('status', ['pending', 'approved', 'paid', 'rejected'])->default('pending')->index();
            $table->date('payment_date')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
            $table->index(['field_agent_id', 'status']);
        });

        Schema::table('field_agent_incentives', function (Blueprint $table) {
            $table->foreign('payout_id')->references('id')->on('field_agent_payouts')->nullOnDelete();
        });

        /*
        |----------------------------------------------------------------------
        | Refunds of the onboarding application fee
        |----------------------------------------------------------------------
        */
        Schema::create('centre_registration_refunds', function (Blueprint $table) {
            $table->id();
            $table->string('refund_id', 40)->unique();
            $table->foreignId('centre_registration_id')->constrained('centre_registrations')->cascadeOnDelete();
            $table->foreignId('payment_order_id')->nullable();
            $table->decimal('amount', 16, 2);
            $table->string('method', 40)->default('original_payment_method');
            $table->string('gateway_refund_id', 120)->nullable()->index();
            $table->enum('status', ['pending', 'processing', 'refunded', 'failed'])->default('pending')->index();
            $table->text('reason')->nullable();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('processed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('requested_at')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });

        /*
        |----------------------------------------------------------------------
        | Payment orders / transactions gain a link to the centre application
        |----------------------------------------------------------------------
        */
        Schema::table('payment_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('payment_orders', 'centre_registration_id')) {
                $table->foreignId('centre_registration_id')->nullable()->constrained('centre_registrations')->nullOnDelete();
            }
        });

        Schema::table('payment_transactions', function (Blueprint $table) {
            if (! Schema::hasColumn('payment_transactions', 'centre_registration_id')) {
                $table->foreignId('centre_registration_id')->nullable()->constrained('centre_registrations')->nullOnDelete();
            }
        });

        /*
        |----------------------------------------------------------------------
        | Field agent profile extras
        |----------------------------------------------------------------------
        */
        Schema::table('field_agents', function (Blueprint $table) {
            if (! Schema::hasColumn('field_agents', 'reporting_manager_id')) {
                $table->foreignId('reporting_manager_id')->nullable()->constrained('employees')->nullOnDelete();
            }
            if (! Schema::hasColumn('field_agents', 'joining_date')) {
                $table->date('joining_date')->nullable();
            }
            if (! Schema::hasColumn('field_agents', 'kyc_status')) {
                $table->string('kyc_status', 40)->default('pending')->index();
            }
            if (! Schema::hasColumn('field_agents', 'profile_photo_path')) {
                $table->string('profile_photo_path')->nullable();
            }
            if (! Schema::hasColumn('field_agents', 'email')) {
                $table->string('email', 180)->nullable();
            }
            if (! Schema::hasColumn('field_agents', 'mobile')) {
                $table->string('mobile', 20)->nullable()->index();
            }
            if (! Schema::hasColumn('field_agents', 'address')) {
                $table->text('address')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('field_agents', function (Blueprint $table) {
            $table->dropColumn([
                'reporting_manager_id',
                'joining_date',
                'kyc_status',
                'profile_photo_path',
                'email',
                'mobile',
                'address',
            ]);
        });

        Schema::table('payment_transactions', function (Blueprint $table) {
            $table->dropForeign(['centre_registration_id']);
            $table->dropColumn('centre_registration_id');
        });

        Schema::table('payment_orders', function (Blueprint $table) {
            $table->dropForeign(['centre_registration_id']);
            $table->dropColumn('centre_registration_id');
        });

        Schema::dropIfExists('centre_registration_refunds');
        Schema::dropIfExists('field_agent_payouts');
        Schema::dropIfExists('field_agent_incentives');
        Schema::dropIfExists('field_agent_incentive_configs');
        Schema::dropIfExists('field_agent_leads');
        Schema::dropIfExists('field_agent_followups');
        Schema::dropIfExists('field_agent_checkins');
        Schema::dropIfExists('centre_registration_services');
        Schema::dropIfExists('centre_registration_documents');
        Schema::dropIfExists('centre_registrations');
        Schema::dropIfExists('centre_categories');
    }
};
