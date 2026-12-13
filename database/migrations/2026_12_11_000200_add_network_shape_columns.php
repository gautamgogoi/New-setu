<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The network shape columns.
 *
 * `partners.partner_type` records how a Retail Partner joined the network:
 * DIRECT (onboarded by a Master Distributor) or DISTRIBUTOR_ASSIGNED
 * (onboarded by a Distributor inside a Master Distributor's network). The
 * two are never mixed, and the column keeps them apart even when the
 * partner row is read outside the network screen.
 *
 * `distributors.distributor_code` and `master_distributors.master_distributor_code`
 * give each account the stable identifier shown in the panel and in the
 * onboarding reference.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('partners', function (Blueprint $table) {
            // DIRECT | DISTRIBUTOR_ASSIGNED
            $table->string('partner_type', 40)->default('DISTRIBUTOR_ASSIGNED')->index();
            $table->string('registration_source', 60)->nullable()->index();
        });

        Schema::table('distributors', function (Blueprint $table) {
            $table->string('distributor_code', 60)->nullable()->unique();
            $table->string('business_name', 190)->nullable();
            $table->string('owner_name', 150)->nullable();
            $table->string('pincode', 10)->nullable();
            $table->text('address')->nullable();
            $table->string('business_type', 80)->nullable();
            $table->string('pan_number', 20)->nullable();
            $table->string('bank_account_name', 120)->nullable();
            $table->string('kyc_status', 40)->default('pending')->index();
            $table->string('bank_status', 40)->default('pending')->index();
            $table->string('registration_source', 60)->nullable()->index();
        });

        Schema::table('master_distributors', function (Blueprint $table) {
            $table->string('master_distributor_code', 60)->nullable()->unique();
            $table->string('business_name', 190)->nullable();
            $table->string('owner_name', 150)->nullable();
            $table->string('pincode', 10)->nullable();
            $table->text('address')->nullable();
            $table->string('business_type', 80)->nullable();
            $table->string('pan_number', 20)->nullable();
            $table->string('bank_account_name', 120)->nullable();
            $table->string('kyc_status', 40)->default('pending')->index();
            $table->string('bank_status', 40)->default('pending')->index();
        });
    }

    public function down(): void
    {
        Schema::table('master_distributors', function (Blueprint $table) {
            $table->dropColumn([
                'master_distributor_code',
                'business_name',
                'owner_name',
                'pincode',
                'address',
                'business_type',
                'pan_number',
                'bank_account_name',
                'kyc_status',
                'bank_status',
            ]);
        });

        Schema::table('distributors', function (Blueprint $table) {
            $table->dropColumn([
                'distributor_code',
                'business_name',
                'owner_name',
                'pincode',
                'address',
                'business_type',
                'pan_number',
                'bank_account_name',
                'kyc_status',
                'bank_status',
                'registration_source',
            ]);
        });

        Schema::table('partners', function (Blueprint $table) {
            $table->dropColumn(['partner_type', 'registration_source']);
        });
    }
};
