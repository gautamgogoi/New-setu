<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('employee_code')->unique();
            $table->string('department')->nullable()->index();
            $table->string('designation')->nullable();
            $table->string('state', 80)->nullable()->index();
            $table->string('district', 80)->nullable()->index();
            $table->foreignId('reporting_manager_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->date('joining_date')->nullable();
            $table->decimal('salary', 14, 2)->nullable();
            $table->enum('status', ['active', 'inactive', 'suspended'])->default('active')->index();
            $table->timestamps();
        });

        Schema::create('relationship_managers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('rm_code')->unique();
            $table->json('service_category_ids')->nullable();
            $table->json('states')->nullable();
            $table->json('districts')->nullable();
            $table->unsignedInteger('workload_limit')->default(50);
            $table->enum('status', ['active', 'inactive', 'suspended'])->default('active')->index();
            $table->timestamps();
        });

        Schema::create('field_agents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('agent_code')->unique();
            $table->string('assigned_area')->nullable();
            $table->string('state', 80)->nullable()->index();
            $table->string('district', 80)->nullable()->index();
            $table->foreignId('master_distributor_id')->nullable();
            $table->foreignId('distributor_id')->nullable();
            $table->decimal('incentive_earned', 14, 2)->default(0);
            $table->enum('status', ['active', 'inactive', 'suspended'])->default('active')->index();
            $table->timestamps();
        });

        Schema::create('master_distributors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('mobile', 20)->nullable()->index();
            $table->string('email')->nullable();
            $table->string('state', 80)->nullable()->index();
            $table->string('district', 80)->nullable()->index();
            $table->string('bank_name')->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_ifsc', 20)->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected', 'suspended'])->default('pending')->index();
            $table->timestamps();
        });

        Schema::create('distributors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('master_distributor_id')->nullable()->constrained('master_distributors')->nullOnDelete();
            $table->string('name');
            $table->string('mobile', 20)->nullable()->index();
            $table->string('email')->nullable();
            $table->string('state', 80)->nullable()->index();
            $table->string('district', 80)->nullable()->index();
            $table->string('bank_name')->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_ifsc', 20)->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected', 'suspended'])->default('pending')->index();
            $table->timestamps();
        });

        Schema::create('partners', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('partner_code')->unique();
            $table->string('centre_code')->nullable()->index();
            $table->string('business_name');
            $table->string('owner_name');
            $table->string('mobile', 20)->index();
            $table->string('alternate_mobile', 20)->nullable();
            $table->string('email')->nullable();
            $table->string('centre_type', 60)->index();
            $table->string('state', 80)->index();
            $table->string('district', 80)->index();
            $table->string('pincode', 10)->nullable();
            $table->text('address')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('bank_name')->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_account_name')->nullable();
            $table->string('bank_ifsc', 20)->nullable();
            $table->string('pan_number', 20)->nullable();
            $table->string('aadhaar_last4', 4)->nullable();
            $table->foreignId('field_agent_id')->nullable()->constrained('field_agents')->nullOnDelete();
            $table->foreignId('distributor_id')->nullable()->constrained('distributors')->nullOnDelete();
            $table->foreignId('master_distributor_id')->nullable()->constrained('master_distributors')->nullOnDelete();
            $table->string('kyc_status', 40)->default('pending')->index();
            $table->string('bank_status', 40)->default('pending')->index();
            $table->enum('status', ['pending', 'approved', 'rejected', 'suspended', 'inactive'])->default('pending')->index();
            $table->text('rejection_reason')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('centres', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->string('name');
            $table->string('type', 60);
            $table->string('state', 80)->index();
            $table->string('district', 80)->index();
            $table->text('address')->nullable();
            $table->string('pincode', 10)->nullable();
            $table->string('geo_lat', 30)->nullable();
            $table->string('geo_long', 30)->nullable();
            $table->unsignedTinyInteger('seats')->default(1);
            $table->boolean('is_primary')->default(false);
            $table->timestamps();
        });

        Schema::create('partner_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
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

        Schema::create('partner_agreements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->string('version', 40);
            $table->text('content')->nullable();
            $table->string('file_path')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamps();
        });

        Schema::create('network_assignments', function (Blueprint $table) {
            $table->id();
            $table->string('member_type', 40)->index();
            $table->foreignId('member_id')->index();
            $table->string('parent_type', 40)->index();
            $table->foreignId('parent_id')->index();
            $table->timestamp('assigned_at');
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['member_type', 'member_id', 'parent_type', 'parent_id'], 'network_assignments_unique');
        });

        Schema::create('field_agent_visits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('field_agent_id')->constrained('field_agents')->cascadeOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->timestamp('check_in_at')->nullable();
            $table->timestamp('check_out_at')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->boolean('consent_given')->default(false);
            $table->text('report')->nullable();
            $table->string('status', 40)->default('submitted')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('field_agent_visits');
        Schema::dropIfExists('network_assignments');
        Schema::dropIfExists('partner_agreements');
        Schema::dropIfExists('partner_documents');
        Schema::dropIfExists('centres');
        Schema::dropIfExists('partners');
        Schema::dropIfExists('distributors');
        Schema::dropIfExists('master_distributors');
        Schema::dropIfExists('field_agents');
        Schema::dropIfExists('relationship_managers');
        Schema::dropIfExists('employees');
    }
};
