<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Service extends Model
{
    use HasFactory;

    protected $table = 'services';

    protected $guarded = [];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'published_at' => 'datetime',
        'is_loan_service' => 'boolean',
        'is_visible' => 'boolean',
        'is_active' => 'boolean',
        'is_published' => 'boolean',
        'show_customer_charge' => 'boolean',
        'show_partner_charge' => 'boolean',
        'show_partner_commission' => 'boolean',
        'show_commission_percentage' => 'boolean',
        'show_commission_basis' => 'boolean',
        'show_provider_name' => 'boolean',
        'show_referral_code' => 'boolean',
        'show_promotional_price' => 'boolean',
        'show_service_type' => 'boolean',
        'show_tags' => 'boolean',
        'commission_requires_verification' => 'boolean',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(ServiceCategory::class, 'service_category_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function pricing(): HasMany
    {
        return $this->hasMany(ServicePricing::class);
    }

    public function documentRules(): HasMany
    {
        return $this->hasMany(DocumentRule::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function forms(): HasMany
    {
        return $this->hasMany(ApplicationForm::class);
    }

    public function commissionConfigurations(): HasMany
    {
        return $this->hasMany(CommissionConfiguration::class);
    }

    public function serviceProvider(): BelongsTo
    {
        return $this->belongsTo(ServiceProvider::class, 'service_provider_id');
    }

    public function referralSettings(): HasMany
    {
        return $this->hasMany(ServiceReferralSetting::class);
    }

    public function tagAssignments(): HasMany
    {
        return $this->hasMany(MarketplaceTagAssignment::class, 'taggable_id')
            ->where('taggable_type', 'service');
    }

    public function visibilityRules(): HasMany
    {
        return $this->hasMany(ServiceVisibilityRule::class);
    }

    public function configurationVersions(): HasMany
    {
        return $this->hasMany(ServiceConfigurationVersion::class);
    }

    public function subCategories(): HasMany
    {
        return $this->hasMany(ServiceCategory::class, 'parent_id');
    }
}
