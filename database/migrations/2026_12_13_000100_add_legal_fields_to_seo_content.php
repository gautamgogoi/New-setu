<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The legal publishing fields of the editorial content library.
 *
 * A legal page is an ordinary `seo_content` row with a few extra columns:
 *
 * - `category` places the page under one of the footer policy groups
 *   (`privacy`, `legal`, `payments`, `agreements`, `grievance`). A new
 *   policy therefore appears in the right footer column the moment it is
 *   published, with no website code change.
 * - `locale` holds the language of the page (`en`, `hi`, `as`). The same
 *   policy can be published in several languages.
 * - `effective_date` is the date the policy came into force.
 * - `footer_visible` decides whether the page is offered in the footer.
 * - `footer_order` is the position of the page inside its footer column.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('seo_content', function (Blueprint $table) {
            $table->string('category', 60)->nullable()->after('content_type')->index();
            $table->string('locale', 10)->default('en')->after('category')->index();
            $table->date('effective_date')->nullable()->after('locale');
            $table->boolean('footer_visible')->default(false)->after('effective_date')->index();
            $table->unsignedInteger('footer_order')->default(0)->after('footer_visible')->index();
        });
    }

    public function down(): void
    {
        Schema::table('seo_content', function (Blueprint $table) {
            $table->dropIndex(['category']);
            $table->dropIndex(['locale']);
            $table->dropIndex(['footer_visible']);
            $table->dropIndex(['footer_order']);
            $table->dropColumn([
                'category',
                'locale',
                'effective_date',
                'footer_visible',
                'footer_order',
            ]);
        });
    }
};
