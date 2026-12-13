<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The core SEO tables.
 *
 * `seo_metadata` holds the per page metadata for every public page the site
 * publishes — static pages, service detail pages, category pages, location
 * pages and blog articles all point at one row through `page_type` and
 * `entity_id`, so an admin edits metadata in one place regardless of where
 * the page lives.
 *
 * `seo_keywords` is the keyword research library. `seo_keyword_mappings`
 * links a keyword to the page that targets it, which is what prevents two
 * pages from competing for the same search intent.
 *
 * `seo_redirects` is the 301 table used when a URL changes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('seo_metadata', function (Blueprint $table) {
            $table->id();

            // page | service | category | location | blog
            $table->string('page_type', 40)->default('page')->index();

            // The id of the service/category/location/blog row this belongs to.
            $table->unsignedBigInteger('entity_id')->nullable()->index();

            // The public path the metadata applies to, e.g. /services/gst-registration.
            $table->string('path', 255)->index();

            $table->string('title', 255);
            $table->text('description');
            $table->string('focus_keyword', 160)->nullable();
            $table->text('secondary_keywords')->nullable();
            $table->string('slug', 255)->nullable();
            $table->string('canonical_url', 255)->nullable();

            $table->string('og_title', 255)->nullable();
            $table->text('og_description')->nullable();
            $table->string('og_image', 255)->nullable();
            $table->string('twitter_card', 40)->default('summary_large_image');

            // index | noindex
            $table->string('robots', 40)->default('index');
            $table->boolean('is_follow')->default(true);

            // The schema.org type used for the page's structured data.
            $table->string('schema_type', 60)->nullable();

            // draft | published
            $table->string('status', 20)->default('published')->index();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->unique(['page_type', 'entity_id'], 'seo_metadata_entity_unique');
        });

        Schema::create('seo_keywords', function (Blueprint $table) {
            $table->id();

            // brand | business | service | local | long_tail
            $table->string('category', 40)->default('long_tail')->index();
            $table->string('keyword', 191)->unique();
            $table->string('intent', 40)->default('informational')->index();

            // A relative search volume score, 0-100. Never presented as an
            // absolute search count.
            $table->unsignedTinyInteger('volume_score')->default(0);
            $table->unsignedTinyInteger('difficulty_score')->default(0);
            $table->text('notes')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('seo_keyword_mappings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seo_keyword_id')->constrained('seo_keywords')->cascadeOnDelete();
            $table->string('page_type', 40)->default('page')->index();
            $table->unsignedBigInteger('entity_id')->nullable()->index();
            $table->string('path', 255)->nullable();
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->unique(
                ['seo_keyword_id', 'page_type', 'entity_id'],
                'seo_keyword_mapping_unique'
            );
        });

        Schema::create('seo_redirects', function (Blueprint $table) {
            $table->id();
            $table->string('from_path', 255)->unique();
            $table->string('to_path', 255);
            $table->unsignedSmallInteger('status_code')->default(301);
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedBigInteger('hit_count')->default(0);
            $table->timestamp('last_hit_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('seo_settings', function (Blueprint $table) {
            $table->id();
            $table->string('group', 60)->index();
            $table->string('key', 120)->unique();
            $table->text('value')->nullable();
            $table->string('type', 40)->default('string');
            $table->text('description')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seo_settings');
        Schema::dropIfExists('seo_redirects');
        Schema::dropIfExists('seo_keyword_mappings');
        Schema::dropIfExists('seo_keywords');
        Schema::dropIfExists('seo_metadata');
    }
};
