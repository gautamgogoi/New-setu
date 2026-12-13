<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            // Who the service request communication is addressed to. Every
            // submitted service request must confirm one of these.
            $table->string('communication_target', 20)->nullable()->after('remarks');
            $table->timestamp('communication_confirmed_at')->nullable()->after('communication_target');
            $table->text('communication_notes')->nullable()->after('communication_confirmed_at');
        });

        Schema::create('application_communications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->string('channel', 20)->index();
            $table->string('recipient_type', 20)->index();
            $table->string('recipient_name')->nullable();
            $table->string('destination')->nullable();
            $table->string('subject')->nullable();
            $table->text('body');
            $table->string('status', 40)->default('queued')->index();
            $table->string('provider', 60)->nullable();
            $table->string('provider_message_id')->nullable();
            $table->text('error')->nullable();
            $table->foreignId('sent_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->index(['application_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_communications');

        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn(['communication_target', 'communication_confirmed_at', 'communication_notes']);
        });
    }
};
