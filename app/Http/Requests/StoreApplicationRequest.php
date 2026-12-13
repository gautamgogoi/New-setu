<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        return $user->hasPermission('applications.create');
    }

    public function rules(): array
    {
        return [
            'customer' => ['required', 'array'],
            'customer.name' => ['required', 'string', 'max:120'],
            'customer.mobile' => ['required', 'string', 'max:20'],
            'customer.email' => ['nullable', 'email', 'max:160'],
            'customer.state' => ['nullable', 'string', 'max:80'],
            'customer.district' => ['nullable', 'string', 'max:80'],
            'customer.pan_number' => ['nullable', 'string', 'max:20'],
            'customer.address' => ['nullable', 'string'],
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'form_id' => ['nullable', 'integer', 'exists:application_forms,id'],
            'responses' => ['nullable', 'array'],
            'documents' => ['nullable', 'array'],
            'documents.*.doc_type' => ['required', 'string', 'max:80'],
            'documents.*.label' => ['nullable', 'string', 'max:120'],
            'documents.*.file' => ['required', 'file', 'max:5120'],

            // The applicant must explicitly accept the service request consent.
            'consent' => ['required', 'accepted'],

            // Every service request must confirm that the request may be
            // communicated, and to whom. This is enforced server-side so a
            // request can never be filed without an auditable target.
            'communication_target' => ['required', 'string', 'in:partner,customer'],
            'communication_confirmed' => ['required', 'accepted'],
            'communication_notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'consent.required' => 'Please accept the service request consent before submitting.',
            'consent.accepted' => 'Please accept the service request consent before submitting.',
            'communication_target.required' => 'Select whether this request is communicated to the Partner or the Customer.',
            'communication_target.in' => 'The communication target must be either Partner or Customer.',
            'communication_confirmed.required' => 'Please confirm the communication to Partner or Customer.',
            'communication_confirmed.accepted' => 'Please confirm the communication to Partner or Customer before submitting.',
        ];
    }

    /**
     * The confirmed communication target, normalised to lower case.
     */
    public function communicationTarget(): string
    {
        return strtolower((string) $this->validated('communication_target'));
    }
}
