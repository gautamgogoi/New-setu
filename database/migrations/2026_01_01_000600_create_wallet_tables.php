<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wallets', function (Blueprint $table) {
            $table->id();
            $table->string('owner_type', 40)->index();
            $table->unsignedBigInteger('owner_id')->index();
            $table->string('wallet_type', 30)->default('main')->index();
            $table->decimal('balance', 16, 2)->default(0);
            $table->decimal('total_recharged', 16, 2)->default(0);
            $table->decimal('total_deducted', 16, 2)->default(0);
            $table->decimal('total_credited_commission', 16, 2)->default(0);
            $table->decimal('total_paid', 16, 2)->default(0);
            $table->string('status', 30)->default('active')->index();
            $table->timestamps();
            $table->unique(['owner_type', 'owner_id', 'wallet_type'], 'wallets_owner_unique');
        });

        Schema::create('wallet_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('wallet_id')->constrained('wallets')->cascadeOnDelete();
            $table->string('transaction_no')->unique();
            $table->enum('direction', ['credit', 'debit'])->index();
            $table->string('type', 40)->index();
            $table->decimal('amount', 16, 2);
            $table->decimal('balance_after', 16, 2);
            $table->string('reference_type', 40)->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->text('description')->nullable();
            $table->string('status', 30)->default('completed')->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('payment_orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_no')->unique();
            $table->foreignId('wallet_id')->constrained('wallets')->cascadeOnDelete();
            $table->decimal('amount', 14, 2);
            $table->char('currency', 3)->default('INR');
            $table->string('gateway', 40)->default('razorpay');
            $table->string('gateway_order_id', 80)->nullable()->index();
            $table->string('status', 40)->default('created')->index();
            $table->timestamps();
        });

        Schema::create('payment_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_order_id')->constrained('payment_orders')->cascadeOnDelete();
            $table->string('gateway_payment_id', 100)->nullable()->index();
            $table->string('gateway_signature', 255)->nullable();
            $table->decimal('amount', 14, 2);
            $table->string('method', 40)->nullable();
            $table->string('status', 40)->default('created')->index();
            $table->boolean('is_idempotent_processed')->default(false);
            $table->timestamps();
        });

        Schema::create('payment_webhooks', function (Blueprint $table) {
            $table->id();
            $table->string('event_id')->unique();
            $table->string('event_type', 80)->nullable();
            $table->string('gateway', 40)->default('razorpay');
            $table->text('payload')->nullable();
            $table->string('status', 40)->default('received')->index();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('wallet_transaction_id')->constrained('wallet_transactions')->cascadeOnDelete();
            $table->string('refund_no')->unique();
            $table->decimal('amount', 14, 2);
            $table->text('reason')->nullable();
            $table->string('status', 40)->default('pending')->index();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('reconciliation_records', function (Blueprint $table) {
            $table->id();
            $table->string('period', 40)->index();
            $table->decimal('gateway_total', 16, 2)->default(0);
            $table->decimal('ledger_total', 16, 2)->default(0);
            $table->decimal('difference', 16, 2)->default(0);
            $table->string('status', 40)->default('unreconciled')->index();
            $table->timestamp('reconciled_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reconciliation_records');
        Schema::dropIfExists('refunds');
        Schema::dropIfExists('payment_webhooks');
        Schema::dropIfExists('payment_transactions');
        Schema::dropIfExists('payment_orders');
        Schema::dropIfExists('wallet_transactions');
        Schema::dropIfExists('wallets');
    }
};
