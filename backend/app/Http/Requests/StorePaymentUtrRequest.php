<?php

namespace App\Http\Requests;

class StorePaymentUtrRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'utr' => ['required', 'string', 'min:6', 'max:80', 'regex:/^[A-Za-z0-9]+$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'utr.required' => 'Please enter the UTR / transaction reference from your UPI app.',
            'utr.regex' => 'The UTR should contain only letters and numbers.',
            'utr.min' => 'That UTR looks too short. Please copy the full reference.',
        ];
    }
}
