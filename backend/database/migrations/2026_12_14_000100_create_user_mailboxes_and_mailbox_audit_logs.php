<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void {
  Schema::create('user_mailboxes',function(Blueprint $t){$t->id();$t->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();$t->string('email_address',254)->unique();$t->string('mailbox_resource_id',120)->unique();$t->boolean('is_active')->default(true);$t->timestamps();$t->index(['email_address','is_active']);});
  Schema::create('mailbox_audit_logs',function(Blueprint $t){$t->id();$t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();$t->string('mailbox_email',254)->index();$t->string('event',80)->index();$t->json('metadata')->nullable();$t->string('ip_address',45)->nullable();$t->timestamp('created_at')->useCurrent()->index();});
 }
 public function down(): void {Schema::dropIfExists('mailbox_audit_logs');Schema::dropIfExists('user_mailboxes');}
};
