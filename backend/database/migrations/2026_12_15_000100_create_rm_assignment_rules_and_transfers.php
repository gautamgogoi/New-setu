<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rm_assignment_rules', function (Blueprint $table) {
            $table->id();
            $table->string('scope_type', 20);
            $table->unsignedBigInteger('scope_id');
            $table->foreignId('relationship_manager_id')->constrained('relationship_managers')->cascadeOnDelete();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['scope_type', 'scope_id'], 'rm_assignment_rules_scope_unique');
            $table->index(['scope_type', 'scope_id', 'is_active']);
        });

        Schema::create('application_rm_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('from_rm_id')->nullable()->constrained('relationship_managers')->nullOnDelete();
            $table->foreignId('to_rm_id')->constrained('relationship_managers')->cascadeOnDelete();
            $table->foreignId('transferred_by')->constrained('users')->cascadeOnDelete();
            $table->string('reason', 1000);
            $table->timestamps();
            $table->index(['application_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_rm_transfers');
        Schema::dropIfExists('rm_assignment_rules');
    }
};
