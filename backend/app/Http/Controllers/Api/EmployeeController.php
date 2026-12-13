<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Http\Requests\EmployeeRequest;
use App\Models\Application;
use App\Models\ApplicationAssignment;
use App\Models\Employee;
use App\Models\User;
use App\Support\CodeGenerator;
use App\Support\PermissionHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class EmployeeController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $this->authorizePermission($request, 'employees.view');

        $query = Employee::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(function ($q) use ($search) {
                $q->where('employee_code', 'like', '%'.$search.'%')
                    ->orWhere('department', 'like', '%'.$search.'%')
                    ->orWhere('designation', 'like', '%'.$search.'%')
                    ->orWhereIn('user_id', \App\Models\User::where('name', 'like', '%'.$search.'%')
                        ->orWhere('email', 'like', '%'.$search.'%')
                        ->orWhere('mobile', 'like', '%'.$search.'%')
                        ->pluck('id'));
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('department')) {
            $query->where('department', $request->input('department'));
        }

        if ($request->filled('state')) {
            $query->where('state', $request->input('state'));
        }

        if ($request->filled('district')) {
            $query->where('district', $request->input('district'));
        }

        $query->orderByDesc('id');

        return $this->paginated($query->paginate($this->perPage($request)));
    }

    public function store(EmployeeRequest $request): JsonResponse
    {
        $this->authorizePermission($request, 'employees.create');

        $data = $request->validated();

        $result = DB::transaction(function () use ($data, $request) {
            $role = $this->resolveRole($data);

            $temporaryPassword = Str::password(12);

            $user = User::create([
                'uid' => 'EMP'.Str::upper(Str::random(10)),
                'name' => $data['name'],
                'email' => $data['email'],
                'mobile' => $data['mobile'],
                'password' => $temporaryPassword,
                'status' => ($data['status'] ?? 'active') === 'active' ? 'active' : $data['status'],
                'role_id' => $role->id,
                'state' => $data['state'] ?? null,
                'district' => $data['district'] ?? null,
            ]);

            $employee = Employee::create([
                'user_id' => $user->id,
                'employee_code' => CodeGenerator::next('employees', 'employee_code', 'SS-EMP'),
                'department' => $data['department'] ?? null,
                'designation' => $data['designation'] ?? null,
                'state' => $data['state'] ?? null,
                'district' => $data['district'] ?? null,
                'reporting_manager_id' => $data['reporting_manager_id'] ?? null,
                'joining_date' => $data['joining_date'] ?? null,
                'salary' => isset($data['salary']) ? $this->money($data['salary']) : null,
                'status' => $data['status'] ?? 'active',
            ]);

            $permissions = $data['permissions'] ?? null;

            if ($permissions === null) {
                $permissions = $role->default_permissions ? json_decode($role->default_permissions, true) : [];
                $permissions = is_array($permissions) ? $permissions : [];
            }

            PermissionHelper::syncUserPermissions($user, $permissions);

            $this->audit($request, 'employee.create', Employee::class, $employee->id, 'Employee created: '.$employee->employee_code, [], $employee->toArray());

            return [
                'employee' => $this->withUser($employee),
                'temporary_password' => $temporaryPassword,
            ];
        });

        return $this->ok($result, 201);
    }

    public function update(EmployeeRequest $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'employees.edit');

        $employee = $this->withUser(Employee::findOrFail($id));
        $data = $request->validated();

        $updated = DB::transaction(function () use ($employee, $data, $request) {
            $before = $employee->only(array_keys($data));

            if (array_key_exists('reporting_manager_id', $data) && (int) $data['reporting_manager_id'] === (int) $employee->id) {
                return $this->fail('An employee cannot report to themselves.', 422, ['reporting_manager_id' => ['An employee cannot report to themselves.']]);
            }

            $employee->fill(array_intersect_key($data, array_flip([
                'department', 'designation', 'state', 'district', 'reporting_manager_id',
                'joining_date', 'status',
            ])))->save();

            if (array_key_exists('salary', $data)) {
                $employee->salary = $this->money($data['salary']);
                $employee->save();
            }

            $user = $employee->user;

            if ($user) {
                $user->fill(array_intersect_key($data, array_flip(['name', 'email', 'mobile', 'state', 'district'])))->save();

                if (array_key_exists('status', $data)) {
                    $user->status = $data['status'] === 'active' ? 'active' : $data['status'];
                    $user->save();
                }

                if ($data['role_id'] ?? null) {
                    $user->role_id = $data['role_id'];
                    $user->save();
                }

                if (array_key_exists('permissions', $data) && is_array($data['permissions'])) {
                    PermissionHelper::syncUserPermissions($user, $data['permissions']);
                }
            }

            $this->audit($request, 'employee.update', Employee::class, $employee->id, 'Employee updated: '.$employee->employee_code, $before, $employee->fresh()->toArray());

            return $this->withUser($employee->fresh());
        });

        if ($updated instanceof JsonResponse) {
            return $updated;
        }

        return $this->ok($updated);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizePermission($request, 'employees.delete');

        $employee = $this->withUser(Employee::findOrFail($id));

        $managed = Application::where('created_by', $employee->user_id)->count()
            + ApplicationAssignment::where('assigned_to', $employee->user_id)->count();

        if ($managed > 0) {
            return $this->fail(
                'This employee manages '.($managed > 0 ? $managed : 0).' application(s) and cannot be deleted. Reassign them first.',
                422,
                ['employee' => ['This employee manages applications and cannot be deleted. Reassign them first.']]
            );
        }

        DB::transaction(function () use ($employee, $request) {
            $this->audit($request, 'employee.delete', Employee::class, $employee->id, 'Employee deleted: '.$employee->employee_code, $employee->toArray(), []);

            if ($employee->user) {
                $employee->user->delete();
            }

            $employee->delete();
        });

        return $this->ok(['deleted' => true, 'id' => $id]);
    }

    protected function resolveRole(array $data)
    {
        if (! empty($data['role_id'])) {
            $role = \App\Models\Role::find($data['role_id']);

            if ($role) {
                return $role;
            }
        }

        if (! empty($data['role'])) {
            return PermissionHelper::resolveRole($data['role']);
        }

        return PermissionHelper::resolveRole('admin_staff');
    }
}
