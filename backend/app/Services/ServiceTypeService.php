<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\ServiceType;

/**
 * The admin managed service type vocabulary.
 *
 * The built-in types are seeded from the marketplace vocabulary, and an
 * authorised admin can add further types from the admin panel. The composer
 * and the Partner marketplace both read the labels from here, so the
 * frontend never carries a copy of the vocabulary.
 */
class ServiceTypeService
{
    /**
     * The built-in vocabulary, keyed by the code stored on a service.
     *
     * @var array<string, array<string, mixed>>
     */
    public const BUILT_IN = [
        'internal_application' => [
            'label' => 'Assisted Application',
            'icon' => 'ClipboardList',
            'supports_application_form' => true,
            'supports_document_requirements' => true,
            'supports_referral' => false,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'direct_application' => [
            'label' => 'Direct Application',
            'icon' => 'FileCheck2',
            'supports_application_form' => true,
            'supports_document_requirements' => true,
            'supports_referral' => false,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'external_referral' => [
            'label' => 'External Referral',
            'icon' => 'Link2',
            'supports_application_form' => false,
            'supports_document_requirements' => false,
            'supports_referral' => true,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'free_information' => [
            'label' => 'Free Service',
            'icon' => 'FileText',
            'supports_application_form' => false,
            'supports_document_requirements' => true,
            'supports_referral' => false,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'paid_service' => [
            'label' => 'Paid Service',
            'icon' => 'WalletCards',
            'supports_application_form' => true,
            'supports_document_requirements' => true,
            'supports_referral' => false,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'lead_generation' => [
            'label' => 'Lead Generation',
            'icon' => 'UsersRound',
            'supports_application_form' => false,
            'supports_document_requirements' => false,
            'supports_referral' => false,
            'supports_lead_form' => true,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'document_download' => [
            'label' => 'Document / Download',
            'icon' => 'FileStack',
            'supports_application_form' => false,
            'supports_document_requirements' => false,
            'supports_referral' => false,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => false,
        ],
        'enquiry_based' => [
            'label' => 'Enquiry-Based Service',
            'icon' => 'MessageSquare',
            'supports_application_form' => false,
            'supports_document_requirements' => false,
            'supports_referral' => false,
            'supports_lead_form' => true,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
        'appointment_service' => [
            'label' => 'Consultation',
            'icon' => 'CalendarClock',
            'supports_application_form' => false,
            'supports_document_requirements' => false,
            'supports_referral' => false,
            'supports_lead_form' => false,
            'supports_pricing' => true,
            'supports_commission' => true,
        ],
    ];

    /**
     * All active service types, ordered for the composer.
     *
     * @return \Illuminate\Support\Collection<int, ServiceType>
     */
    public function activeTypes()
    {
        $this->ensureBuiltIn();

        return ServiceType::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
    }

    /**
     * The label shown for a service type code.
     *
     * Falls back to the built-in vocabulary so an existing service keeps a
     * readable label even before the type row is seeded.
     */
    public function label(string $code): ?string
    {
        if ($code === '') {
            return null;
        }

        $type = ServiceType::where('code', $code)->first();

        if ($type) {
            return $type->label;
        }

        return self::BUILT_IN[$code]['label'] ?? null;
    }

    /**
     * The capability flags for a service type code.
     *
     * @return array<string, mixed>
     */
    public function capabilities(string $code): array
    {
        $type = ServiceType::where('code', $code)->first();

        if ($type) {
            return [
                'supports_application_form' => (bool) $type->supports_application_form,
                'supports_document_requirements' => (bool) $type->supports_document_requirements,
                'supports_referral' => (bool) $type->supports_referral,
                'supports_lead_form' => (bool) $type->supports_lead_form,
                'supports_pricing' => (bool) $type->supports_pricing,
                'supports_commission' => (bool) $type->supports_commission,
            ];
        }

        $builtIn = self::BUILT_IN[$code] ?? [];

        return [
            'supports_application_form' => (bool) ($builtIn['supports_application_form'] ?? false),
            'supports_document_requirements' => (bool) ($builtIn['supports_document_requirements'] ?? false),
            'supports_referral' => (bool) ($builtIn['supports_referral'] ?? false),
            'supports_lead_form' => (bool) ($builtIn['supports_lead_form'] ?? false),
            'supports_pricing' => (bool) ($builtIn['supports_pricing'] ?? true),
            'supports_commission' => (bool) ($builtIn['supports_commission'] ?? true),
        ];
    }

    /**
     * Ensure the built-in service types exist without overwriting any
     * administrator-edited labels, capabilities or active flags.
     *
     * This is also called by the composer options endpoint so existing
     * installations receive the required vocabulary without a manual seeder.
     */
    public function ensureBuiltIn(): void
    {
        $sort = 0;

        foreach (self::BUILT_IN as $code => $definition) {
            $sort += 10;

            ServiceType::firstOrCreate(
                ['code' => $code],
                [
                    'label' => $definition['label'],
                    'description' => null,
                    'icon' => $definition['icon'],
                    'supports_application_form' => $definition['supports_application_form'],
                    'supports_document_requirements' => $definition['supports_document_requirements'],
                    'supports_referral' => $definition['supports_referral'],
                    'supports_lead_form' => $definition['supports_lead_form'],
                    'supports_pricing' => $definition['supports_pricing'],
                    'supports_commission' => $definition['supports_commission'],
                    'is_active' => true,
                    'is_system' => true,
                    'sort_order' => $sort,
                ],
            );
        }
    }

    /**
     * Seed the built-in vocabulary. Existing rows are updated, never
     * duplicated, so the seeder is safe to run again.
     */
    public function seedBuiltIn(): void
    {
        $sort = 0;

        foreach (self::BUILT_IN as $code => $definition) {
            $sort += 10;

            ServiceType::updateOrCreate(
                ['code' => $code],
                [
                    'label' => $definition['label'],
                    'description' => null,
                    'icon' => $definition['icon'],
                    'supports_application_form' => $definition['supports_application_form'],
                    'supports_document_requirements' => $definition['supports_document_requirements'],
                    'supports_referral' => $definition['supports_referral'],
                    'supports_lead_form' => $definition['supports_lead_form'],
                    'supports_pricing' => $definition['supports_pricing'],
                    'supports_commission' => $definition['supports_commission'],
                    'is_active' => true,
                    'is_system' => true,
                    'sort_order' => $sort,
                ],
            );
        }
    }

    /**
     * Record an audit trail entry for a service type change.
     */
    public function auditChange(?ServiceType $type, string $action, array $old = [], array $new = []): void
    {
        AuditLog::create([
            'action' => $action,
            'subject_type' => ServiceType::class,
            'subject_id' => $type?->id,
            'description' => 'Service type '.($type?->label ?? 'record').' '.str_replace('_', ' ', $action),
            'old_values' => $old === [] ? null : $old,
            'new_values' => $new === [] ? null : $new,
        ]);
    }
}
