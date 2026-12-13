<?php

namespace Tests\Unit;

use App\Services\Ai\Providers\OpenRouterProvider;
use App\Support\FormFieldTypes;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class OpenRouterProviderTest extends TestCase
{
    /**
     * Build an OpenRouter style chat completion response.
     *
     * @param  array<string, mixed>  $payload
     */
    protected function chatResponse(array $payload, int $status = 200)
    {
        return Http::response([
            'choices' => [
                ['message' => ['content' => json_encode($payload)]],
            ],
        ], $status);
    }

    public function test_it_sends_an_openai_compatible_chat_completions_request(): void
    {
        Http::fake([
            'https://openrouter.ai/api/v1/chat/completions' => $this->chatResponse([
                'title' => 'Loan Application Form',
                'description' => 'Collects applicant details.',
                'instructions' => 'Fill in accurate details.',
                'sections' => [
                    [
                        'title' => 'Applicant Details',
                        'fields' => [
                            [
                                'label' => 'Full Name',
                                'name' => 'full_name',
                                'field_type' => 'text',
                                'is_required' => true,
                            ],
                        ],
                    ],
                ],
            ]),
        ]);

        $provider = new OpenRouterProvider(
            apiKey: 'sk-or-test-key',
            model: 'openai/gpt-4o-mini',
            baseUrl: 'https://openrouter.ai/api/v1',
            appUrl: 'https://setuserve.in',
            appName: 'SetuServe',
        );

        $proposal = $provider->proposeForm('Personal loan application', []);

        Http::assertSent(function ($request) {
            $body = json_decode($request->body(), true);

            return $request->url() === 'https://openrouter.ai/api/v1/chat/completions'
                && $request->hasHeader('Authorization', 'Bearer sk-or-test-key')
                && $request->hasHeader('HTTP-Referer', 'https://setuserve.in')
                && $request->hasHeader('X-Title', 'SetuServe')
                && ($body['model'] ?? null) === 'openai/gpt-4o-mini'
                && isset($body['messages'][0]['role'])
                && $body['messages'][0]['role'] === 'system';
        });

        $this->assertSame('Loan Application Form', $proposal['title']);
        $this->assertCount(1, $proposal['sections']);
        $this->assertSame('full_name', $proposal['sections'][0]['fields'][0]['name']);
    }

    public function test_it_normalises_aliases_to_the_canonical_field_vocabulary(): void
    {
        Http::fake([
            '*' => $this->chatResponse([
                'sections' => [
                    [
                        'title' => 'Documents',
                        'fields' => [
                            ['label' => 'PAN', 'name' => 'pan', 'field_type' => 'text', 'is_required' => true],
                            ['label' => 'Aadhaar', 'name' => 'aadhaar', 'field_type' => 'file', 'is_required' => true],
                            ['label' => 'Consent', 'name' => 'consent', 'field_type' => 'consent'],
                            ['label' => 'Gender', 'name' => 'gender', 'field_type' => 'select', 'options' => ['male', 'female']],
                        ],
                    ],
                ],
            ]),
        ]);

        $provider = new OpenRouterProvider('sk-or-test-key', 'openai/gpt-4o-mini', 'https://openrouter.ai/api/v1');
        $proposal = $provider->proposeForm('Personal loan application', []);

        $fields = $proposal['sections'][0]['fields'];

        $this->assertSame(FormFieldTypes::SHORT_TEXT, $fields[0]['field_type']);
        $this->assertSame(FormFieldTypes::FILE_UPLOAD, $fields[1]['field_type']);
        $this->assertTrue($fields[1]['is_document_upload']);
        $this->assertSame(FormFieldTypes::DECLARATION, $fields[2]['field_type']);
        $this->assertTrue($fields[2]['is_declaration']);
        $this->assertSame(FormFieldTypes::DROPDOWN, $fields[3]['field_type']);
        $this->assertSame(['male', 'female'], $fields[3]['options']);

        foreach ($fields as $field) {
            $this->assertContains($field['field_type'], FormFieldTypes::all());
        }
    }

    public function test_it_drops_options_from_fields_that_do_not_support_them(): void
    {
        Http::fake([
            '*' => $this->chatResponse([
                'sections' => [
                    [
                        'title' => 'Applicant Details',
                        'fields' => [
                            ['label' => 'Gender', 'name' => 'gender', 'field_type' => 'radio', 'options' => ['male', 'female']],
                            ['label' => 'Notes', 'name' => 'notes', 'field_type' => 'long_text', 'options' => ['ignored']],
                        ],
                    ],
                ],
            ]),
        ]);

        $provider = new OpenRouterProvider('sk-or-test-key', 'openai/gpt-4o-mini', 'https://openrouter.ai/api/v1');
        $proposal = $provider->proposeForm('Personal loan application', []);

        $fields = $proposal['sections'][0]['fields'];

        $this->assertSame(['male', 'female'], $fields[0]['options']);
        $this->assertSame([], $fields[1]['options']);
    }

    public function test_it_strips_markdown_fences_from_the_response(): void
    {
        Http::fake([
            '*' => Http::response([
                'choices' => [
                    [
                        'message' => [
                            'content' => "```json\n".json_encode([
                                'title' => 'Loan Form',
                                'sections' => [
                                    ['title' => 'Details', 'fields' => [['label' => 'Name', 'name' => 'name', 'field_type' => 'short_text']]],
                                ],
                            ])."\n```",
                        ],
                    ],
                ],
            ]),
        ]);

        $provider = new OpenRouterProvider('sk-or-test-key', 'openai/gpt-4o-mini', 'https://openrouter.ai/api/v1');
        $proposal = $provider->proposeForm('Personal loan application', []);

        $this->assertSame('Loan Form', $proposal['title']);
        $this->assertCount(1, $proposal['sections']);
    }

    public function test_it_makes_field_names_unique(): void
    {
        Http::fake([
            '*' => $this->chatResponse([
                'sections' => [
                    ['title' => 'Details', 'fields' => [
                        ['label' => 'Name', 'name' => 'name', 'field_type' => 'short_text'],
                        ['label' => 'Name Again', 'name' => 'name', 'field_type' => 'short_text'],
                    ]],
                ],
            ]),
        ]);

        $provider = new OpenRouterProvider('sk-or-test-key', 'openai/gpt-4o-mini', 'https://openrouter.ai/api/v1');
        $proposal = $provider->proposeForm('Personal loan application', []);

        $names = array_column($proposal['sections'][0]['fields'], 'name');

        $this->assertSame(count($names), count(array_unique($names)));
    }

    public function test_it_throws_when_the_provider_rejects_the_request(): void
    {
        Http::fake([
            '*' => Http::response(['error' => ['message' => 'Invalid API key']], 401),
        ]);

        $provider = new OpenRouterProvider('sk-or-bad-key', 'openai/gpt-4o-mini', 'https://openrouter.ai/api/v1');

        $this->expectException(\RuntimeException::class);

        $provider->proposeForm('Personal loan application', []);
    }

    public function test_it_throws_when_no_api_key_is_configured(): void
    {
        $provider = new OpenRouterProvider(null, 'openai/gpt-4o-mini', 'https://openrouter.ai/api/v1');

        $this->expectException(\RuntimeException::class);

        $provider->proposeForm('Personal loan application', []);
    }
}
