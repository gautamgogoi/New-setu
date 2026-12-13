<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class ExportReportRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'format' => ['nullable', Rule::in(['pdf', 'xlsx'])],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'agent_id' => ['nullable', 'integer', 'exists:field_agents,id'],
            'rm_id' => ['nullable', 'integer', 'exists:relationship_managers,id'],
            'status' => ['nullable', 'string', 'max:60'],
        ];
    }
}
