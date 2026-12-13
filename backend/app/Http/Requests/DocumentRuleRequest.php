<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DocumentRuleRequest extends FormRequest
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
            'doc_type' => [$required(), 'string', 'max:80'],
            'label' => [$required(), 'string', 'max:150'],
            'is_mandatory' => ['nullable', 'boolean'],
            'allowed_mime_types' => ['nullable', 'string', 'max:255'],
            'max_size_kb' => ['nullable', 'integer', 'min:1', 'max:102400'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
