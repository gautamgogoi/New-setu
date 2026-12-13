<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loan_disbursements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->decimal('requested_amount', 14, 2)->default(0);
            $table->decimal('sanctioned_amount', 14, 2)->default(0);
            $table->decimal('actual_disbursed_amount', 14, 2)->default(0);
            $table->date('disbursement_date')->nullable();
            $table->string('bank_lender', 120)->nullable();
            $table->string('transaction_reference', 120)->nullable()->index();
            $table->string('proof_path')->nullable();
            $table->text('remarks')->nullable();
            $table->string('verification_status', 40)->default('pending')->index();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
            $table->unique(['application_id', 'transaction_reference'], 'loan_disbursements_ref_unique');
        });

        Schema::create('commission_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('commission_no')->unique();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('commission_configuration_id')->nullable()->constrained('commission_configurations')->nullOnDelete();
            $table->foreignId('loan_disbursement_id')->nullable()->constrained('loan_disbursements')->cascadeOnDelete();
            $table->string('beneficiary_type', 40);
            $table->unsignedBigInteger('beneficiary_id')->index();
            $table->decimal('base_amount', 16, 2)->default(0);
            $table->decimal('rate', 8, 3)->default(0);
            $table->decimal('amount', 16, 2)->default(0);
            $table->string('basis', 40)->default('percentage')->index();
            $table->string('status', 40)->default('ELIGIBLE')->index();
            $table->foreignId('credited_wallet_transaction_id')->nullable();
            $table->timestamp('credited_at')->nullable();
            $table->timestamps();
            $table->unique(['loan_disbursement_id', 'beneficiary_type', 'beneficiary_id'], 'commission_disbursement_unique');
        });

        Schema::create('commission_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_transaction_id')->constrained('commission_transactions')->cascadeOnDelete();
            $table->string('action', 40);
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('commission_reversals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_transaction_id')->constrained('commission_transactions')->cascadeOnDelete();
            $table->decimal('amount', 16, 2);
            $table->text('reason');
            $table->foreignId('reversed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 40)->default('pending')->index();
            $table->timestamps();
        });

        Schema::create('commission_distributions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_transaction_id')->constrained('commission_transactions')->cascadeOnDelete();
            $table->string('beneficiary_type', 40);
            $table->unsignedBigInteger('beneficiary_id')->index();
            $table->decimal('share_percent', 8, 3);
            $table->decimal('amount', 16, 2);
            $table->timestamps();
        });

        Schema::create('commission_payouts', function (Blueprint $table) {
            $table->id();
            $table->string('payout_no')->unique();
            $table->string('beneficiary_type', 40)->index();
            $table->unsignedBigInteger('beneficiary_id')->index();
            $table->foreignId('wallet_id')->constrained('wallets')->cascadeOnDelete();
            $table->decimal('amount', 16, 2);
            $table->string('bank_name')->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_ifsc', 20)->nullable();
            $table->string('status', 40)->default('requested')->index();
            $table->string('payment_reference', 120)->nullable();
            $table->text('remarks')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::create('payout_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_payout_id')->constrained('commission_payouts')->cascadeOnDelete();
            $table->foreignId('commission_transaction_id')->constrained('commission_transactions')->cascadeOnDelete();
            $table->decimal('amount', 16, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payout_items');
        Schema::dropIfExists('commission_payouts');
        Schema::dropIfExists('commission_distributions');
        Schema::dropIfExists('commission_reversals');
        Schema::dropIfExists('commission_approvals');
        Schema::dropIfExists('commission_transactions');
        Schema::dropIfExists('loan_disbursements');
    }
};
