<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Commission rules can also be attached to a category or to a specific
 * partner, in addition to a service or a product.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('commission_configurations', function (Blueprint $table) {
            $table->foreignId('service_category_id')->nullable()->constrained('service_categories')->nullOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('commission_configurations', function (Blueprint $table) {
            $table->dropForeign(['service_category_id']);
            $table->dropForeign(['partner_id']);
            $table->dropColumn(['service_category_id', 'partner_id']);
        });
    }
};
