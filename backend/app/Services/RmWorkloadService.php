<?php

namespace App\Services;

use App\Models\Application;
use App\Models\ApplicationAssignment;
use App\Models\RelationshipManager;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RmWorkloadService
{
    private const CLOSED_STATUSES = ['COMPLETED', 'CANCELLED', 'REJECTED'];

    public function activeCasesQuery()
    {
        return Application::query()->whereNotIn('status', self::CLOSED_STATUSES);
    }

    public function workload(RelationshipManager $rm): int
    {
        return $this->activeCasesQuery()->where('assigned_rm_id', $rm->id)->count();
    }

    public function eligibleManagers(?array $excludeIds = null): Collection
    {
        $query = RelationshipManager::query()
            ->with('user:id,name,email,status,role_id')
            ->where('status', 'active')
            ->where('availability_status', 'available')
            ->whereHas('user', function ($q) {
                $q->where('status', 'active')->whereHas('role', fn ($role) => $role->where('slug', 'relationship_manager'));
            });

        if ($excludeIds) {
            $query->whereNotIn('id', $excludeIds);
        }

        return $query->get()->map(function (RelationshipManager $rm) {
            $rm->active_cases_count = $this->workload($rm);
            $rm->capacity = max(1, (int) ($rm->workload_limit ?: 50));
            return $rm;
        })->sort(function ($a, $b) {
            $loadA = $a->active_cases_count / $a->capacity;
            $loadB = $b->active_cases_count / $b->capacity;
            return ($loadA <=> $loadB) ?: ($a->id <=> $b->id);
        })->values();
    }

    public function assignNewCase(Application $application, ?int $actorId = null): ?RelationshipManager
    {
        return DB::transaction(function () use ($application, $actorId) {
            $managers = $this->eligibleManagers();
            $manager = $managers->first();

            if (! $manager) {
                $this->recordAssignment($application, null, $actorId, 'No available RM; routed to Admin Unassigned Queue.');
                return null;
            }

            $manager = RelationshipManager::whereKey($manager->id)->lockForUpdate()->firstOrFail();
            if ($manager->availability_status !== 'available' || $manager->status !== 'active') {
                // A concurrent leave/availability change occurred; choose again.
                $manager = $this->eligibleManagers()->first();
            }

            if (! $manager) {
                $this->recordAssignment($application, null, $actorId, 'No available RM after availability recheck; routed to Admin Unassigned Queue.');
                return null;
            }

            $application->forceFill(['assigned_rm_id' => $manager->id])->save();
            $this->recordAssignment($application, $manager, $actorId, 'Automatically assigned by least-loaded available RM routing.');
            return $manager;
        });
    }

    public function transferCase(
        Application $application,
        ?RelationshipManager $target,
        ?int $actorId,
        string $reason,
        string $type = 'manual',
        ?string $batchId = null
    ): void {
        $application = Application::whereKey($application->id)->lockForUpdate()->firstOrFail();
        if ($target && ($target->status !== 'active' || $target->availability_status !== 'available' || $target->user?->status !== 'active')) {
            throw ValidationException::withMessages(['relationship_manager_id' => 'The selected RM is not currently available.']);
        }

        $fromId = $application->assigned_rm_id ? (int) $application->assigned_rm_id : null;
        $toId = $target?->id;
        if ($fromId === $toId) {
            throw ValidationException::withMessages(['relationship_manager_id' => 'This case is already assigned to the selected RM.']);
        }

        $application->forceFill(['assigned_rm_id' => $toId])->save();
        $this->recordAssignment($application, $target, $actorId, $reason);
        DB::table('application_assignment_transfers')->insert([
            'batch_id' => $batchId,
            'application_id' => $application->id,
            'from_rm_id' => $fromId,
            'to_rm_id' => $toId,
            'assigned_by' => $actorId,
            'reason' => $reason,
            'transfer_type' => $type,
            'created_at' => now(),
        ]);
    }

    public function markUnavailableAndTransfer(
        RelationshipManager $source,
        ?RelationshipManager $preferredBackup,
        ?int $actorId,
        string $reason,
        string $availabilityStatus = 'on_leave',
        ?string $leaveStartsAt = null,
        ?string $leaveEndsAt = null,
        ?int $backupRmId = null
    ): array {
        if (! in_array($availabilityStatus, ['on_leave', 'unavailable'], true)) {
            throw ValidationException::withMessages(['availability_status' => 'Invalid unavailable status.']);
        }

        return DB::transaction(function () use ($source, $preferredBackup, $actorId, $reason, $availabilityStatus, $leaveStartsAt, $leaveEndsAt, $backupRmId) {
            $source = RelationshipManager::whereKey($source->id)->lockForUpdate()->firstOrFail();

            // Reuse the same leave batch when Admin repeats the action or adds
            // newly assigned cases during an existing leave. This prevents an
            // empty second batch from hiding the original transfer history.
            $existingLeaveBatch = $availabilityStatus === 'on_leave' && $source->availability_status === 'on_leave'
                ? DB::table('application_assignment_transfers')
                    ->where('from_rm_id', $source->id)
                    ->where('transfer_type', 'leave_transfer')
                    ->whereNotNull('batch_id')
                    ->orderByDesc('created_at')
                    ->value('batch_id')
                : null;

            $source->forceFill([
                'availability_status' => $availabilityStatus,
                'availability_note' => $reason,
                'leave_starts_at' => $availabilityStatus === 'on_leave' ? ($leaveStartsAt ?: $source->leave_starts_at ?: now()) : null,
                'leave_ends_at' => $availabilityStatus === 'on_leave' ? $leaveEndsAt : null,
                'backup_rm_id' => $availabilityStatus === 'on_leave' ? $backupRmId : null,
            ])->save();

            $cases = $this->activeCasesQuery()
                ->where('assigned_rm_id', $source->id)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $batchId = $existingLeaveBatch ?: (string) Str::uuid();
            $transferType = $availabilityStatus === 'on_leave' ? 'leave_transfer' : 'unavailable_transfer';
            $targets = collect();
            $available = $this->eligibleManagers([$source->id]);

            if ($preferredBackup && $available->contains('id', $preferredBackup->id)) {
                $backupLoadAfterTransfer = $this->workload($preferredBackup) + $cases->count();
                $targets = $backupLoadAfterTransfer <= max(1, (int) ($preferredBackup->workload_limit ?: 50))
                    ? collect([$preferredBackup])
                    : $available;
            } else {
                $targets = $available;
            }

            $counts = [];
            foreach ($cases as $case) {
                $target = $targets->sortBy(function ($candidate) {
                    $capacity = max(1, (int) ($candidate->workload_limit ?: 50));
                    $load = (int) ($candidate->active_cases_count ?? $this->workload($candidate));
                    return $load / $capacity;
                })->first();

                if ($target) {
                    $target->active_cases_count = (int) ($target->active_cases_count ?? $this->workload($target)) + 1;
                }

                $this->transferCase($case, $target, $actorId, $reason, $transferType, $batchId);
                $key = $target ? (string) $target->id : 'admin_queue';
                $counts[$key] = ($counts[$key] ?? 0) + 1;
            }

            return [
                'transferred' => $cases->count(),
                'batch_id' => $batchId,
                'distribution' => $counts,
                'availability_status' => $availabilityStatus,
            ];
        });
    }

    /**
     * Restore only the still-open applications moved by the most recent leave
     * batch for this RM. A case deliberately reassigned after the leave transfer
     * is left with its newer owner. Application IDs never change, so all case
     * documents, notes, messages, payments and timeline records remain intact.
     */
    public function restoreCasesAfterLeave(RelationshipManager $source, ?int $actorId, string $reason): array
    {
        return DB::transaction(function () use ($source, $actorId, $reason) {
            $source = RelationshipManager::whereKey($source->id)->lockForUpdate()->firstOrFail();
            $wasOnLeave = $source->availability_status === 'on_leave';

            $source->forceFill([
                'availability_status' => 'available',
                'availability_note' => $reason,
            ])->save();

            if (! $wasOnLeave) {
                $source->forceFill([
                    'leave_starts_at' => null,
                    'leave_ends_at' => null,
                    'backup_rm_id' => null,
                ])->save();

                return ['restored' => 0, 'skipped' => 0, 'batch_id' => null, 'distribution' => []];
            }

            $leaveBatch = DB::table('application_assignment_transfers')
                ->where('from_rm_id', $source->id)
                ->where('transfer_type', 'leave_transfer')
                ->whereNotNull('batch_id')
                ->orderByDesc('created_at')
                ->value('batch_id');

            if (! $leaveBatch) {
                $source->forceFill([
                    'leave_starts_at' => null,
                    'leave_ends_at' => null,
                    'backup_rm_id' => null,
                ])->save();

                return ['restored' => 0, 'skipped' => 0, 'batch_id' => null, 'distribution' => []];
            }

            $transfers = DB::table('application_assignment_transfers')
                ->where('batch_id', $leaveBatch)
                ->where('from_rm_id', $source->id)
                ->where('transfer_type', 'leave_transfer')
                ->orderBy('id')
                ->get();

            $returnBatch = (string) Str::uuid();
            $restored = 0;
            $skipped = 0;

            foreach ($transfers as $transfer) {
                $case = Application::whereKey($transfer->application_id)
                    ->whereNotIn('status', self::CLOSED_STATUSES)
                    ->lockForUpdate()
                    ->first();

                if (! $case) {
                    // Closed leads remain closed and are never restored.
                    $skipped++;
                    continue;
                }

                $currentOwnerId = $case->assigned_rm_id ? (int) $case->assigned_rm_id : null;
                $transferredOwnerId = $transfer->to_rm_id ? (int) $transfer->to_rm_id : null;

                // Any later audited transfer is evidence that an Admin or RM
                // deliberately changed ownership after the leave transfer,
                // even if the case was subsequently moved back to the same
                // temporary owner.
                $hasLaterTransfer = DB::table('application_assignment_transfers')
                    ->where('application_id', $transfer->application_id)
                    ->where('id', '>', $transfer->id)
                    ->exists();

                // Do not overwrite a later Admin/manual assignment made while
                // the original RM was away.
                if ($hasLaterTransfer || $currentOwnerId !== $transferredOwnerId) {
                    $skipped++;
                    continue;
                }

                if ($currentOwnerId === (int) $source->id) {
                    $skipped++;
                    continue;
                }

                $this->transferCase(
                    $case,
                    $source,
                    $actorId,
                    $reason,
                    'leave_return',
                    $returnBatch
                );
                $restored++;
            }

            $source->forceFill([
                'leave_starts_at' => null,
                'leave_ends_at' => null,
                'backup_rm_id' => null,
            ])->save();

            return [
                'restored' => $restored,
                'skipped' => $skipped,
                'batch_id' => $returnBatch,
                'source_leave_batch_id' => $leaveBatch,
                'distribution' => $restored ? [(string) $source->id => $restored] : [],
            ];
        });
    }

    public function bulkBalance(?int $sourceRmId, array $targetRmIds, ?int $actorId, string $reason): array
    {
        return DB::transaction(function () use ($sourceRmId, $targetRmIds, $actorId, $reason) {
            $targets = $this->eligibleManagers()->whereIn('id', $targetRmIds)->values();
            if ($targets->isEmpty()) {
                throw ValidationException::withMessages(['target_rm_ids' => 'Select at least one available RM.']);
            }

            $query = $this->activeCasesQuery()->orderBy('id')->lockForUpdate();
            if ($sourceRmId) {
                $query->where('assigned_rm_id', $sourceRmId);
            } else {
                $query->whereNotNull('assigned_rm_id');
            }
            $cases = $query->get();
            $batchId = (string) Str::uuid();
            $distribution = [];

            foreach ($cases as $index => $case) {
                $ranked = $targets->sortBy(fn ($candidate) => (int) ($candidate->active_cases_count ?? $this->workload($candidate)) / max(1, (int) $candidate->workload_limit));
                $target = $ranked->first(fn ($candidate) => (int) $candidate->id !== (int) $case->assigned_rm_id);
                if (!$target) { continue; }
                $this->transferCase($case, $target, $actorId, $reason, 'workload_balance', $batchId);
                $target->active_cases_count = (int) ($target->active_cases_count ?? $this->workload($target)) + 1;
                $distribution[$target->id] = ($distribution[$target->id] ?? 0) + 1;
            }

            return ['transferred' => $cases->count(), 'batch_id' => $batchId, 'distribution' => $distribution];
        });
    }

    private function recordAssignment(Application $application, ?RelationshipManager $target, ?int $actorId, string $note): void
    {
        ApplicationAssignment::create([
            'application_id' => $application->id,
            'assigned_to' => $target?->user_id,
            'assigned_to_type' => $target ? 'rm' : 'admin_queue',
            'assigned_by' => $actorId,
            'note' => $note,
            'assigned_at' => now(),
        ]);
    }
}
