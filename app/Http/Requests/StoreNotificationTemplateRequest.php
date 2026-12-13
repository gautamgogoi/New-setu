<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class StoreNotificationTemplateRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'key' => ['required', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/', 'unique:notification_templates,key'],
            'name' => ['required', 'string', 'max:255'],
            'channel' => ['required', 'string', 'max:40', Rule::in(['in_app', 'sms', 'email', 'whatsapp'])],
            'subject' => ['nullable', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:5000'],
            'variables' => ['nullable', 'array'],
            'variables.*' => ['nullable', 'string', 'max:120'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
