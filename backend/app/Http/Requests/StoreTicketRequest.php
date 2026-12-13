<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class StoreTicketRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', 'max:60'],
            'priority' => ['nullable', Rule::in(['low', 'normal', 'medium', 'high', 'urgent'])],
            'requester_type' => ['nullable', 'string', 'max:40'],
        ];
    }
}
