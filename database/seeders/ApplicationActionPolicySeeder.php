<?php

namespace Database\Seeders;

use App\Models\ApplicationActionPolicy;
use App\Services\ApplicationActionService;
use Illuminate\Database\Seeder;

/**
 * Seeds the admin managed partner application action matrix.
 *
 * The rows match the built in defaults of `ApplicationActionService`, so an
 * admin can open the matrix and change any single cell without a code
 * release. The seeder is idempotent: it updates an existing row instead of
 * creating a duplicate.
 */
class ApplicationActionPolicySeeder extends Seeder
{
    public function run(): void
    {
        $sort = 0;

        foreach (ApplicationActionService::defaults() as $actionKey => $definition) {
            $catalogue = ApplicationActionService::CATALOGUE[$actionKey] ?? null;

            if (! $catalogue) {
                continue;
            }

            $rows = [];

            // An empty service type list means the rule applies to every
            // service type, which is stored as an empty string.
            $serviceTypes = $definition['service_types'] === [] ? [''] : $definition['service_types'];

            foreach ($definition['statuses'] as $status) {
                foreach ($serviceTypes as $serviceType) {
                    $rows[] = [$status, $serviceType];
                }
            }

            // A rule that covers every status and every service type is stored
            // once as a wildcard row rather than once per status.
            if ($definition['statuses'] === ApplicationActionService::STATUSES && $definition['service_types'] === []) {
                $rows = [['', '']];
            }

            foreach ($rows as [$status, $serviceType]) {
                ApplicationActionPolicy::updateOrCreate(
                    [
                        'action_key' => $actionKey,
                        'status_code' => $status,
                        'service_type_code' => $serviceType,
                    ],
                    [
                        'label' => $catalogue['label'],
                        'is_enabled' => true,
                        'requires_permission' => null,
                        'placement' => $catalogue['placement'] ?? 'menu',
                        'requires_confirmation' => (bool) ($catalogue['confirmation'] ?? false),
                        'sort_order' => $sort,
                    ],
                );
            }

            $sort++;
        }
    }
}
