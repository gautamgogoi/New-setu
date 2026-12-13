<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Http\Requests\AiGenerateRequest;
use App\Models\ApplicationForm;
use App\Models\FormField;
use App\Models\FormSection;
use App\Models\FormVersion;
use App\Models\Product;
use App\Models\Service;
use App\Services\Ai\Contracts\AiProvider;
use App\Services\Ai\Providers\LocalRuleProvider;
use App\Services\Ai\Providers\OpenRouterProvider;
use App\Support\AiSettings;
use App\Support\CodeGenerator;
use App\Support\FormFieldTypes;
use App\Support\FormStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class FormAiController extends Controller
{
    use InteractsWithApi;

    /**
     * Generate a DRAFT form proposal from a natural language prompt.
     *
     * When a form is supplied the proposal replaces the sections of that
     * form's draft version, so the form builder works on a single draft
     * instead of leaving orphan forms behind. When no form is supplied a new
     * draft form is created.
     *
     * The proposal is never published automatically: an administrator has to
     * review, edit and publish it explicitly.
     */
    public function generate(AiGenerateRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'forms.create');

        $data = $request->validated();

        $context = $this->context($data);

        $provider = $this->provider();
        $providerName = $provider->name();

        try {
            $proposal = $provider->proposeForm($data['prompt'], $context);
        } catch (Throwable $e) {
            Log::error('AI form generation failed', [
                'provider' => $providerName,
                'error' => $e->getMessage(),
            ]);

            // The offline generator is the safe fallback, so the form builder
            // never stops working because a provider is unreachable.
            $provider = new LocalRuleProvider();
            $providerName = $provider->name();
            $proposal = $provider->proposeForm($data['prompt'], $context);
        }

        $result = DB::transaction(function () use ($proposal, $data, $request, $providerName) {
            $existing = ! empty($data['form_id']);

            $form = $this->resolveForm($data, $request, $providerName, $proposal['title']);

            $version = $this->resolveDraftVersion($form, $request);

            // Replace the draft content so the proposal is the only version
            // the administrator has to review.
            FormSection::where('form_version_id', $version->id)->delete();

            foreach ($proposal['sections'] as $sectionIndex => $section) {
                $createdSection = FormSection::create([
                    'form_version_id' => $version->id,
                    'title' => $section['title'],
                    'description' => $section['description'] ?? null,
                    'sort_order' => ($sectionIndex + 1) * 10,
                ]);

                foreach ($section['fields'] as $fieldIndex => $field) {
                    $fieldType = FormFieldTypes::normalize($field['field_type'] ?? null);

                    FormField::create([
                        'form_section_id' => $createdSection->id,
                        'label' => $field['label'],
                        'name' => $field['name'],
                        'field_type' => $fieldType,
                        'options' => isset($field['options']) && is_array($field['options']) && $field['options'] !== []
                            ? json_encode(array_values($field['options']))
                            : null,
                        'help_text' => $field['help_text'] ?? null,
                        'is_required' => (bool) ($field['is_required'] ?? false),
                        'is_document_upload' => $fieldType === FormFieldTypes::FILE_UPLOAD
                            || (bool) ($field['is_document_upload'] ?? false),
                        'is_declaration' => $fieldType === FormFieldTypes::DECLARATION
                            || (bool) ($field['is_declaration'] ?? false),
                        'is_signature' => $fieldType === FormFieldTypes::SIGNATURE,
                        'sort_order' => ($fieldIndex + 1) * 10,
                    ]);
                }
            }

            // When an existing draft is being worked on, only the content is
            // replaced: the administrator's chosen title stays as it is.
            $form->forceFill([
                'title' => $existing ? $form->title : $proposal['title'],
                'description' => $existing ? $form->description : $proposal['description'],
                'instructions' => $existing ? $form->instructions : $proposal['instructions'],
                'generated_by' => $providerName,
                'ai_prompt' => $data['prompt'],
            ])->save();

            // The form keeps its published status while the proposal sits in
            // the draft version, so partners are never affected.
            FormStatus::sync($form);

            $this->audit($request, 'form.ai_generate', ApplicationForm::class, $form->id, 'AI draft generated for prompt: '.mb_substr($data['prompt'], 0, 120), [], $form->toArray());

            return [
                'form' => $form,
                'version' => $version,
            ];
        });

        $sections = FormSection::where('form_version_id', $result['version']->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $fields = FormField::whereIn('form_section_id', $sections->pluck('id'))->get()->groupBy('form_section_id');

        $payloadSections = $sections->map(fn (FormSection $section) => [
            'id' => $section->id,
            'title' => $section->title,
            'description' => $section->description,
            'sort_order' => $section->sort_order,
            'fields' => ($fields[$section->id] ?? collect())
                ->sortBy('sort_order')
                ->values()
                ->map(fn (FormField $field) => [
                    'id' => $field->id,
                    'label' => $field->label,
                    'name' => $field->name,
                    'key' => $field->name,
                    'type' => $field->field_type,
                    'field_type' => $field->field_type,
                    'required' => (bool) $field->is_required,
                    'is_required' => (bool) $field->is_required,
                    'is_document' => (bool) $field->is_document_upload,
                    'is_document_upload' => (bool) $field->is_document_upload,
                    'options' => $field->options ? (json_decode($field->options, true) ?: []) : [],
                    'help_text' => $field->help_text,
                ])
                ->all(),
        ])->all();

        return $this->ok([
            'draft_id' => $result['form']->id,
            'form' => $result['form'],
            'version' => $result['version'],
            'status' => 'draft',
            'published' => false,
            'provider' => $providerName,
            'fallback' => $providerName !== AiSettings::activeProvider(),
            'sections' => $payloadSections,
            'proposal' => [
                'title' => $proposal['title'],
                'description' => $proposal['description'],
                'instructions' => $proposal['instructions'],
                'sections' => $payloadSections,
            ],
        ], 201);
    }

    /**
     * The form the proposal is applied to. A new draft is created when the
     * administrator has not opened one yet.
     *
     * @param  array<string, mixed>  $data
     */
    protected function resolveForm(
        array $data,
        \Illuminate\Http\Request $request,
        string $providerName = 'local',
        ?string $title = null
    ): ApplicationForm {
        if (! empty($data['form_id'])) {
            $form = ApplicationForm::findOrFail($data['form_id']);

            $this->authorizePermission($request, 'forms.edit');

            return $form;
        }

        $title = $title ?: 'Untitled draft';

        return ApplicationForm::create([
            'service_id' => $data['service_id'] ?? null,
            'product_id' => $data['product_id'] ?? null,
            'title' => $title,
            'slug' => CodeGenerator::uniqueSlug('application_forms', 'slug', $title),
            'status' => 'draft',
            'current_version' => 1,
            'generated_by' => $providerName,
            'ai_prompt' => $data['prompt'],
        ]);
    }

    /**
     * The draft version the proposal is written to. A published form gets a
     * fresh draft version so the live version is never overwritten.
     */
    protected function resolveDraftVersion(ApplicationForm $form, \Illuminate\Http\Request $request): FormVersion
    {
        $draft = $form->versions()
            ->where('status', 'draft')
            ->orderByDesc('version')
            ->first();

        if ($draft) {
            return $draft;
        }

        $version = FormVersion::create([
            'application_form_id' => $form->id,
            'version' => ((int) $form->versions()->max('version')) + 1,
            'status' => 'draft',
            'notes' => 'AI generated draft from prompt',
            'created_by' => $request->user()->id,
        ]);

        // The live published version keeps serving partners while this draft
        // is being reviewed.
        FormStatus::sync($form);

        return $version;
    }

    /**
     * The provider used for this request.
     */
    protected function provider(): AiProvider
    {
        if (AiSettings::isEnabled() && AiSettings::isOpenRouterConfigured()) {
            return new OpenRouterProvider(
                AiSettings::apiKey(),
                AiSettings::model(),
                AiSettings::baseUrl(),
                AiSettings::siteUrl(),
                AiSettings::appName(),
            );
        }

        return new LocalRuleProvider();
    }

    /**
     * Service and product context so the proposal matches the catalogue.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    protected function context(array $data): array
    {
        $context = [];

        if (! empty($data['service_id'])) {
            $service = Service::find($data['service_id']);

            if ($service) {
                $context['service_name'] = $service->name;
                $context['service_description'] = $service->description;
            }
        }

        if (! empty($data['product_id'])) {
            $product = Product::find($data['product_id']);

            if ($product) {
                $context['product_name'] = $product->name;
            }
        }

        return $context;
    }
}
