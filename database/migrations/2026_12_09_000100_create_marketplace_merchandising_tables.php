<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Marketplace merchandising layer.
 *
 * Everything the Partner sees on a marketplace card — badges, prices,
 * commission copy, section ordering — is driven by rows in this schema so
 * that nothing about the catalogue is hardcoded in the frontend.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_providers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('website', 255)->nullable();
            $table->string('logo_path', 255)->nullable();
            $table->string('contact_email', 180)->nullable();
            $table->string('contact_phone', 20)->nullable();
            $table->text('terms')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('marketplace_tags', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code', 60)->unique();
            $table->text('description')->nullable();
            $table->string('icon', 60)->nullable();

            // Colours are admin controlled so a badge can be restyled without a
            // code change. Values are CSS colours (hex or named).
            $table->string('tag_colour', 40)->nullable();
            $table->string('background_colour', 40)->nullable();
            $table->string('text_colour', 40)->nullable();
            $table->string('border_colour', 40)->nullable();

            $table->string('display_style', 40)->default('small_badge')->index();
            $table->unsignedInteger('display_priority')->default(100)->index();

            $table->date('start_date')->nullable();
            $table->date('expiry_date')->nullable()->index();

            $table->boolean('is_active')->default(true)->index();

            // Visibility rules.
            $table->boolean('show_on_cards')->default(true);
            $table->boolean('show_on_details')->default(true);
            $table->boolean('show_on_dashboard')->default(false);
            $table->boolean('show_in_search')->default(true);
            $table->boolean('show_on_mobile')->default(true);
            $table->boolean('show_in_featured')->default(true);

            // Automation. `auto_new_days` automatically applies the tag for N
            // days after the subject is published. `manual_override` lets an
            // admin pin the tag on or off regardless of the date rules.
            $table->unsignedInteger('auto_new_days')->nullable();
            $table->boolean('manual_override')->default(false);
            $table->boolean('manual_enabled')->default(false);

            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        /*
         * Polymorphic assignment so a single tag can hang off a category, a
         * service or a product without three near-identical tables.
         */
        Schema::create('marketplace_tag_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('marketplace_tag_id')->constrained('marketplace_tags')->cascadeOnDelete();
            $table->string('taggable_type', 60)->index();
            $table->unsignedBigInteger('taggable_id')->index();
            $table->boolean('is_manual')->default(true);
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['marketplace_tag_id', 'taggable_type', 'taggable_id'], 'marketplace_tag_assignment_unique');
        });

        Schema::create('marketplace_sections', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('section_key', 60)->unique();
            $table->text('description')->nullable();
            $table->string('display_style', 40)->default('grid');
            $table->unsignedInteger('display_order')->default(0)->index();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('marketplace_section_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('marketplace_section_id')->constrained('marketplace_sections')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->cascadeOnDelete();
            $table->unsignedInteger('display_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(
                ['marketplace_section_id', 'service_id', 'product_id'],
                'marketplace_section_item_unique'
            );
        });

        Schema::create('promotional_banners', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('subtitle', 255)->nullable();
            $table->string('image_path', 255)->nullable();
            $table->string('link_url', 255)->nullable();
            $table->string('link_type', 40)->default('internal');
            $table->string('background_colour', 40)->nullable();
            $table->string('text_colour', 40)->nullable();
            $table->unsignedInteger('display_order')->default(0)->index();
            $table->date('start_date')->nullable();
            $table->date('expiry_date')->nullable()->index();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promotional_banners');
        Schema::dropIfExists('marketplace_section_items');
        Schema::dropIfExists('marketplace_sections');
        Schema::dropIfExists('marketplace_tag_assignments');
        Schema::dropIfExists('marketplace_tags');
        Schema::dropIfExists('service_providers');
    }
};
