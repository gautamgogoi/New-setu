<?php

namespace App\Services\Ai\Providers;

use App\Services\Ai\Contracts\AiProvider;
use App\Support\FormAiGenerator;
use App\Support\FormFieldTypes;

/**
 * Offline form proposal provider.
 *
 * This is the safe fallback used when no external AI provider is configured.
 * It never claims to be an AI model: it derives a proposal from a local rule
 * set so the form builder keeps working offline.
 */
class LocalRuleProvider implements AiProvider
{
    public function name(): string
    {
        return 'local';
    }

    public function isConfigured(): bool
    {
        return true;
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array{title:string,description:string,instructions:string,sections:array<int,array<string,mixed>>}
     */
    public function proposeForm(string $prompt, array $context = []): array
    {
        $proposal = FormAiGenerator::propose($prompt);

        foreach ($proposal['sections'] as &$section) {
            foreach ($section['fields'] as &$field) {
                $field['field_type'] = FormFieldTypes::normalize($field['field_type']);
                $field['is_document_upload'] = $field['field_type'] === FormFieldTypes::FILE_UPLOAD
                    || (bool) ($field['is_document_upload'] ?? false);
                $field['is_declaration'] = $field['field_type'] === FormFieldTypes::DECLARATION
                    || (bool) ($field['is_declaration'] ?? false);

                if (! FormFieldTypes::hasOptions($field['field_type'])) {
                    $field['options'] = [];
                }
            }
            unset($field);
        }
        unset($section);

        return $proposal;
    }
}
