<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('relationship_managers', function (Blueprint $table) {
            $table->string('availability_status', 24)->default('available')->index();
            $table->timestamp('leave_starts_at')->nullable();
            $table->timestamp('leave_ends_at')->nullable();
            $table->foreignId('backup_rm_id')->nullable()->constrained('relationship_managers')->nullOnDelete();
            $table->text('availability_note')->nullable();
        });

        Schema::create('application_assignment_transfers', function (Blueprint $table) {
            $table->id();
            $table->uuid('batch_id')->nullable()->index();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('from_rm_id')->nullable()->constrained('relationship_managers')->nullOnDelete();
            $table->foreignId('to_rm_id')->nullable()->constrained('relationship_managers')->nullOnDelete();
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason', 1000);
            $table->string('transfer_type', 32)->default('manual');
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_assignment_transfers');
        Schema::table('relationship_managers', function (Blueprint $table) {
            $table->dropConstrainedForeignId('backup_rm_id');
            $table->dropColumn(['availability_status', 'leave_starts_at', 'leave_ends_at', 'availability_note']);
        });
    }
};
