<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class UpdateTicketRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::in(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_PARTNER', 'RESOLVED', 'CLOSED'])],
            'priority' => ['nullable', Rule::in(['low', 'normal', 'medium', 'high', 'urgent'])],
            'category' => ['nullable', 'string', 'max:60'],
        ];
    }
}
