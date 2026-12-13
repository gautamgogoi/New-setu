<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Http\Requests\ApplicationFormRequest;
use App\Http\Requests\FormSectionsRequest;
use App\Models\ApplicationForm;
use App\Models\FieldCondition;
use App\Models\FormField;
use App\Models\FormSection;
use App\Models\FormVersion;
use App\Support\CodeGenerator;
use App\Support\FormFieldTypes;
use App\Support\FormStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FormController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'forms.view');

        $query = ApplicationForm::query()->with('service');

        if ($request->filled('service_id')) {
            $query->where('service_id', $request->input('service_id'));
        }

        if ($request->filled('product_id')) {
            $query->where('product_id', $request->input('product_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', '%'.$search.'%')
                    ->orWhere('slug', 'like', '%'.$search.'%')
                    ->orWhere('description', 'like', '%'.$search.'%');
            });
        }

        $query->orderByDesc('id');

        $paginator = $query->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(function (ApplicationForm $form) {
            $data = $form->toArray();

            $version = FormVersion::where('application_form_id', $form->id)
                ->where('version', $form->current_version)
                ->first();

            $data['current_version_status'] = $version?->status;
            $data['versions_count'] = FormVersion::where('application_form_id', $form->id)->count();
            $data['field_count'] = $version
                ? FormField::whereIn('form_section_id', FormSection::where('form_version_id', $version->id)->pluck('id'))->count()
                : 0;

            return $data;
        })->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.view');

        $form = ApplicationForm::findOrFail($id);

        $versions = FormVersion::where('application_form_id', $form->id)->orderBy('version')->get();

        // By default the live (published) content is served, so a partner can
        // never see an unpublished draft. The form builder asks for the draft
        // explicitly with ?version=draft.
        $draftVersion = $versions->firstWhere('status', 'draft');

        $publishedVersion = $versions->firstWhere('status', 'published');

        if ($request->input('version') === 'draft') {
            $served = $draftVersion ?? $publishedVersion ?? $versions->last();
        } else {
            $served = $publishedVersion ?? $draftVersion ?? $versions->last();
        }

        return $this->ok([
            'form' => $form,
            'versions' => $versions,
            'current_version' => $versions->firstWhere('version', $form->current_version),
            'draft_version' => $draftVersion,
            'published_version' => $publishedVersion,
            'sections' => $served ? $this->sectionTree($served->id) : [],
        ]);
    }

    public function store(ApplicationFormRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'forms.create');

        $data = $request->validated();

        $form = DB::transaction(function () use ($data, $request) {
            $slug = CodeGenerator::uniqueSlug('application_forms', 'slug', $data['slug'] ?? $data['title']);

            $form = ApplicationForm::create([
                'service_id' => $data['service_id'] ?? null,
                'product_id' => $data['product_id'] ?? null,
                'title' => $data['title'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'instructions' => $data['instructions'] ?? null,
                'status' => 'draft',
                'current_version' => 1,
                'generated_by' => 'manual',
            ]);

            FormVersion::create([
                'application_form_id' => $form->id,
                'version' => 1,
                'status' => 'draft',
                'notes' => $data['notes'] ?? null,
                'created_by' => $request->user()->id,
            ]);

            $this->audit($request, 'form.create', ApplicationForm::class, $form->id, 'Application form created: '.$form->title, [], $form->toArray());

            return $form;
        });

        return $this->ok($form, 201);
    }

    public function update(ApplicationFormRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.edit');

        $form = ApplicationForm::findOrFail($id);
        $data = $request->validated();

        $allowed = array_intersect_key($data, array_flip(['title', 'slug', 'description', 'instructions', 'service_id', 'product_id']));

        if (! empty($allowed['slug'])) {
            $allowed['slug'] = CodeGenerator::uniqueSlug('application_forms', 'slug', $allowed['slug'], $form->id);
        }

        DB::transaction(function () use ($form, $allowed, $request) {
            $before = $form->only(array_keys($allowed));

            $form->fill($allowed)->save();

            $this->audit($request, 'form.update', ApplicationForm::class, $form->id, 'Application form updated: '.$form->title, $before, $form->fresh()->toArray());
        });

        return $this->ok($form->fresh());
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.delete');

        $form = ApplicationForm::findOrFail($id);

        DB::transaction(function () use ($form, $request) {
            $this->audit($request, 'form.delete', ApplicationForm::class, $form->id, 'Application form deleted: '.$form->title, $form->toArray(), []);

            $form->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $form->id]);
    }

    /**
     * Clone the current version into a new draft version.
     */
    public function storeVersion(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.edit');

        $form = ApplicationForm::findOrFail($id);

        $version = DB::transaction(function () use ($form, $request) {
            $versions = FormVersion::where('application_form_id', $form->id)->orderBy('version')->get();

            $source = $versions->firstWhere('status', 'draft') ?? $versions->last();

            $nextVersion = ((int) $versions->max('version')) + 1;

            $newVersion = FormVersion::create([
                'application_form_id' => $form->id,
                'version' => $nextVersion,
                'status' => 'draft',
                'notes' => 'Cloned from version '.($source?->version ?? 0),
                'created_by' => $request->user()->id,
            ]);

            if ($source) {
                $this->copyVersionContent($source->id, $newVersion->id);
            }

            // Only one version may be in draft at a time; the previous draft is superseded.
            FormVersion::where('application_form_id', $form->id)
                ->where('status', 'draft')
                ->where('id', '!=', $newVersion->id)
                ->update(['status' => 'superseded']);

            // A published form keeps serving its live version while the new
            // draft is prepared.
            FormStatus::sync($form);

            $this->audit($request, 'form.version.create', ApplicationForm::class, $form->id, 'Form version '.$nextVersion.' drafted', [], $newVersion->toArray());

            return $newVersion;
        });

        return $this->ok($version, 201);
    }

    /**
     * Replace the draft version's sections / fields / conditions.
     */
    public function putSections(FormSectionsRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.edit');

        $form = ApplicationForm::findOrFail($id);
        $sections = $request->validated()['sections'];

        $draft = $this->draftVersion($form);

        if (! $draft) {
            // A published form gets a fresh draft version so the live version
            // keeps serving partners while the edit is prepared.
            $draft = DB::transaction(function () use ($form, $request) {
                $version = FormVersion::create([
                    'application_form_id' => $form->id,
                    'version' => ((int) $form->versions()->max('version')) + 1,
                    'status' => 'draft',
                    'notes' => 'Draft created by an edit of the published version',
                    'created_by' => $request->user()->id,
                ]);

                FormStatus::sync($form);

                return $version;
            });
        }

        DB::transaction(function () use ($form, $draft, $sections, $request) {
            $version = $draft;

            FormSection::where('form_version_id', $version->id)->delete();

            $nameMap = [];

            foreach ($sections as $sectionIndex => $section) {
                $createdSection = FormSection::create([
                    'form_version_id' => $version->id,
                    'title' => $section['title'],
                    'description' => $section['description'] ?? null,
                    'sort_order' => $section['sort_order'] ?? ($sectionIndex + 1) * 10,
                ]);

                foreach ($section['fields'] as $fieldIndex => $field) {
                    $fieldType = FormFieldTypes::normalize($field['field_type']);

                    $createdField = FormField::create([
                        'form_section_id' => $createdSection->id,
                        'label' => $field['label'],
                        'name' => $field['name'],
                        'field_type' => $fieldType,
                        'options' => $this->encodeOptions($field['options'] ?? null),
                        'help_text' => $field['help_text'] ?? null,
                        'placeholder' => $field['placeholder'] ?? null,
                        'is_required' => $field['is_required'] ?? false,
                        'is_document_upload' => $fieldType === FormFieldTypes::FILE_UPLOAD
                            || ($field['is_document_upload'] ?? false),
                        'is_declaration' => $fieldType === FormFieldTypes::DECLARATION
                            || ($field['is_declaration'] ?? false),
                        'is_signature' => $fieldType === FormFieldTypes::SIGNATURE
                            || ($field['is_signature'] ?? false),
                        'min_length' => $field['min_length'] ?? null,
                        'max_length' => $field['max_length'] ?? null,
                        'min_value' => $field['min_value'] ?? null,
                        'max_value' => $field['max_value'] ?? null,
                        'pattern' => $field['pattern'] ?? null,
                        'validation' => isset($field['validation']) ? json_encode($field['validation']) : null,
                        'sort_order' => $field['sort_order'] ?? ($fieldIndex + 1) * 10,
                    ]);

                    $nameMap[$createdField->name] = $createdField->id;
                }
            }

            // Conditions reference fields by name, resolved to ids once every field exists.
            foreach ($sections as $section) {
                foreach ($section['fields'] as $field) {
                    $fieldModel = FormField::where('name', $field['name'])
                        ->whereIn('form_section_id', FormSection::where('form_version_id', $version->id)->pluck('id'))
                        ->first();

                    if (! $fieldModel) {
                        continue;
                    }

                    foreach ($field['conditions'] ?? [] as $condition) {
                        FieldCondition::create([
                            'form_field_id' => $fieldModel->id,
                            'source_field_id' => $nameMap[$condition['source_field_name']] ?? null,
                            'operator' => $condition['operator'] ?? 'equals',
                            'value' => $this->encodeOptions($condition['value'] ?? null),
                            'is_active' => true,
                        ]);
                    }
                }
            }

            // The form keeps its live published version while the new draft is
            // being prepared, so partners are never affected by an edit.
            FormStatus::sync($form);

            $this->audit($request, 'form.sections.replace', ApplicationForm::class, $form->id, 'Form sections replaced on version '.$version->version);
        });

        $version = $this->draftVersion($form->fresh());

        return $this->ok([
            'form' => $form->fresh(),
            'version' => $version,
            'sections' => $version ? $this->sectionTree($version->id) : [],
        ]);
    }

    public function publish(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.publish');

        $form = ApplicationForm::findOrFail($id);

        $draft = $this->draftVersion($form);

        if (! $draft) {
            return $this->fail('No draft version available to publish.', 422, ['form' => ['No draft version available to publish.']]);
        }

        $sectionCount = FormSection::where('form_version_id', $draft->id)->count();
        $fieldCount = FormField::whereIn('form_section_id', FormSection::where('form_version_id', $draft->id)->pluck('id'))->count();

        if ($sectionCount < 1 || $fieldCount < 1) {
            return $this->fail(
                'A form needs at least one section and one field before it can be published.',
                422,
                ['form' => ['A form needs at least one section and one field before it can be published.']]
            );
        }

        $version = DB::transaction(function () use ($form, $draft, $request) {
            $version = $draft;

            FormVersion::where('application_form_id', $form->id)
                ->where('status', 'published')
                ->where('id', '!=', $version->id)
                ->update(['status' => 'archived']);

            $version->status = 'published';
            $version->published_at = now();
            $version->save();

            // The newly published version becomes the live version.
            FormStatus::sync($form);

            $this->audit($request, 'form.publish', ApplicationForm::class, $form->id, 'Form published: version '.$version->version, ['status' => 'draft'], ['status' => 'published']);

            return $version;
        });

        return $this->ok([
            'form' => $form->fresh(),
            'version' => $version,
        ]);
    }

    public function unpublish(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.publish');

        $form = ApplicationForm::findOrFail($id);

        DB::transaction(function () use ($form, $request) {
            FormVersion::where('application_form_id', $form->id)
                ->where('status', 'published')
                ->update(['status' => 'archived']);

            // Without a published version the form is a draft again.
            FormStatus::sync($form);

            $this->audit($request, 'form.unpublish', ApplicationForm::class, $form->id, 'Form unpublished: '.$form->title, ['status' => 'published'], ['status' => 'draft']);
        });

        return $this->ok($form->fresh());
    }

    public function duplicate(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.create');

        $form = ApplicationForm::findOrFail($id);

        $copy = DB::transaction(function () use ($form, $request) {
            $copy = ApplicationForm::create([
                'service_id' => $form->service_id,
                'product_id' => $form->product_id,
                'title' => $form->title.' (Copy)',
                'slug' => CodeGenerator::uniqueSlug('application_forms', 'slug', $form->title.' copy'),
                'description' => $form->description,
                'instructions' => $form->instructions,
                'status' => 'draft',
                'current_version' => 1,
                'generated_by' => $form->generated_by,
                'ai_prompt' => $form->ai_prompt,
            ]);

            $version = FormVersion::create([
                'application_form_id' => $copy->id,
                'version' => 1,
                'status' => 'draft',
                'notes' => 'Duplicated from form #'.$form->id,
                'created_by' => $request->user()->id,
            ]);

            $sourceVersion = FormVersion::where('application_form_id', $form->id)
                ->where('version', $form->current_version)
                ->first();

            if ($sourceVersion) {
                $this->copyVersionContent($sourceVersion->id, $version->id);
            }

            $this->audit($request, 'form.duplicate', ApplicationForm::class, $copy->id, 'Form duplicated from #'.$form->id, [], $copy->toArray());

            return $copy;
        });

        return $this->ok($copy, 201);
    }

    public function preview(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'forms.view');

        $form = ApplicationForm::findOrFail($id);

        $versions = FormVersion::where('application_form_id', $form->id)->orderBy('version')->get();

        $version = null;

        if ($request->filled('version')) {
            $version = $versions->firstWhere('version', (int) $request->input('version'));
        }

        if (! $version) {
            $version = $versions->firstWhere('status', 'published') ?? $versions->firstWhere('status', 'draft') ?? $versions->last();
        }

        return $this->ok([
            'form' => $form,
            'version' => $version,
            'sections' => $version ? $this->sectionTree($version->id) : [],
        ]);
    }

    protected function draftVersion(ApplicationForm $form): ?FormVersion
    {
        return FormVersion::where('application_form_id', $form->id)
            ->where('status', 'draft')
            ->orderByDesc('version')
            ->first();
    }

    /**
     * Copy sections / fields / conditions from one version to another.
     */
    protected function copyVersionContent(int $sourceVersionId, int $targetVersionId): void
    {
        $sections = FormSection::where('form_version_id', $sourceVersionId)->orderBy('sort_order')->get();

        $nameMap = [];

        foreach ($sections as $section) {
            $newSection = FormSection::create([
                'form_version_id' => $targetVersionId,
                'title' => $section->title,
                'description' => $section->description,
                'sort_order' => $section->sort_order,
            ]);

            $fields = FormField::where('form_section_id', $section->id)->orderBy('sort_order')->get();

            foreach ($fields as $field) {
                $newField = FormField::create([
                    'form_section_id' => $newSection->id,
                    'label' => $field->label,
                    'name' => $field->name,
                    'field_type' => $field->field_type,
                    'options' => $field->options,
                    'help_text' => $field->help_text,
                    'placeholder' => $field->placeholder,
                    'is_required' => $field->is_required,
                    'is_document_upload' => $field->is_document_upload,
                    'is_declaration' => $field->is_declaration,
                    'is_signature' => $field->is_signature,
                    'min_length' => $field->min_length,
                    'max_length' => $field->max_length,
                    'min_value' => $field->min_value,
                    'max_value' => $field->max_value,
                    'pattern' => $field->pattern,
                    'validation' => $field->validation,
                    'sort_order' => $field->sort_order,
                ]);

                $nameMap[$field->id] = $newField->id;
                $nameMap['name:'.$field->name] = $newField->id;
            }
        }

        $sourceFieldIds = array_keys(array_filter($nameMap, fn ($key) => is_int($key), ARRAY_FILTER_USE_KEY));

        if ($sourceFieldIds === []) {
            return;
        }

        foreach (FieldCondition::whereIn('form_field_id', $sourceFieldIds)->get() as $condition) {
            FieldCondition::create([
                'form_field_id' => $nameMap[$condition->form_field_id],
                'source_field_id' => $condition->source_field_id ? ($nameMap[$condition->source_field_id] ?? null) : null,
                'operator' => $condition->operator,
                'value' => $condition->value,
                'is_active' => $condition->is_active,
            ]);
        }
    }

    /**
     * Build the sections -> fields -> conditions tree.
     */
    protected function sectionTree(int $versionId): array
    {
        $sections = FormSection::where('form_version_id', $versionId)->orderBy('sort_order')->orderBy('id')->get();

        $fields = FormField::whereIn('form_section_id', $sections->pluck('id'))->orderBy('sort_order')->orderBy('id')->get();

        $conditions = FieldCondition::whereIn('form_field_id', $fields->pluck('id'))->get();

        $fieldsBySection = $fields->groupBy('form_section_id');
        $conditionsByField = $conditions->groupBy('form_field_id');

        $sourceNames = [];
        foreach ($fields as $field) {
            $sourceNames[$field->id] = $field->name;
        }

        $out = [];

        foreach ($sections as $section) {
            $sectionFields = [];

            foreach ($fieldsBySection->get($section->id, collect()) as $field) {
                $fieldConditions = [];

                foreach ($conditionsByField->get($field->id, collect()) as $condition) {
                    $fieldConditions[] = [
                        'id' => $condition->id,
                        'source_field_id' => $condition->source_field_id,
                        'source_field_name' => $sourceNames[$condition->source_field_id] ?? null,
                        'operator' => $condition->operator,
                        'value' => $condition->value,
                        'is_active' => $condition->is_active,
                    ];
                }

                $data = $field->toArray();
                $data['options'] = $this->decodeOptions($field->options);
                $data['validation'] = $field->validation ? json_decode($field->validation, true) : null;
                $data['conditions'] = $fieldConditions;

                // Aliases so the API contract matches what the dynamic form
                // renderer expects: type / key / required / is_document.
                $data['type'] = $field->field_type;
                $data['key'] = $field->name;
                $data['required'] = (bool) $field->is_required;
                $data['is_document'] = (bool) $field->is_document_upload;

                $sectionFields[] = $data;
            }

            $out[] = [
                'id' => $section->id,
                'title' => $section->title,
                'description' => $section->description,
                'sort_order' => $section->sort_order,
                'fields' => $sectionFields,
            ];
        }

        return $out;
    }

    protected function encodeOptions(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        if (is_array($value)) {
            return json_encode($value);
        }

        return (string) $value;
    }

    protected function decodeOptions(?string $value): mixed
    {
        if ($value === null || $value === '') {
            return null;
        }

        $decoded = json_decode($value, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $value;
    }
}
