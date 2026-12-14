<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Http\Requests\RelationshipManagerRequest;
use App\Models\Application;
use App\Models\RelationshipManager;
use App\Models\RmFollowUpTask;
use App\Models\User;
use App\Support\CodeGenerator;
use App\Support\PermissionHelper;
use App\Support\PermissionRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RelationshipManagerController extends Controller
{
    use InteractsWithApi;

    /**
     * Read-only workload summary for all relationship managers.
     * Counts active assigned applications and outstanding follow-up tasks;
     * it does not modify assignments or any customer records.
     */
    public function workload(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'rms.view');

        $query = RelationshipManager::query()
            ->with(['user:id,name,email,mobile,status'])
            ->withCount([
                'applications as workload_count' => function ($applications) {
                    $applications->whereNull('completed_at')
                        ->whereNotIn('status', ['DISBURSED', 'REJECTED', 'CANCELLED', 'COMPLETED']);
                },
                'applications as total_applications_count',
            ])
            ->addSelect([
                'open_follow_up_tasks' => RmFollowUpTask::query()
                    ->selectRaw('COUNT(*)')
                    ->whereColumn('relationship_manager_id', 'relationship_managers.id')
                    ->whereNotIn('status', ['completed', 'closed', 'cancelled']),
                'overdue_follow_up_tasks' => RmFollowUpTask::query()
                    ->selectRaw('COUNT(*)')
                    ->whereColumn('relationship_manager_id', 'relationship_managers.id')
                    ->whereNotIn('status', ['completed', 'closed', 'cancelled'])
                    ->whereNotNull('due_date')
                    ->whereDate('due_date', '<', now()->toDateString()),
            ]);

        if ($request->filled('status')) {
            $query->where('status', strtolower((string) $request->input('status')));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($builder) use ($search) {
                $builder->where('rm_code', 'like', '%'.$search.'%')
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->where('name', 'like', '%'.$search.'%')
                            ->orWhere('email', 'like', '%'.$search.'%')
                            ->orWhere('mobile', 'like', '%'.$search.'%');
                    });
            });
        }

        $paginator = $query->orderByDesc('id')->paginate($this->perPage($request));
        $items = collect($paginator->items())->map(function (RelationshipManager $rm) {
            $limit = (int) $rm->workload_limit;
            $count = (int) $rm->workload_count;

            return [
                'id' => $rm->id,
                'rm_code' => $rm->rm_code,
                'name' => $rm->user?->name,
                'email' => $rm->user?->email,
                'mobile' => $rm->user?->mobile,
                'status' => $rm->status,
                'states' => $rm->states ? json_decode($rm->states, true) : [],
                'districts' => $rm->districts ? json_decode($rm->districts, true) : [],
                'service_category_ids' => $rm->service_category_ids ? json_decode($rm->service_category_ids, true) : [],
                'workload_limit' => $limit,
                'workload_count' => $count,
                'total_applications_count' => (int) $rm->total_applications_count,
                'open_follow_up_tasks' => (int) $rm->open_follow_up_tasks,
                'overdue_follow_up_tasks' => (int) $rm->overdue_follow_up_tasks,
                'capacity_remaining' => max(0, $limit - $count),
                'utilization_percent' => $limit > 0 ? round(($count / $limit) * 100, 1) : null,
            ];
        })->values();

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

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'rms.view');

        $query = RelationshipManager::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('rm_code', 'like', '%'.$search.'%')
                    ->orWhereIn('user_id', \App\Models\User::where('name', 'like', '%'.$search.'%')
                        ->orWhere('email', 'like', '%'.$search.'%')
                        ->orWhere('mobile', 'like', '%'.$search.'%')
                        ->pluck('id'));
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $query->orderByDesc('id');

        $paginator = $query->paginate($this->perPage($request));

        $items = collect($paginator->items())->map(fn ($row) => $this->withUser($row))->all();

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

    public function store(RelationshipManagerRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'rms.create');

        $data = $request->validated();

        $result = DB::transaction(function () use ($data, $request) {
            $role = $data['role_id'] ?? null
                ? \App\Models\Role::find($data['role_id'])
                : PermissionHelper::resolveRole('relationship_manager');

            $role = $role ?: PermissionHelper::resolveRole('relationship_manager');

            $temporaryPassword = Str::password(12);

            $user = User::create([
                'uid' => 'RM'.Str::upper(Str::random(10)),
                'name' => $data['name'],
                'email' => $data['email'],
                'mobile' => $data['mobile'],
                'password' => $temporaryPassword,
                'status' => ($data['status'] ?? 'active') === 'active' ? 'active' : $data['status'],
                'role_id' => $role->id,
            ]);

            $rm = RelationshipManager::create([
                'user_id' => $user->id,
                'rm_code' => CodeGenerator::next('relationship_managers', 'rm_code', 'SS-RM'),
                'service_category_ids' => json_encode($data['service_category_ids'] ?? []),
                'states' => json_encode($data['states'] ?? []),
                'districts' => json_encode($data['districts'] ?? []),
                'workload_limit' => $data['workload_limit'] ?? 50,
                'status' => $data['status'] ?? 'active',
            ]);

            $permissions = $data['permissions'] ?? PermissionRegistry::roleDefaults()['relationship_manager'];

            PermissionHelper::syncUserPermissions($user, $permissions);

            $this->audit($request, 'rm.create', RelationshipManager::class, $rm->id, 'Relationship manager created: '.$rm->rm_code, [], $rm->toArray());

            return [
                'relationship_manager' => $this->withUser($rm),
                'temporary_password' => $temporaryPassword,
            ];
        });

        return $this->ok($result, 201);
    }

    public function update(RelationshipManagerRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'rms.edit');

        $rm = $this->withUser(RelationshipManager::findOrFail($id));
        $data = $request->validated();

        $updated = DB::transaction(function () use ($rm, $data, $request) {
            $before = $rm->only(array_keys($data));

            if (array_key_exists('service_category_ids', $data)) {
                $rm->service_category_ids = json_encode($data['service_category_ids'] ?? []);
            }

            if (array_key_exists('states', $data)) {
                $rm->states = json_encode($data['states'] ?? []);
            }

            if (array_key_exists('districts', $data)) {
                $rm->districts = json_encode($data['districts'] ?? []);
            }

            if (array_key_exists('workload_limit', $data)) {
                $rm->workload_limit = $data['workload_limit'];
            }

            if (array_key_exists('status', $data)) {
                $rm->status = $data['status'];
            }

            $rm->save();

            if ($rm->user) {
                $rm->user->fill(array_intersect_key($data, array_flip(['name', 'email', 'mobile'])))->save();

                if (array_key_exists('status', $data)) {
                    $rm->user->status = $data['status'] === 'active' ? 'active' : $data['status'];
                    $rm->user->save();
                }

                if (array_key_exists('permissions', $data) && is_array($data['permissions'])) {
                    PermissionHelper::syncUserPermissions($rm->user, $data['permissions']);
                }
            }

            $this->audit($request, 'rm.update', RelationshipManager::class, $rm->id, 'Relationship manager updated: '.$rm->rm_code, $before, $rm->fresh()->toArray());

            return $this->withUser($rm->fresh());
        });

        return $this->ok($updated);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'rms.edit', ['employees.delete']);

        $rm = $this->withUser(RelationshipManager::findOrFail($id));

        $assigned = Application::where('assigned_rm_id', $rm->id)->count()
            + RmFollowUpTask::where('relationship_manager_id', $rm->id)->count();

        if ($assigned > 0) {
            return $this->fail(
                'This relationship manager handles '.$assigned.' application(s) and cannot be deleted. Reassign them first.',
                422,
                ['relationship_manager' => ['This relationship manager handles applications and cannot be deleted. Reassign them first.']]
            );
        }

        DB::transaction(function () use ($rm, $request) {
            $this->audit($request, 'rm.delete', RelationshipManager::class, $rm->id, 'Relationship manager deleted: '.$rm->rm_code, $rm->toArray(), []);

            if ($rm->user) {
                $rm->user->delete();
            }

            $rm->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }
}
