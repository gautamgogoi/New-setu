<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PartnerActionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        // The same request validates both the reject and the suspend action.
        $action = $this->route()?->getActionMethod();

        if ($action === 'suspend') {
            return $user->hasPermission('partners.suspend');
        }

        return $user->hasPermission('partners.approve');
    }

    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'max:2000'],
        ];
    }
}
