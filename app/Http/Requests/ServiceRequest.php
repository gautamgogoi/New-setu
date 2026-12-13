<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ServiceRequest extends FormRequest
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
            'name' => [$required(), 'string', 'max:150'],
            'service_category_id' => [$required(), 'integer', 'exists:service_categories,id'],
            'slug' => ['nullable', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:5000'],
            'eligibility' => ['nullable', 'string', 'max:5000'],
            'instructions' => ['nullable', 'string', 'max:5000'],
            'customer_price' => ['nullable', 'numeric', 'min:0'],
            'partner_service_charge' => ['nullable', 'numeric', 'min:0'],
            'default_duration_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'is_loan_service' => ['nullable', 'boolean'],
            'is_visible' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'service_type' => ['nullable', 'in:internal_application,external_referral,free_information,paid_service,lead_generation,document_download,enquiry_based,appointment_service'],
            'service_provider_id' => ['nullable', 'integer', 'exists:service_providers,id'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'service_icon' => ['nullable', 'string', 'max:60'],
            'service_image' => ['nullable', 'string', 'max:255'],
            'terms_conditions' => ['nullable', 'string', 'max:10000'],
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
