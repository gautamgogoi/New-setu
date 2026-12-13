<?php

use App\Support\CodeGenerator;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Give every Master Distributor and every Distributor a business code.
 *
 * The codes were introduced together with the network shape columns, but the
 * rows that already existed kept a NULL code, so the panels showed a dash
 * where the code should have been. This migration fills the gap and makes
 * the column mandatory from now on.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('master_distributors')->whereNull('master_distributor_code')->orWhere('master_distributor_code', '')
            ->orderBy('id')
            ->each(function ($row) {
                $code = CodeGenerator::next('master_distributors', 'master_distributor_code', 'SS-MD');

                DB::table('master_distributors')->where('id', $row->id)->update([
                    'master_distributor_code' => $code,
                ]);
            });

        DB::table('distributors')->whereNull('distributor_code')->orWhere('distributor_code', '')
            ->orderBy('id')
            ->each(function ($row) {
                $code = CodeGenerator::next('distributors', 'distributor_code', 'SS-DST');

                DB::table('distributors')->where('id', $row->id)->update([
                    'distributor_code' => $code,
                ]);
            });

        // The column is made mandatory with the schema builder so that the
        // migration also runs on SQLite, which the test suite uses. A raw
        // "ALTER TABLE ... MODIFY" statement is MySQL only and fails there.
        foreach (['master_distributors' => 'master_distributor_code', 'distributors' => 'distributor_code'] as $table => $column) {
            Schema::table($table, function (Blueprint $blueprint) use ($column) {
                $blueprint->string($column, 64)->nullable(false)->change();
            });
        }
    }

    public function down(): void
    {
        foreach (['master_distributors' => 'master_distributor_code', 'distributors' => 'distributor_code'] as $table => $column) {
            Schema::table($table, function (Blueprint $blueprint) use ($column) {
                $blueprint->string($column, 64)->nullable(true)->change();
            });
        }
    }
};
