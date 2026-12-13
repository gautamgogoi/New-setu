<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FormSectionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        return $user->hasPermission('forms.edit');
    }

    public function rules(): array
    {
        return [
            'sections' => ['required', 'array', 'min:1'],
            'sections.*.title' => ['required', 'string', 'max:180'],
            'sections.*.description' => ['nullable', 'string', 'max:2000'],
            'sections.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'sections.*.fields' => ['required', 'array', 'min:1'],
            'sections.*.fields.*.label' => ['required', 'string', 'max:180'],
            'sections.*.fields.*.name' => ['required', 'string', 'max:120'],
            'sections.*.fields.*.field_type' => ['required', 'string', 'max:40'],
            'sections.*.fields.*.options' => ['nullable'],
            'sections.*.fields.*.help_text' => ['nullable', 'string', 'max:2000'],
            'sections.*.fields.*.placeholder' => ['nullable', 'string', 'max:180'],
            'sections.*.fields.*.is_required' => ['nullable', 'boolean'],
            'sections.*.fields.*.is_document_upload' => ['nullable', 'boolean'],
            'sections.*.fields.*.is_declaration' => ['nullable', 'boolean'],
            'sections.*.fields.*.is_signature' => ['nullable', 'boolean'],
            'sections.*.fields.*.min_length' => ['nullable', 'integer', 'min:0'],
            'sections.*.fields.*.max_length' => ['nullable', 'integer', 'min:0'],
            'sections.*.fields.*.min_value' => ['nullable', 'numeric'],
            'sections.*.fields.*.max_value' => ['nullable', 'numeric'],
            'sections.*.fields.*.pattern' => ['nullable', 'string', 'max:255'],
            'sections.*.fields.*.validation' => ['nullable', 'array'],
            'sections.*.fields.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'sections.*.fields.*.conditions' => ['nullable', 'array'],
            'sections.*.fields.*.conditions.*.source_field_name' => ['required', 'string', 'max:120'],
            'sections.*.fields.*.conditions.*.operator' => ['nullable', 'string', 'max:40'],
            'sections.*.fields.*.conditions.*.value' => ['nullable'],
        ];
    }

    /**
     * Accept both the canonical field keys and the aliases the dynamic form
     * renderer uses (type / key / required / is_document / order), so a form
     * can be read from the API and written straight back.
     */
    protected function prepareForValidation(): void
    {
        $sections = $this->input('sections');

        if (! is_array($sections)) {
            return;
        }

        foreach ($sections as $sectionIndex => $section) {
            if (! is_array($section)) {
                continue;
            }

            if (! array_key_exists('sort_order', $section) && array_key_exists('order', $section)) {
                $sections[$sectionIndex]['sort_order'] = $section['order'];
            }

            foreach ((array) ($section['fields'] ?? []) as $fieldIndex => $field) {
                if (! is_array($field)) {
                    continue;
                }

                if (! array_key_exists('field_type', $field) && array_key_exists('type', $field)) {
                    $sections[$sectionIndex]['fields'][$fieldIndex]['field_type'] = $field['type'];
                }

                if (! array_key_exists('name', $field) && array_key_exists('key', $field)) {
                    $sections[$sectionIndex]['fields'][$fieldIndex]['name'] = $field['key'];
                }

                if (! array_key_exists('is_required', $field) && array_key_exists('required', $field)) {
                    $sections[$sectionIndex]['fields'][$fieldIndex]['is_required'] = $field['required'];
                }

                if (! array_key_exists('is_document_upload', $field) && array_key_exists('is_document', $field)) {
                    $sections[$sectionIndex]['fields'][$fieldIndex]['is_document_upload'] = $field['is_document'];
                }

                if (! array_key_exists('sort_order', $field) && array_key_exists('order', $field)) {
                    $sections[$sectionIndex]['fields'][$fieldIndex]['sort_order'] = $field['order'];
                }
            }
        }

        $this->merge(['sections' => $sections]);
    }
}
