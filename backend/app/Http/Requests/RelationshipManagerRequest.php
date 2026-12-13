<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RelationshipManagerRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        if ($this->isMethod('post')) {
            return $user->hasPermission('rms.create');
        }

        return $user->hasPermission('rms.edit');
    }

    protected function mode(): string
    {
        return $this->isMethod('post') ? 'required' : 'sometimes';
    }

    public function rules(): array
    {
        $required = fn () => $this->mode();

        return [
            'name' => [$required(), 'string', 'max:120'],
            'email' => [$required(), 'email', 'max:180'],
            'mobile' => [$required(), 'string', 'max:20'],
            'service_category_ids' => ['nullable', 'array'],
            'service_category_ids.*' => ['integer', 'exists:service_categories,id'],
            'states' => ['nullable', 'array'],
            'states.*' => ['string', 'max:80'],
            'districts' => ['nullable', 'array'],
            'districts.*' => ['string', 'max:80'],
            'workload_limit' => ['nullable', 'integer', 'min:1', 'max:5000'],
            'status' => ['nullable', 'in:active,inactive,suspended'],
            'role_id' => ['nullable', 'integer', 'exists:roles,id'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'max:80'],
        ];
    }
}
