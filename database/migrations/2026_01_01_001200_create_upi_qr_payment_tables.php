<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payment_orders', function (Blueprint $table) {
            $table->unsignedBigInteger('wallet_id')->nullable()->change();
            $table->string('payment_method', 40)->default('gateway')->index();
            $table->string('purpose', 60)->default('other')->index();
            $table->string('upi_vpa', 120)->nullable();
            $table->string('upi_reference_no', 60)->nullable()->index();
            $table->string('customer_name', 160)->nullable();
            $table->string('customer_mobile', 20)->nullable()->index();
            $table->unsignedBigInteger('customer_id')->nullable()->index();
            $table->unsignedBigInteger('partner_id')->nullable()->index();
            $table->text('description')->nullable();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->string('utr', 80)->nullable()->index();
            $table->string('receipt_no', 60)->nullable()->unique();
            $table->string('access_token', 64)->nullable()->unique();
        });

        Schema::table('payment_transactions', function (Blueprint $table) {
            $table->string('payment_method', 40)->default('gateway')->index();
            $table->string('bank_statement_transaction_id', 80)->nullable()->index();
            $table->string('utr', 80)->nullable()->index();
            $table->string('verified_source', 60)->nullable()->index();
            $table->string('receipt_no', 60)->nullable()->unique();
            $table->timestamp('verified_at')->nullable();
            $table->string('reconciliation_status', 40)->default('pending')->index();
            $table->text('failure_reason')->nullable();
        });

        Schema::create('payment_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 120)->unique();
            $table->string('group', 60)->default('upi')->index();
            $table->string('label', 160);
            $table->text('value')->nullable();
            $table->string('type', 30)->default('string');
            $table->boolean('is_secret')->default(false);
            $table->boolean('is_public')->default(false);
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('payment_references', function (Blueprint $table) {
            $table->id();
            $table->string('reference_no', 60)->unique();
            $table->unsignedBigInteger('payment_order_id')->nullable()->index();
            $table->string('reference_type', 40)->default('upi_qr')->index();
            $table->unsignedInteger('sequence')->default(0);
            $table->decimal('amount', 14, 2)->default(0);
            $table->string('status', 40)->default('issued')->index();
            $table->timestamp('expires_at')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
            $table->index(['reference_type', 'status']);
        });

        Schema::create('payment_qr_codes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_order_id')->nullable()->constrained('payment_orders')->cascadeOnDelete();
            $table->string('reference_no', 60)->index();
            $table->string('qr_type', 40)->default('upi_dynamic')->index();
            $table->text('payload');
            $table->longText('svg_content')->nullable();
            $table->string('image_path')->nullable();
            $table->decimal('amount', 14, 2);
            $table->string('merchant_name', 160);
            $table->string('upi_vpa', 120);
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamp('generated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('bank_statement_imports', function (Blueprint $table) {
            $table->id();
            $table->string('import_no', 60)->unique();
            $table->string('file_name', 255);
            $table->string('file_path', 255);
            $table->unsignedBigInteger('file_size')->default(0);
            $table->string('file_hash', 64)->nullable()->index();
            $table->string('status', 40)->default('pending')->index();
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('imported_rows')->default(0);
            $table->unsignedInteger('matched_rows')->default(0);
            $table->unsignedInteger('unmatched_rows')->default(0);
            $table->unsignedInteger('duplicate_rows')->default(0);
            $table->text('error_message')->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('bank_statement_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bank_statement_import_id')->nullable()->constrained('bank_statement_imports')->cascadeOnDelete();
            $table->string('utr', 80)->unique();
            $table->date('transaction_date')->nullable()->index();
            $table->date('value_date')->nullable();
            $table->decimal('amount', 14, 2);
            $table->string('direction', 20)->default('credit')->index();
            $table->text('description')->nullable();
            $table->string('reference_no', 120)->nullable()->index();
            $table->string('payer_name', 160)->nullable();
            $table->string('payer_account', 80)->nullable();
            $table->string('bank_name', 120)->nullable();
            $table->json('raw_row')->nullable();
            $table->string('status', 40)->default('unmatched')->index();
            $table->unsignedBigInteger('matched_payment_order_id')->nullable()->index();
            $table->unsignedBigInteger('matched_payment_transaction_id')->nullable()->index();
            $table->string('match_method', 60)->nullable();
            $table->text('failure_reason')->nullable();
            $table->timestamp('matched_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'amount']);
        });

        Schema::create('payment_reconciliation_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('payment_order_id')->nullable()->index();
            $table->unsignedBigInteger('bank_statement_transaction_id')->nullable()->index();
            $table->unsignedBigInteger('payment_transaction_id')->nullable()->index();
            $table->string('action', 60)->index();
            $table->string('status', 40)->default('success')->index();
            $table->text('message')->nullable();
            $table->json('meta')->nullable();
            $table->string('actor_type', 40)->default('system')->index();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->timestamps();
            $table->index(['payment_order_id', 'action']);
        });

        Schema::create('payment_webhook_logs', function (Blueprint $table) {
            $table->id();
            $table->string('provider', 60)->default('unknown')->index();
            $table->string('event_id', 160)->unique();
            $table->string('event_type', 80)->nullable();
            $table->string('signature', 255)->nullable();
            $table->boolean('signature_verified')->default(false);
            $table->longText('payload')->nullable();
            $table->string('status', 40)->default('received')->index();
            $table->text('error_message')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('payment_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('action', 80)->index();
            $table->string('subject_type', 80);
            $table->unsignedBigInteger('subject_id')->nullable()->index();
            $table->string('description', 255)->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->string('ip_address', 60)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_audit_logs');
        Schema::dropIfExists('payment_webhook_logs');
        Schema::dropIfExists('payment_reconciliation_logs');
        Schema::dropIfExists('bank_statement_transactions');
        Schema::dropIfExists('bank_statement_imports');
        Schema::dropIfExists('payment_qr_codes');
        Schema::dropIfExists('payment_references');
        Schema::dropIfExists('payment_settings');

        Schema::table('payment_transactions', function (Blueprint $table) {
            $table->dropIndex(['payment_method']);
            $table->dropIndex(['bank_statement_transaction_id']);
            $table->dropIndex(['utr']);
            $table->dropIndex(['verified_source']);
            $table->dropIndex(['reconciliation_status']);
            $table->dropUnique(['receipt_no']);
            $table->dropColumn([
                'payment_method',
                'bank_statement_transaction_id',
                'utr',
                'verified_source',
                'receipt_no',
                'verified_at',
                'reconciliation_status',
                'failure_reason',
            ]);
        });

        Schema::table('payment_orders', function (Blueprint $table) {
            $table->dropIndex(['payment_method']);
            $table->dropIndex(['purpose']);
            $table->dropIndex(['upi_reference_no']);
            $table->dropIndex(['customer_mobile']);
            $table->dropIndex(['customer_id']);
            $table->dropIndex(['partner_id']);
            $table->dropIndex(['expires_at']);
            $table->dropIndex(['utr']);
            $table->dropUnique(['receipt_no']);
            $table->dropColumn([
                'payment_method',
                'purpose',
                'upi_vpa',
                'upi_reference_no',
                'customer_name',
                'customer_mobile',
                'customer_id',
                'partner_id',
                'description',
                'expires_at',
                'paid_at',
                'verified_at',
                'utr',
                'receipt_no',
                'access_token',
            ]);
        });
    }
};
