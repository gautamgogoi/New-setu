<?php

namespace App\Http\Controllers\Api;

use App\Models\Application;
use App\Models\RelationshipManager;
use App\Services\RmWorkloadService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RmWorkloadController
{
    public function __construct(private readonly RmWorkloadService $workload) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $managers = RelationshipManager::with('user:id,name,email,status')
            ->withCount(['applications as active_cases_count' => fn ($q) => $q->whereNotIn('status', ['COMPLETED', 'CANCELLED', 'REJECTED'])])
            ->orderBy('id')->get()
            ->map(fn ($rm) => [
                'id' => $rm->id,
                'user_id' => $rm->user_id,
                'name' => $rm->user?->name ?? $rm->rm_code,
                'email' => $rm->user?->email,
                'status' => $rm->status,
                'user_status' => $rm->user?->status,
                'availability_status' => $rm->availability_status ?? 'available',
                'leave_starts_at' => $rm->leave_starts_at?->toIso8601String(),
                'leave_ends_at' => $rm->leave_ends_at?->toIso8601String(),
                'backup_rm_id' => $rm->backup_rm_id,
                'workload_limit' => $rm->workload_limit,
                'active_cases_count' => $rm->active_cases_count,
            ]);

        return response()->json(['data' => $managers, 'eligible' => $this->workload->eligibleManagers()->map(fn ($rm) => ['id' => $rm->id, 'name' => $rm->user?->name, 'active_cases_count' => $rm->active_cases_count])->values()]);
    }

    public function availability(Request $request, int $rmId): JsonResponse
    {
        $this->assertAdmin($request);
        $data = $request->validate([
            'availability_status' => ['required', 'in:available,on_leave,unavailable'],
            'backup_rm_id' => ['nullable', 'integer', 'exists:relationship_managers,id'],
            'leave_starts_at' => ['nullable', 'date'],
            'leave_ends_at' => ['nullable', 'date', 'after_or_equal:leave_starts_at'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $rm = RelationshipManager::with('user')->findOrFail($rmId);
        $backup = !empty($data['backup_rm_id']) ? RelationshipManager::with('user')->findOrFail($data['backup_rm_id']) : null;
        if ($backup && $backup->id === $rm->id) {
            return response()->json(['message' => 'An RM cannot be their own backup.'], 422);
        }

        if ($data['availability_status'] === 'available') {
            $result = $this->workload->restoreCasesAfterLeave(
                $rm,
                $request->user()->id,
                $data['note'] ?? 'RM returned from leave. Eligible active cases restored to the original RM.'
            );

            return response()->json([
                'message' => 'RM marked available. Eligible active cases have been restored.',
                ...$result,
            ]);
        }

        if (
            $rm->availability_status === 'on_leave'
            && $data['availability_status'] === 'unavailable'
        ) {
            return response()->json([
                'message' => 'Complete the leave-return workflow before changing this RM from on leave to unavailable.',
            ], 422);
        }

        $result = $this->workload->markUnavailableAndTransfer(
            $rm,
            $backup,
            $request->user()->id,
            $data['note'] ?? 'RM marked '.$data['availability_status'].'. Active cases transferred.',
            $data['availability_status'],
            $data['leave_starts_at'] ?? null,
            $data['leave_ends_at'] ?? null,
            $backup?->id
        );

        return response()->json([
            'message' => $data['availability_status'] === 'on_leave'
                ? 'RM marked on leave. Ongoing cases transferred safely.'
                : 'RM marked unavailable. Ongoing cases transferred safely.',
            ...$result,
        ]);
    }

    public function balance(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $data = $request->validate([
            'source_rm_id' => ['nullable', 'integer', 'exists:relationship_managers,id'],
            'target_rm_ids' => ['required', 'array', 'min:1'],
            'target_rm_ids.*' => ['integer', 'distinct', 'exists:relationship_managers,id'],
            'reason' => ['required', 'string', 'max:1000'],
        ]);
        $result = $this->workload->bulkBalance(
            $data['source_rm_id'] ?? null,
            $data['target_rm_ids'],
            $request->user()->id,
            $data['reason']
        );
        return response()->json(['message' => 'Cases distributed across the selected available RMs.', ...$result]);
    }

    public function transferOwnCase(Request $request, int $applicationId): JsonResponse
    {
        abort_unless($request->user()->role?->slug === 'relationship_manager', 403);
        abort_unless($request->user()->hasPermission('applications.assign'), 403);
        $data = $request->validate([
            'relationship_manager_id' => ['required', 'integer', 'exists:relationship_managers,id'],
            'reason' => ['required', 'string', 'max:1000'],
        ]);
        $source = RelationshipManager::where('user_id', $request->user()->id)->firstOrFail();
        $application = Application::findOrFail($applicationId);
        abort_unless((int) $application->assigned_rm_id === (int) $source->id, 403, 'You can transfer only cases currently assigned to you.');
        $target = RelationshipManager::with('user')->findOrFail($data['relationship_manager_id']);
        DB::transaction(fn () => $this->workload->transferCase($application, $target, $request->user()->id, $data['reason'], 'rm_manual'));
        return response()->json(['message' => 'Case transferred. Its existing documents, messages, email history, payments and timeline remain attached to the same application.']);
    }

    private function assertAdmin(Request $request): void
    {
        abort_unless($request->user()?->hasRole('super_admin', 'admin_staff'), 403, 'Only Admin can manage RM workload and leave transfers.');
    }
}
