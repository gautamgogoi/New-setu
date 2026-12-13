<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class SendNotificationRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'template_key' => ['required', 'string', 'max:80', 'exists:notification_templates,key'],
            'channel' => ['required', 'string', 'max:40', Rule::in(['in_app', 'sms', 'email', 'whatsapp'])],
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'data' => ['nullable', 'array'],
            'data.*' => ['nullable'],
        ];
    }
}
