<?php

namespace App\Http\Requests;

use App\Models\BlogBanner;
use Illuminate\Validation\Rule;

class UpdateBlogBannerRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'string', 'max:255'],
            'key' => ['nullable', 'string', 'max:80', 'alpha_dash', Rule::unique('blog_banners', 'key')->ignore($this->route('id'))],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'badge' => ['nullable', 'string', 'max:80'],
            'cta_label' => ['nullable', 'string', 'max:120'],
            'cta_url' => ['sometimes', 'string', 'max:255'],
            'placement' => ['nullable', Rule::in(BlogBanner::PLACEMENTS)],
            'service_category_id' => ['nullable', 'integer', 'exists:service_categories,id'],
            'theme' => ['nullable', Rule::in(BlogBanner::THEMES)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ];
    }
}
