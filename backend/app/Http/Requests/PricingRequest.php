<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PricingRequest extends FormRequest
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
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'pricing_type' => ['nullable', 'in:free,fixed,percentage,variable,customer_paid,partner_paid,provider_paid,quote_based,contact_for_price'],
            'amount' => [$required(), 'numeric', 'min:0'],
            'partner_amount' => ['nullable', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3'],
            'effective_from' => ['nullable', 'date'],
            'effective_to' => ['nullable', 'date', 'after_or_equal:effective_from'],
            'is_active' => ['nullable', 'boolean'],
            'platform_fee' => ['nullable', 'numeric', 'min:0'],
            'tax_percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'tax_amount' => ['nullable', 'numeric', 'min:0'],
            'provider_fee' => ['nullable', 'numeric', 'min:0'],
            'promotional_price' => ['nullable', 'numeric', 'min:0'],
            'minimum_amount' => ['nullable', 'numeric', 'min:0'],
            'maximum_amount' => ['nullable', 'numeric', 'min:0'],
            'quote_required' => ['nullable', 'boolean'],
            'contact_for_price' => ['nullable', 'boolean'],
            'charged_to' => ['nullable', 'in:customer,partner,provider'],
            'display_label' => ['nullable', 'string', 'max:80'],
        ];
    }
}
