<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ApplicationFormRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        if ($this->isMethod('post')) {
            return $user->hasPermission('forms.create');
        }

        return $user->hasPermission('forms.edit');
    }

    protected function mode(): string
    {
        return $this->isMethod('post') ? 'required' : 'sometimes';
    }

    public function rules(): array
    {
        $required = fn () => $this->mode();

        return [
            'title' => [$required(), 'string', 'max:180'],
            'slug' => ['nullable', 'string', 'max:200'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'description' => ['nullable', 'string', 'max:5000'],
            'instructions' => ['nullable', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
