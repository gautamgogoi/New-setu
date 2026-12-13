<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class UpdateNotificationTemplateRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'key' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('notification_templates', 'key')->ignore($this->route('id'))],
            'name' => ['sometimes', 'string', 'max:255'],
            'channel' => ['sometimes', 'string', 'max:40', Rule::in(['in_app', 'sms', 'email', 'whatsapp'])],
            'subject' => ['nullable', 'string', 'max:255'],
            'body' => ['sometimes', 'string', 'max:5000'],
            'variables' => ['nullable', 'array'],
            'variables.*' => ['nullable', 'string', 'max:120'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
