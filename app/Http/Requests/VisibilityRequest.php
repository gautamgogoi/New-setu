<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VisibilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        return $user->hasPermission('services.publish');
    }

    public function rules(): array
    {
        return [
            'is_visible' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
