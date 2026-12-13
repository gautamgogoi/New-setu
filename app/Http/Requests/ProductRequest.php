<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        if ($this->isMethod('post')) {
            return $user->hasPermission('services.create');
        }

        return $user->hasPermission('services.edit');
    }

    protected function mode(): string
    {
        return $this->isMethod('post') ? 'required' : 'sometimes';
    }

    public function rules(): array
    {
        $required = fn () => $this->mode();

        return [
            'service_id' => [$required(), 'integer', 'exists:services,id'],
            'name' => [$required(), 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:5000'],
            'customer_price' => ['nullable', 'numeric', 'min:0'],
            'partner_service_charge' => ['nullable', 'numeric', 'min:0'],
            'application_form_id' => ['nullable', 'integer', 'exists:application_forms,id'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'service_icon' => ['nullable', 'string', 'max:60'],
            'service_image' => ['nullable', 'string', 'max:255'],
            'is_published' => ['nullable', 'boolean'],
            'show_customer_charge' => ['nullable', 'boolean'],
            'show_partner_charge' => ['nullable', 'boolean'],
            'show_partner_commission' => ['nullable', 'boolean'],
            'show_commission_percentage' => ['nullable', 'boolean'],
            'show_commission_basis' => ['nullable', 'boolean'],
            'show_provider_name' => ['nullable', 'boolean'],
            'show_referral_code' => ['nullable', 'boolean'],
            'show_promotional_price' => ['nullable', 'boolean'],
            'show_service_type' => ['nullable', 'boolean'],
            'show_tags' => ['nullable', 'boolean'],
            'customer_charge_label' => ['nullable', 'string', 'max:80'],
            'partner_charge_label' => ['nullable', 'string', 'max:80'],
            'partner_commission_label' => ['nullable', 'string', 'max:80'],
            'commission_display_note' => ['nullable', 'string', 'max:190'],
            'commission_requires_verification' => ['nullable', 'boolean'],
        ];
    }
}
