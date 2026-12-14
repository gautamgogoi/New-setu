<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasTable('mail_provider_settings')) {
            Schema::create('mail_provider_settings', function (Blueprint $table): void {
                $table->id();
                $table->string('provider', 40)->unique();
                $table->longText('encrypted_token');
                $table->string('token_hint', 20)->nullable();
                $table->string('base_url', 255)->default('https://api.mail.hostinger.com');
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mail_provider_settings');
    }
};
