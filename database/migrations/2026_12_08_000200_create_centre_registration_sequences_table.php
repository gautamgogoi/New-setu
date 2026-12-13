<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        /*
        |----------------------------------------------------------------------
        | Per-state registration id sequence (CTR-STATECODE-000001)
        |----------------------------------------------------------------------
        */
        Schema::create('centre_registration_sequences', function (Blueprint $table) {
            $table->id();
            $table->string('state_code', 10)->unique();
            $table->unsignedBigInteger('last_number')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('centre_registration_sequences');
    }
};
