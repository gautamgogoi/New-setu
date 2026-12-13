<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class UpdateBlogRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'alpha_dash', Rule::unique('blog_posts', 'slug')->ignore($this->route('id'))],
            'excerpt' => ['nullable', 'string', 'max:2000'],
            'content' => ['sometimes', 'string'],
            'blog_category_id' => ['nullable', 'integer', 'exists:blog_categories,id'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:512'],
            'focus_keyword' => ['nullable', 'string', 'max:120'],
            'canonical_url' => ['nullable', 'url', 'max:255'],
            'local_seo' => ['nullable', 'array'],
            'local_seo.meta_title' => ['nullable', 'string', 'max:255'],
            'local_seo.meta_description' => ['nullable', 'string', 'max:512'],
            'local_seo.keywords' => ['nullable'],
            'local_seo.city' => ['nullable', 'string', 'max:120'],
            'local_seo.state' => ['nullable', 'string', 'max:120'],
            'local_seo.service_slug' => ['nullable', 'string', 'max:160'],
            'global_seo' => ['nullable', 'array'],
            'global_seo.meta_title' => ['nullable', 'string', 'max:255'],
            'global_seo.meta_description' => ['nullable', 'string', 'max:512'],
            'global_seo.keywords' => ['nullable'],
            'global_seo.canonical_url' => ['nullable', 'url', 'max:255'],
            'global_seo.og_title' => ['nullable', 'string', 'max:255'],
            'global_seo.og_description' => ['nullable', 'string', 'max:512'],
            'global_seo.og_type' => ['nullable', 'string', 'max:60'],
            'global_seo.twitter_card' => ['nullable', 'string', 'max:60'],
            'global_seo.robots' => ['nullable', 'string', 'max:60'],
            'status' => ['nullable', Rule::in(['draft', 'scheduled', 'published', 'unpublished'])],
            'featured_image' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ];
    }
}
