<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PartnerRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        if ($this->isMethod('post')) {
            return $user->hasPermission('partners.create');
        }

        return $user->hasPermission('partners.edit') || $user->hasRole('retail_partner');
    }

    protected function mode(): string
    {
        return $this->isMethod('post') ? 'required' : 'sometimes';
    }

    public function rules(): array
    {
        $required = fn () => $this->mode();

        return [
            'business_name' => [$required(), 'string', 'max:150'],
            'owner_name' => [$required(), 'string', 'max:120'],
            'mobile' => [$required(), 'string', 'max:20'],
            'alternate_mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:180'],
            'centre_type' => [$required(), 'string', 'max:60'],
            'state' => [$required(), 'string', 'max:80'],
            'district' => [$required(), 'string', 'max:80'],
            'pincode' => ['nullable', 'string', 'max:10'],
            'address' => ['nullable', 'string', 'max:2000'],
            'pan_number' => ['nullable', 'string', 'max:20'],
            'aadhaar_last4' => ['nullable', 'string', 'size:4'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'bank_account_name' => ['nullable', 'string', 'max:120'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'field_agent_id' => ['nullable', 'integer', 'exists:field_agents,id'],
            'distributor_id' => ['nullable', 'integer', 'exists:distributors,id'],
            'master_distributor_id' => ['nullable', 'integer', 'exists:master_distributors,id'],
            'documents' => ['nullable', 'array', 'max:20'],
            'documents.*' => ['nullable'],
            'documents.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,doc,docx,xls,xlsx', 'max:5120'],
            'documents.*.doc_type' => ['nullable', 'string', 'max:60'],
        ];
    }
}
