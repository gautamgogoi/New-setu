<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Publishing timestamps (used by the automatic NEW tag rule) and the
 * commission threshold that qualifies a service for a HIGH COMMISSION badge
 * without an explicit manual assignment.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->timestamp('published_at')->nullable()->index();
        });

        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('published_at')->nullable()->index();
        });

        Schema::table('marketplace_tags', function (Blueprint $table) {
            $table->decimal('commission_threshold_percent', 8, 3)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('marketplace_tags', function (Blueprint $table) {
            $table->dropColumn('commission_threshold_percent');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('published_at');
        });

        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('published_at');
        });
    }
};
