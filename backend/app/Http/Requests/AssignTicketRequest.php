<?php

namespace App\Http\Requests;

class AssignTicketRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'assigned_to' => ['required', 'integer', 'exists:users,id'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
