<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('user_mailboxes')) {
            Schema::create('user_mailboxes', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
                $table->string('email_address', 254)->unique();
                $table->string('mailbox_resource_id', 120)->unique();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->index(['email_address', 'is_active']);
            });
        }

        if (! Schema::hasTable('mailbox_audit_logs')) {
            Schema::create('mailbox_audit_logs', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->string('mailbox_email', 254)->index();
                $table->string('event', 80)->index();
                $table->json('metadata')->nullable();
                $table->string('ip_address', 45)->nullable();
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mailbox_audit_logs');
        Schema::dropIfExists('user_mailboxes');
    }
};
