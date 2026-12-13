<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class UpdateSettingGroupRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'settings' => ['required', 'array'],
            'settings.*' => ['nullable'],
            'settings.*.value' => ['nullable'],
            'settings.*.type' => ['nullable', Rule::in(['string', 'boolean', 'integer', 'decimal', 'json', 'text'])],
            'settings.*.is_secret' => ['nullable', 'boolean'],
        ];
    }
}
