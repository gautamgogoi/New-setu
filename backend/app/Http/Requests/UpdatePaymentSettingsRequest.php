<?php

namespace App\Http\Requests;

use App\Support\PaymentSettings;
use Illuminate\Validation\Rule;

class UpdatePaymentSettingsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'merchant_vpa' => ['sometimes', 'nullable', 'string', 'max:120', 'regex:/^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9._-]{2,64}$/'],
            'merchant_name' => ['sometimes', 'nullable', 'string', 'max:160'],
            'description' => ['sometimes', 'nullable', 'string', 'max:255'],
            'minimum_amount' => ['sometimes', 'required', 'numeric', 'min:1'],
            'maximum_amount' => ['sometimes', 'required', 'numeric', 'min:1', 'gte:minimum_amount'],
            'expiry_minutes' => ['sometimes', 'required', 'integer', 'min:1', 'max:1440'],
            'is_enabled' => ['sometimes', 'required', 'boolean'],
            'instructions' => ['sometimes', 'nullable', 'string', 'max:4000'],
            'reconciliation_window_days' => ['sometimes', 'required', 'integer', 'min:1', 'max:90'],
            'notification_feed_token' => ['sometimes', 'nullable', 'string', 'max:190'],
            'notification_feed_secret' => ['sometimes', 'nullable', 'string', 'max:190'],
            'allow_customer_utr' => ['sometimes', 'required', 'boolean'],
            'merchant_qr' => ['sometimes', 'nullable', 'file', 'mimes:png,jpg,jpeg,webp', 'max:4096'],
            'remove_merchant_qr' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'merchant_vpa.regex' => 'Enter a valid UPI ID, for example yourname@bank.',
            'maximum_amount.gte' => 'The maximum amount must be greater than or equal to the minimum amount.',
            'merchant_qr.mimes' => 'The merchant QR must be a PNG, JPG or WEBP image.',
            'merchant_qr.max' => 'The merchant QR image must be 4 MB or smaller.',
        ];
    }

    /**
     * Only allow settings that exist in the canonical definition list.
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $definitions = PaymentSettings::definitions();

            foreach (array_keys($this->all()) as $key) {
                if (in_array($key, ['merchant_qr', 'remove_merchant_qr', '_method', '_token'], true)) {
                    continue;
                }

                if (! array_key_exists(PaymentSettings::canonicalKey($key), $definitions)) {
                    $validator->errors()->add($key, 'This setting cannot be updated.');
                }
            }
        });
    }
}
