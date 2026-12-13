<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('icon', 60)->nullable();
            $table->text('description')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_category_id')->constrained('service_categories')->cascadeOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->text('eligibility')->nullable();
            $table->text('instructions')->nullable();
            $table->decimal('customer_price', 14, 2)->default(0);
            $table->decimal('partner_service_charge', 14, 2)->default(0);
            $table->unsignedInteger('default_duration_days')->nullable();
            $table->boolean('is_loan_service')->default(false)->index();
            $table->boolean('is_visible')->default(true)->index();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->string('name');
            $table->string('slug');
            $table->text('description')->nullable();
            $table->decimal('customer_price', 14, 2)->default(0);
            $table->decimal('partner_service_charge', 14, 2)->default(0);
            $table->foreignId('application_form_id')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->unique(['service_id', 'slug']);
        });

        Schema::create('service_pricing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->cascadeOnDelete();
            $table->string('pricing_type', 40)->default('fixed');
            $table->decimal('amount', 14, 2)->default(0);
            $table->decimal('partner_amount', 14, 2)->default(0);
            $table->char('currency', 3)->default('INR');
            $table->date('effective_from')->nullable();
            $table->date('effective_to')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('commission_configurations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->foreignId('service_id')->nullable()->constrained('services')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->cascadeOnDelete();
            $table->enum('basis', ['fixed', 'percentage', 'loan_disbursement'])->default('percentage');
            $table->decimal('amount', 14, 2)->default(0);
            $table->decimal('rate', 8, 3)->default(0);
            $table->decimal('cap_amount', 14, 2)->nullable();
            $table->boolean('requires_approval')->default(true);
            $table->date('effective_from')->nullable();
            $table->date('effective_to')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('commission_rule_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_configuration_id')->constrained('commission_configurations')->cascadeOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->json('snapshot');
            $table->boolean('is_active')->default(false);
            $table->timestamps();
        });

        Schema::create('commission_beneficiaries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commission_configuration_id')->constrained('commission_configurations')->cascadeOnDelete();
            $table->enum('beneficiary_type', ['partner', 'field_agent', 'distributor', 'master_distributor'])->index();
            $table->decimal('share_percent', 8, 3)->default(0);
            $table->unsignedInteger('tier')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commission_beneficiaries');
        Schema::dropIfExists('commission_rule_versions');
        Schema::dropIfExists('commission_configurations');
        Schema::dropIfExists('service_pricing');
        Schema::dropIfExists('products');
        Schema::dropIfExists('services');
        Schema::dropIfExists('service_categories');
    }
};
