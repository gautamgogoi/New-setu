<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('application_document_requests')) {
            return;
        }

        Schema::create('application_document_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('requested_from', 30)->default('customer');
            $table->string('document_name', 180);
            $table->text('instructions')->nullable();
            $table->string('status', 30)->default('requested')->index();
            $table->foreignId('uploaded_document_id')->nullable()->constrained('application_documents')->nullOnDelete();
            $table->timestamp('requested_at')->useCurrent();
            $table->timestamp('fulfilled_at')->nullable();
            $table->timestamps();
            $table->index(['application_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_document_requests');
    }
};
