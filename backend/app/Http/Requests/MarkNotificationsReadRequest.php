<?php

namespace App\Http\Requests;

class MarkNotificationsReadRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'ids' => ['nullable', 'array'],
            'ids.*' => ['integer', 'exists:notifications,id'],
        ];
    }
}
