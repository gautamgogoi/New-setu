<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PartnerAssignRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        return $user->hasPermission('partners.assign');
    }

    public function rules(): array
    {
        return [
            'field_agent_id' => ['nullable', 'integer', 'exists:field_agents,id'],
            'distributor_id' => ['nullable', 'integer', 'exists:distributors,id'],
            'master_distributor_id' => ['nullable', 'integer', 'exists:master_distributors,id'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if (! $this->filled('field_agent_id')
                && ! $this->filled('distributor_id')
                && ! $this->filled('master_distributor_id')) {
                $validator->errors()->add('field_agent_id', 'At least one of field_agent_id, distributor_id or master_distributor_id is required.');
            }
        });
    }
}
