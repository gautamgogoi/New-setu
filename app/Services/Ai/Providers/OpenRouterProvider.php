<?php

namespace App\Services\Ai\Providers;

use App\Services\Ai\Contracts\AiProvider;
use App\Support\FormFieldTypes;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/**
 * OpenRouter backed form proposal provider.
 *
 * OpenRouter exposes an OpenAI compatible chat completions API, so any model
 * available on the platform can be used without extra SDKs. The API key and
 * the model are read from the "ai" settings group so credentials never live
 * in the code base.
 *
 * The provider is provider agnostic on the outside: the controller only ever
 * sees a normalised proposal array.
 */
class OpenRouterProvider implements AiProvider
{
    public function __construct(
        private readonly ?string $apiKey,
        private readonly string $model,
        private readonly string $baseUrl,
        private readonly ?string $appUrl = null,
        private readonly ?string $appName = null,
        private readonly int $timeout = 60,
    ) {}

    public function name(): string
    {
        return 'openrouter';
    }

    public function isConfigured(): bool
    {
        return $this->apiKey !== null && trim($this->apiKey) !== '' && $this->model !== '';
    }

    /**
     * @param  array<string, mixed>  $context
     * @return array{title:string,description:string,instructions:string,sections:array<int,array<string,mixed>>}
     */
    public function proposeForm(string $prompt, array $context = []): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('OpenRouter is not configured. Add an API key in the AI settings.');
        }

        $response = Http::withHeaders(array_filter([
            'Authorization' => 'Bearer '.$this->apiKey,
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
            // OpenRouter uses these to attribute the request to the application.
            'HTTP-Referer' => $this->appUrl,
            'X-Title' => $this->appName,
        ], fn ($value) => $value !== null && $value !== ''))
            ->timeout($this->timeout)
            ->post(rtrim($this->baseUrl, '/').'/chat/completions', [
                'model' => $this->model,
                'temperature' => 0.2,
                'response_format' => ['type' => 'json_object'],
                'messages' => [
                    [
                        'role' => 'system',
                        'content' => $this->systemPrompt(),
                    ],
                    [
                        'role' => 'user',
                        'content' => $this->userPrompt($prompt, $context),
                    ],
                ],
            ]);

        if (! $response->successful()) {
            $message = $response->json('error.message') ?? 'HTTP '.$response->status();

            Log::error('OpenRouter form generation failed', [
                'status' => $response->status(),
                'model' => $this->model,
                'error' => $message,
            ]);

            throw new RuntimeException('OpenRouter rejected the request: '.$message);
        }

        $content = $response->json('choices.0.message.content');

        if (! is_string($content) || trim($content) === '') {
            throw new RuntimeException('OpenRouter returned an empty response.');
        }

        return $this->parseProposal($content);
    }

    /**
     * @param  array<string, mixed>  $context
     */
    protected function userPrompt(string $prompt, array $context): string
    {
        $lines = ['Service request: '.$prompt];

        if (! empty($context['service_name'])) {
            $lines[] = 'Service: '.$context['service_name'];
        }

        if (! empty($context['product_name'])) {
            $lines[] = 'Product: '.$context['product_name'];
        }

        if (! empty($context['service_description'])) {
            $lines[] = 'Service description: '.$context['service_description'];
        }

        return implode("\n", $lines);
    }

    protected function systemPrompt(): string
    {
        $types = implode(', ', FormFieldTypes::all());

        return <<<PROMPT
You design application forms for an Indian digital services platform (SetuServe).
Return a single JSON object, with no markdown fences and no commentary, using exactly this shape:

{
  "title": "Short form title",
  "description": "One paragraph describing the form.",
  "instructions": "Short instructions shown to the applicant before they fill the form.",
  "sections": [
    {
      "title": "Section title",
      "description": "Optional section description.",
      "fields": [
        {
          "label": "Human readable label",
          "name": "snake_case_machine_name",
          "field_type": "short_text",
          "is_required": true,
          "is_document_upload": false,
          "is_declaration": false,
          "options": [],
          "help_text": "Optional helper text."
        }
      ]
    }
  ]
}

Rules:
- field_type must be one of: {$types}.
- Use "file_upload" for any document the applicant must upload (PAN, Aadhaar, proofs).
- Use "declaration" for consent or declaration checkboxes and set is_declaration to true.
- "options" must be a list of strings and must be empty unless field_type is "dropdown", "multi_select" or "radio".
- "name" must be unique across the whole form and use snake_case.
- Collect only what the described service genuinely needs. Group fields into 3 to 6 sections.
- Keep the number of fields between 8 and 30.
PROMPT;
    }

    /**
     * Parse and normalise the model response into the canonical proposal shape.
     *
     * @return array{title:string,description:string,instructions:string,sections:array<int,array<string,mixed>>}
     */
    protected function parseProposal(string $content): array
    {
        $decoded = json_decode($this->stripFences($content), true);

        if (! is_array($decoded)) {
            throw new RuntimeException('OpenRouter did not return valid JSON.');
        }

        // Some providers wrap the payload in an extra object.
        if (isset($decoded['sections']) === false && isset($decoded['form']['sections'])) {
            $decoded = $decoded['form'];
        }

        $sections = [];

        foreach ((array) ($decoded['sections'] ?? []) as $sectionIndex => $section) {
            if (! is_array($section)) {
                continue;
            }

            $fields = [];
            $usedNames = [];

            foreach ((array) ($section['fields'] ?? []) as $field) {
                if (! is_array($field)) {
                    continue;
                }

                $label = trim((string) ($field['label'] ?? ''));

                if ($label === '') {
                    continue;
                }

                $type = FormFieldTypes::normalize((string) ($field['field_type'] ?? $field['type'] ?? ''));

                $name = $this->normaliseName((string) ($field['name'] ?? $label), $usedNames);

                $options = [];

                foreach ((array) ($field['options'] ?? []) as $option) {
                    $option = is_scalar($option) ? trim((string) $option) : '';

                    if ($option !== '') {
                        $options[] = $option;
                    }
                }

                if (! FormFieldTypes::hasOptions($type)) {
                    $options = [];
                }

                $fields[] = [
                    'label' => mb_substr($label, 0, 180),
                    'name' => $name,
                    'field_type' => $type,
                    'is_required' => (bool) ($field['is_required'] ?? $field['required'] ?? false),
                    'is_document_upload' => $type === FormFieldTypes::FILE_UPLOAD
                        || (bool) ($field['is_document_upload'] ?? $field['is_document'] ?? false),
                    'is_declaration' => $type === FormFieldTypes::DECLARATION
                        || (bool) ($field['is_declaration'] ?? false),
                    'options' => $options,
                    'help_text' => $this->text($field['help_text'] ?? null, 2000),
                ];
            }

            if ($fields === []) {
                continue;
            }

            $sections[] = [
                'title' => $this->text($section['title'] ?? 'Section '.($sectionIndex + 1), 180) ?? 'Section '.($sectionIndex + 1),
                'description' => $this->text($section['description'] ?? null, 2000),
                'fields' => $fields,
            ];
        }

        if ($sections === []) {
            throw new RuntimeException('OpenRouter did not return any usable sections.');
        }

        return [
            'title' => $this->text($decoded['title'] ?? null, 180) ?? 'Application Form',
            'description' => $this->text($decoded['description'] ?? null, 2000) ?? '',
            'instructions' => $this->text($decoded['instructions'] ?? null, 2000) ?? '',
            'sections' => $sections,
        ];
    }

    protected function stripFences(string $content): string
    {
        $trimmed = trim($content);

        if (str_starts_with($trimmed, '```')) {
            $trimmed = preg_replace('/^```[a-zA-Z]*\s*/', '', $trimmed) ?? $trimmed;
            $trimmed = preg_replace('/\s*```$/', '', $trimmed) ?? $trimmed;
        }

        return trim($trimmed);
    }

    /**
     * Build a unique snake_case field name.
     *
     * @param  array<int, string>  $used
     */
    protected function normaliseName(string $raw, array &$used): string
    {
        $name = strtolower((string) preg_replace('/[^A-Za-z0-9]+/', '_', $raw));
        $name = trim($name, '_');

        if ($name === '') {
            $name = 'field';
        }

        $name = mb_substr($name, 0, 120);
        $candidate = $name;
        $suffix = 2;

        while (in_array($candidate, $used, true)) {
            $candidate = mb_substr($name, 0, 110).'_'.$suffix;
            $suffix++;
        }

        $used[] = $candidate;

        return $candidate;
    }

    protected function text(mixed $value, int $max): ?string
    {
        if (! is_scalar($value)) {
            return null;
        }

        $text = trim((string) $value);

        if ($text === '') {
            return null;
        }

        return mb_substr($text, 0, $max);
    }
}
