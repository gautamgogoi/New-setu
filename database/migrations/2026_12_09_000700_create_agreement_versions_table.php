<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agreement_versions', function (Blueprint $table) {
            $table->id();
            $table->string('version', 40)->unique();
            $table->string('title');
            $table->text('content')->nullable();
            $table->string('summary', 500)->nullable();
            $table->date('effective_from')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // A partner may have accepted a version before this table existed, so
        // the link is added as a nullable column rather than a hard foreign
        // key on a freshly created relationship.
        Schema::table('partner_agreements', function (Blueprint $table) {
            $table->foreignId('agreement_version_id')
                ->nullable()
                ->after('partner_id')
                ->constrained('agreement_versions')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('partner_agreements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('agreement_version_id');
        });

        Schema::dropIfExists('agreement_versions');
    }
};
