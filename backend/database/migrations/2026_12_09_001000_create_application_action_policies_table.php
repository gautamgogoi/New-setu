<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The admin managed application action matrix.
 *
 * A row states which partner facing action is available for an application in
 * a given status, optionally narrowed to one service type. An empty string in
 * `status_code` or `service_type_code` means "applies to every status" or
 * "applies to every service type".
 *
 * The backend resolves the most specific row that matches, so an admin can
 * start from the seeded defaults and then override a single action for a
 * single service type without touching the rest of the matrix.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_action_policies', function (Blueprint $table) {
            $table->id();

            // The action identifier the frontend and the backend share.
            $table->string('action_key', 60)->index();

            // Human readable label shown on the button.
            $table->string('label', 120);

            // Empty string means "any status" / "any service type".
            $table->string('status_code', 40)->default('')->index();
            $table->string('service_type_code', 60)->default('')->index();

            // Whether the action is offered at all for this combination.
            $table->boolean('is_enabled')->default(true);

            // An extra permission the signed in user must hold.
            $table->string('requires_permission', 80)->nullable();

            // Which button group the action belongs to.
            $table->string('placement', 40)->default('menu');

            // Whether the action opens a confirmation step first.
            $table->boolean('requires_confirmation')->default(false);

            $table->unsignedInteger('sort_order')->default(0)->index();
            $table->timestamps();

            $table->unique(
                ['action_key', 'status_code', 'service_type_code'],
                'application_action_policy_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_action_policies');
    }
};
