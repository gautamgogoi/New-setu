<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void { Schema::create('document_vault_items',function(Blueprint $t){
  $t->id();$t->foreignId('application_id')->constrained('applications')->cascadeOnDelete();$t->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
  $t->string('folder_name',255)->index();$t->string('source_type',40)->index();$t->unsignedBigInteger('source_id')->nullable();$t->string('document_name',180);
  $t->string('file_name',255)->nullable();$t->string('file_path',1000)->nullable();$t->string('mime_type',120)->nullable();$t->unsignedBigInteger('size_bytes')->nullable();
  $t->string('status',30)->default('available')->index();$t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();$t->json('metadata')->nullable();$t->timestamps();
  $t->unique(['application_id','source_type','source_id'],'vault_application_source_unique');$t->index(['application_id','status']);
 });}
 public function down(): void {Schema::dropIfExists('document_vault_items');}
};
