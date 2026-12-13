<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The SEO content tables.
 *
 * `seo_locations` is the admin managed location page manager. A location row
 * is either a genuine office, a genuine service location, or a service area
 * that is served remotely or through the partner network — the `kind` column
 * keeps those apart so a service area page can never be read as a claim of a
 * physical branch.
 *
 * `seo_content` holds the editorial pages that are not services, such as the
 * partner recruitment pages and the location landing pages that are not tied
 * to one city.
 *
 * `seo_faqs` is the central FAQ library, linkable to a service, a category or
 * a location.
 *
 * The remaining tables cover internal linking, per page schema overrides, the
 * audit log and the business information that feeds the LocalBusiness and
 * Organization structured data.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('seo_business_profiles', function (Blueprint $table) {
            $table->id();
            $table->string('official_name', 190);
            $table->string('brand_name', 120)->nullable();
            $table->string('parent_company', 190)->nullable();
            $table->string('registered_address', 255)->nullable();
            $table->string('office_address', 255)->nullable();
            $table->string('city', 120)->nullable();
            $table->string('district', 120)->nullable();
            $table->string('state', 120)->nullable();
            $table->string('pincode', 20)->nullable();
            $table->string('country', 80)->default('India');
            $table->string('phone', 40)->nullable();
            $table->string('whatsapp', 40)->nullable();
            $table->string('support_email', 190)->nullable();
            $table->string('website', 255)->nullable();
            $table->string('google_business_profile_url', 255)->nullable();
            $table->string('google_maps_url', 255)->nullable();
            $table->string('logo_path', 255)->nullable();
            $table->text('opening_hours')->nullable();
            $table->text('business_description')->nullable();
            $table->string('latitude', 20)->nullable();
            $table->string('longitude', 20)->nullable();
            $table->boolean('is_primary')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('seo_service_areas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seo_business_profile_id')->constrained('seo_business_profiles')->cascadeOnDelete();
            $table->string('name', 160);
            $table->string('kind', 40)->default('service_area')->index();
            $table->string('state', 120)->nullable();
            $table->string('district', 120)->nullable();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('seo_locations', function (Blueprint $table) {
            $table->id();

            // state | district | city | town | service_area
            $table->string('kind', 40)->default('city')->index();
            $table->string('name', 160);
            $table->string('slug', 190)->unique();
            $table->foreignId('parent_id')->nullable()->constrained('seo_locations')->nullOnDelete();
            $table->string('state', 120)->nullable();
            $table->string('district', 120)->nullable();
            $table->string('path', 255)->nullable()->index();

            $table->text('description')->nullable();
            $table->longText('content')->nullable();

            // The services genuinely available in this location.
            $table->text('services')->nullable();

            // How the service is delivered here: in_person | remote | partner_network
            $table->string('service_mode', 40)->default('partner_network')->index();
            $table->text('availability_note')->nullable();
            $table->text('contact_note')->nullable();

            $table->string('meta_title', 255)->nullable();
            $table->text('meta_description')->nullable();
            $table->string('canonical_url', 255)->nullable();
            $table->string('og_image', 255)->nullable();
            $table->string('focus_keyword', 160)->nullable();

            // Only a genuine office may be published as a physical location.
            $table->boolean('is_physical_office')->default(false);
            $table->string('latitude', 20)->nullable();
            $table->string('longitude', 20)->nullable();
            $table->string('phone', 40)->nullable();

            $table->string('status', 20)->default('draft')->index();
            $table->timestamp('published_at')->nullable();
            $table->unsignedInteger('sort_order')->default(0)->index();
            $table->timestamps();
        });

        Schema::create('seo_content', function (Blueprint $table) {
            $table->id();

            // The kind of editorial page, e.g. partner_recruitment or guide.
            $table->string('content_type', 60)->default('page')->index();
            $table->string('slug', 190)->unique();
            $table->string('title', 255);
            $table->text('excerpt')->nullable();
            $table->longText('body')->nullable();
            $table->string('path', 255)->nullable()->index();

            $table->string('meta_title', 255)->nullable();
            $table->text('meta_description')->nullable();
            $table->string('focus_keyword', 160)->nullable();
            $table->string('canonical_url', 255)->nullable();
            $table->string('og_image', 255)->nullable();
            $table->string('schema_type', 60)->nullable();

            $table->string('status', 20)->default('draft')->index();
            $table->timestamp('published_at')->nullable();
            $table->timestamp('updated_display_at')->nullable();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('seo_faqs', function (Blueprint $table) {
            $table->id();
            $table->string('question', 255);
            $table->text('answer');
            $table->string('category', 80)->default('general')->index();
            $table->string('slug', 190)->nullable();

            $table->foreignId('service_id')->nullable()->constrained('services')->nullOnDelete();
            $table->foreignId('service_category_id')->nullable()->constrained('service_categories')->nullOnDelete();
            $table->foreignId('seo_location_id')->nullable()->constrained('seo_locations')->nullOnDelete();

            $table->boolean('is_published')->default(true)->index();
            $table->unsignedInteger('display_order')->default(0)->index();
            $table->timestamps();
        });

        Schema::create('seo_internal_links', function (Blueprint $table) {
            $table->id();
            $table->string('source_path', 255)->index();
            $table->string('target_path', 255)->index();
            $table->string('anchor_text', 190)->nullable();
            $table->string('placement', 60)->default('contextual');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();

            $table->unique(['source_path', 'target_path'], 'seo_internal_link_unique');
        });

        Schema::create('seo_schema_settings', function (Blueprint $table) {
            $table->id();
            $table->string('schema_type', 80)->index();
            $table->string('page_type', 40)->default('page');
            $table->unsignedBigInteger('entity_id')->nullable()->index();
            $table->boolean('is_enabled')->default(true);
            $table->text('settings')->nullable();
            $table->timestamps();

            $table->unique(['schema_type', 'page_type', 'entity_id'], 'seo_schema_setting_unique');
        });

        Schema::create('seo_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->string('page_type', 40)->default('page')->index();
            $table->unsignedBigInteger('entity_id')->nullable()->index();
            $table->string('path', 255)->nullable()->index();

            // missing_title | duplicate_title | missing_description | ...
            $table->string('issue', 80)->index();
            $table->string('severity', 20)->default('warning')->index();
            $table->text('message')->nullable();
            $table->text('context')->nullable();

            $table->boolean('is_resolved')->default(false)->index();
            $table->timestamp('resolved_at')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('detected_at')->nullable();
            $table->timestamps();
        });

        Schema::create('seo_social_profiles', function (Blueprint $table) {
            $table->id();
            $table->string('network', 60);
            $table->string('url', 255);
            $table->string('label', 120)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('sort_order')->default(0)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seo_social_profiles');
        Schema::dropIfExists('seo_audit_logs');
        Schema::dropIfExists('seo_schema_settings');
        Schema::dropIfExists('seo_internal_links');
        Schema::dropIfExists('seo_faqs');
        Schema::dropIfExists('seo_content');
        Schema::dropIfExists('seo_locations');
        Schema::dropIfExists('seo_service_areas');
        Schema::dropIfExists('seo_business_profiles');
    }
};
