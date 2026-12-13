<?php

namespace App\Http\Requests;

class ScheduleBlogRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'scheduled_for' => ['required', 'date', 'after:now'],
        ];
    }
}
