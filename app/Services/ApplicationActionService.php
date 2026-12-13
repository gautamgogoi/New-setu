<?php

namespace App\Services;

use App\Models\Application;
use App\Models\ApplicationActionPolicy;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Decides which partner facing actions are available on an application.
 *
 * The rules come from three places, in this order:
 *
 *  1. The admin managed matrix in `application_action_policies`. It is keyed
 *     by action, application status and service type, and an admin can flip
 *     any single cell without a code change.
 *  2. The capability flags of the service type. A service that does not
 *     support an application form never offers an edit button, and a free
 *     service never offers a payment action.
 *  3. Runtime guards such as "only a paid application has a receipt" or
 *     "a terminal application cannot be cancelled".
 *
 * The frontend only renders what this service returns. Every mutation
 * endpoint calls `assertAllowed()` before it does anything, so hiding a
 * button is a convenience and never the security control.
 */
class ApplicationActionService
{
    /**
     * The action catalogue.
     *
     * `placement` decides where the button sits:
     *   primary   - always visible on the card and on the table row
     *   secondary - visible next to the primary action
     *   menu      - inside the "more actions" dropdown
     *
     * @var array<string, array{label:string, placement:string, confirmation?:bool, guard?:string}>
     */
    public const CATALOGUE = [
        'view_details' => ['label' => 'View Details', 'placement' => 'secondary'],
        'track_application' => ['label' => 'Track Application', 'placement' => 'secondary'],
        'upload_documents' => ['label' => 'Upload Documents', 'placement' => 'primary'],
        'edit_application' => ['label' => 'Edit Application', 'placement' => 'primary'],
        'continue_application' => ['label' => 'Continue Application', 'placement' => 'primary'],
        'confirm_payment' => ['label' => 'Confirm Payment', 'placement' => 'primary'],
        'download_receipt' => ['label' => 'Download Receipt', 'placement' => 'secondary'],
        'download_summary' => ['label' => 'Download Summary', 'placement' => 'menu'],
        'copy_application_id' => ['label' => 'Copy Application ID', 'placement' => 'menu'],
        'contact_support' => ['label' => 'Contact Support', 'placement' => 'menu'],
        'cancel_application' => ['label' => 'Cancel Application', 'placement' => 'menu', 'confirmation' => true],
        'copy_referral_link' => ['label' => 'Copy Referral Link', 'placement' => 'secondary'],
        'track_referral' => ['label' => 'Track Referral', 'placement' => 'secondary'],
    ];

    /**
     * The statuses an application can be in. Used to seed the matrix.
     *
     * @var array<int, string>
     */
    public const STATUSES = [
        'DRAFT',
        'NEW',
        'SUBMITTED',
        'UNDER_REVIEW',
        'DOCUMENT_REQUIRED',
        'DOCUMENT_VERIFICATION',
        'APPROVED',
        'IN_PROCESS',
        'DISBURSED',
        'COMPLETED',
        'REJECTED',
        'CANCELLED',
        'ON_HOLD',
    ];

    /**
     * Statuses that can no longer change.
     *
     * @var array<int, string>
     */
    public const TERMINAL_STATUSES = ['COMPLETED', 'REJECTED', 'CANCELLED'];

    /**
     * The seed matrix.
     *
     * Each entry is `action_key => [statuses => [...], service_types => [...]]`.
     * An empty `service_types` list means the rule applies to every service
     * type, and an empty `statuses` list means the rule applies to every
     * status.
     *
     * @return array<string, array{statuses: array<int, string>, service_types: array<int, string>}>
     */
    public static function defaults(): array
    {
        return [
            // Reading the record is always allowed.
            'view_details' => ['statuses' => self::STATUSES, 'service_types' => []],
            'track_application' => ['statuses' => self::STATUSES, 'service_types' => []],
            'contact_support' => ['statuses' => self::STATUSES, 'service_types' => []],
            'copy_application_id' => ['statuses' => self::STATUSES, 'service_types' => []],
            'download_summary' => ['statuses' => self::STATUSES, 'service_types' => []],

            // A draft is the only record a partner may continue.
            'continue_application' => ['statuses' => ['DRAFT'], 'service_types' => []],

            // Editing is only sensible while the request is still being shaped.
            'edit_application' => [
                'statuses' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED'],
                'service_types' => [],
            ],

            // Documents can be added while the request is open.
            'upload_documents' => [
                'statuses' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'DOCUMENT_VERIFICATION'],
                'service_types' => [],
            ],

            // A receipt only exists once the service charge has been taken.
            'download_receipt' => [
                'statuses' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'DOCUMENT_VERIFICATION', 'APPROVED', 'IN_PROCESS', 'DISBURSED', 'COMPLETED'],
                'service_types' => [],
            ],

            // A partner may still settle the charge while it is open.
            'confirm_payment' => [
                'statuses' => ['NEW', 'SUBMITTED', 'DOCUMENT_REQUIRED'],
                'service_types' => [],
            ],

            // Cancelling is only possible before the file reaches the back office.
            'cancel_application' => [
                'statuses' => ['NEW', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_REQUIRED', 'ON_HOLD'],
                'service_types' => [],
            ],

            // Referral services do not run an internal application workflow.
            'copy_referral_link' => [
                'statuses' => self::STATUSES,
                'service_types' => ['external_referral'],
            ],
            'track_referral' => [
                'statuses' => self::STATUSES,
                'service_types' => ['external_referral'],
            ],
        ];
    }

    /**
     * The service types that never run a partner facing application workflow.
     *
     * @var array<int, string>
     */
    private const NON_APPLICATION_SERVICE_TYPES = [
        'external_referral',
        'free_information',
        'lead_generation',
        'document_download',
        'enquiry_based',
        'appointment_service',
    ];

    /**
     * Resolve the actions available on an application.
     *
     * @return array<int, array{key:string,label:string,placement:string,requires_confirmation:bool}>
     */
    public function actionsFor(Application $application, User $user): array
    {
        $status = strtoupper((string) $application->status);
        $serviceType = $this->serviceTypeCode($application);
        $policies = $this->policies();

        $actions = [];

        foreach (self::CATALOGUE as $key => $definition) {
            $policy = $this->resolvePolicy($policies, $key, $status, $serviceType);

            if ($policy === null || ! $policy->is_enabled) {
                continue;
            }

            if ($policy->requires_permission && ! $user->hasPermission($policy->requires_permission)) {
                continue;
            }

            if (! $this->passesGuard($key, $application, $serviceType)) {
                continue;
            }

            $actions[] = [
                'key' => $key,
                'label' => $policy->label ?: $definition['label'],
                'placement' => $policy->placement ?: $definition['placement'],
                'requires_confirmation' => (bool) $policy->requires_confirmation,
            ];
        }

        usort($actions, function (array $a, array $b) {
            $order = ['primary' => 0, 'secondary' => 1, 'menu' => 2];

            return [$order[$a['placement']] ?? 3, $a['key']] <=> [$order[$b['placement']] ?? 3, $b['key']];
        });

        return $actions;
    }

    /**
     * The action keys available on an application.
     *
     * @return array<int, string>
     */
    public function actionKeys(Application $application, User $user): array
    {
        return array_map(fn (array $action) => $action['key'], $this->actionsFor($application, $user));
    }

    /**
     * Abort unless the action is permitted on this application.
     */
    public function assertAllowed(Application $application, User $user, string $actionKey): void
    {
        if (! in_array($actionKey, $this->actionKeys($application, $user), true)) {
            abort(403, 'This action is not available for application '.$application->application_code.'.');
        }
    }

    /**
     * Whether a single action is permitted.
     */
    public function isAllowed(Application $application, User $user, string $actionKey): bool
    {
        return in_array($actionKey, $this->actionKeys($application, $user), true);
    }

    /**
     * The service type code of the application, resolved from the catalogue.
     */
    public function serviceTypeCode(Application $application): string
    {
        $service = $application->relationLoaded('service') ? $application->service : $application->service()->first();

        return (string) ($service?->service_type ?: 'internal_application');
    }

    /**
     * The service type record, when it exists.
     */
    public function serviceType(Application $application): ?ServiceType
    {
        $code = $this->serviceTypeCode($application);

        return ServiceType::where('code', $code)->first();
    }

    /**
     * Runtime guards that no status matrix can express.
     */
    private function passesGuard(string $key, Application $application, string $serviceType): bool
    {
        $status = strtoupper((string) $application->status);
        $isPaid = $this->isPaid($application, $serviceType);
        $type = $this->serviceType($application);

        // A service that does not run an application workflow never offers
        // the actions that belong to one.
        if (in_array($key, ['edit_application', 'continue_application', 'upload_documents'], true)
            && $type
            && ! $type->supports_application_form) {
            return false;
        }

        // A free service never shows a payment or receipt action.
        if (! $isPaid && in_array($key, ['download_receipt', 'confirm_payment'], true)) {
            return false;
        }

        // A referral is tracked through the referral tools, not the
        // application workflow.
        if ($serviceType === 'external_referral' && in_array($key, ['edit_application', 'continue_application', 'upload_documents', 'download_receipt', 'confirm_payment'], true)) {
            return false;
        }

        // A terminal application cannot be cancelled.
        if ($key === 'cancel_application' && in_array($status, self::TERMINAL_STATUSES, true)) {
            return false;
        }

        // A receipt only exists once the service charge has been taken.
        if ($key === 'download_receipt' && ! $application->wallet_transaction_id) {
            return false;
        }

        // Payment confirmation only applies when the charge has not been
        // collected yet.
        if ($key === 'confirm_payment' && $application->wallet_transaction_id) {
            return false;
        }

        return true;
    }

    /**
     * Whether the application carries a real charge.
     */
    private function isPaid(Application $application, string $serviceType): bool
    {
        if (in_array($serviceType, ['free_information', 'document_download'], true)) {
            return false;
        }

        return (float) $application->service_charge > 0;
    }

    /**
     * All policy rows, keyed by action.
     *
     * When an action has no row in the database yet the built in defaults are
     * used, so a fresh installation behaves correctly before an admin has
     * opened the matrix.
     *
     * @return Collection<string, Collection<int, ApplicationActionPolicy>>
     */
    private function policies(): Collection
    {
        $stored = ApplicationActionPolicy::query()->get()->groupBy('action_key');

        $defaults = self::defaults();

        foreach (array_keys(self::CATALOGUE) as $actionKey) {
            if ($stored->has($actionKey)) {
                continue;
            }

            $stored->put($actionKey, $this->defaultPolicies($actionKey, $defaults[$actionKey] ?? null));
        }

        return $stored;
    }

    /**
     * Turn the built in defaults into rows that look like stored rows.
     *
     * @param  array{statuses: array<int, string>, service_types: array<int, string>}|null  $definition
     * @return Collection<int, ApplicationActionPolicy>
     */
    private function defaultPolicies(string $actionKey, ?array $definition): Collection
    {
        if (! $definition) {
            return collect();
        }

        $rows = collect();

        // A rule that covers every status and every service type is stored
        // once as a wildcard row rather than once per status.
        if ($definition['statuses'] === self::STATUSES && $definition['service_types'] === []) {
            $rows->push($this->syntheticPolicy($actionKey, '', ''));

            return $rows;
        }

        foreach ($definition['statuses'] as $status) {
            foreach ($definition['service_types'] as $serviceType) {
                $rows->push($this->syntheticPolicy($actionKey, $status, $serviceType));
            }
        }

        return $rows;
    }

    /**
     * An in-memory policy row.
     */
    private function syntheticPolicy(string $actionKey, string $status, string $serviceType): ApplicationActionPolicy
    {
        $policy = new ApplicationActionPolicy();
        $policy->action_key = $actionKey;
        $policy->label = self::CATALOGUE[$actionKey]['label'] ?? ucwords(str_replace('_', ' ', $actionKey));
        $policy->status_code = $status;
        $policy->service_type_code = $serviceType;
        $policy->is_enabled = true;
        $policy->requires_permission = null;
        $policy->placement = self::CATALOGUE[$actionKey]['placement'] ?? 'menu';
        $policy->requires_confirmation = (bool) (self::CATALOGUE[$actionKey]['confirmation'] ?? false);
        $policy->sort_order = 0;

        return $policy;
    }

    /**
     * Pick the most specific policy row for an action.
     *
     * A row that names both the status and the service type is the most
     * specific and always wins. After that a row that names the status beats
     * a row that names only the service type, and a fully generic row is the
     * fallback. This is what lets an admin switch off a single action for a
     * single status without disturbing the rest of the matrix.
     */
    private function resolvePolicy(Collection $policies, string $actionKey, string $status, string $serviceType): ?ApplicationActionPolicy
    {
        $rows = $policies->get($actionKey);

        if (! $rows || $rows->isEmpty()) {
            return null;
        }

        $best = null;
        $bestScore = -1;

        foreach ($rows as $row) {
            $statusMatches = $row->status_code === '' || $row->status_code === $status;

            if (! $statusMatches) {
                continue;
            }

            $typeMatches = $row->service_type_code === '' || $row->service_type_code === $serviceType;

            if (! $typeMatches) {
                continue;
            }

            $score = ($row->status_code !== '' ? 2 : 0) + ($row->service_type_code !== '' ? 1 : 0);

            if ($score > $bestScore) {
                $bestScore = $score;
                $best = $row;
            }
        }

        return $best;
    }

    /**
     * The service types that do not run an internal application workflow.
     *
     * @return array<int, string>
     */
    public static function nonApplicationServiceTypes(): array
    {
        return self::NON_APPLICATION_SERVICE_TYPES;
    }
}
