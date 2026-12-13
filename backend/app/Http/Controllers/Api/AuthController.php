<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\LoginHistory;
use App\Models\Role;
use App\Models\PrivacyConsent;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AuthController
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'mobile' => ['required', 'string', 'max:20'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'privacy_consent' => ['required', 'accepted'],
            'role' => ['nullable', 'in:customer,retail_partner'],
            'state' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
        ]);

        $roleSlug = $data['role'] ?? 'customer';
        $role = Role::where('slug', $roleSlug)->first();

        $user = DB::transaction(function () use ($data, $role, $request) {
            $user = User::create([
                'uid' => 'SS-USR-'.str_pad((string) (User::count() + 1), 6, '0', STR_PAD_LEFT),
                'name' => $data['name'],
                'email' => $data['email'],
                'mobile' => $data['mobile'],
                'password' => $data['password'],
                'status' => 'active',
                'role_id' => $role?->id,
                'state' => $data['state'] ?? null,
                'district' => $data['district'] ?? null,
            ]);

            PrivacyConsent::create([
                'user_id' => $user->id,
                'consent_type' => 'account_registration',
                'policy_version' => 'privacy-policy-v1',
                'purpose' => 'Account creation, identity verification and delivery of requested SetuServe services.',
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'granted_at' => now(),
            ]);

            return $user;
        });

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'auth.register',
            'subject_type' => 'user',
            'subject_id' => $user->id,
            'description' => 'User registered as '.$roleSlug,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'token' => $user->createToken('api')->plainTextToken,
            'user' => $this->present($user),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            $this->recordLogin($request, $data['email'], $user?->id, 'failed', 'Incorrect email or password.');

            return response()->json(['message' => 'Email or password is incorrect.'], 401);
        }

        if ($user->status === 'suspended') {
            $this->recordLogin($request, $data['email'], $user->id, 'failed', 'The account is suspended.');

            return response()->json(['message' => 'This account is suspended. Contact support.'], 403);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        $this->recordLogin($request, $data['email'], $user->id, 'success');

        return response()->json([
            'token' => $user->createToken('api')->plainTextToken,
            'user' => $this->present($user),
        ]);
    }

    /**
     * Write one login attempt to the login history.
     *
     * The history is append-only and is used by the panels to show the
     * account activity and to detect repeated failed sign-ins.
     */
    private function recordLogin(Request $request, string $identifier, ?int $userId, string $status, ?string $remarks = null): void
    {
        LoginHistory::create([
            'user_id' => $userId,
            'identifier' => $identifier,
            'ip_address' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 255),
            'device' => Str::limit((string) $request->header('X-Device-Name'), 60),
            'status' => $status,
            'remarks' => $remarks,
            'logged_in_at' => now(),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->present($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    private function present(User $user): array
    {
        $user->loadMissing('role.permissions');

        return [
            'id' => $user->id,
            'uid' => $user->uid,
            'name' => $user->name,
            'email' => $user->email,
            'mobile' => $user->mobile,
            'status' => $user->status,
            'state' => $user->state,
            'district' => $user->district,
            'role' => $user->role ? [
                'id' => $user->role->id,
                'slug' => $user->role->slug,
                'label' => $user->role->label,
            ] : null,
            'permissions' => $user->hasRole('super_admin')
                ? ['*']
                : $user->role?->permissions->pluck('name')->all() ?? [],
            'partner' => $this->partnerPayload($user),
            'field_agent' => $this->agentPayload($user),
        ];
    }

    private function partnerPayload(User $user): ?array
    {
        $partner = \App\Models\Partner::where('user_id', $user->id)->first();

        if (! $partner) {
            return null;
        }

        return [
            'id' => $partner->id,
            'partner_code' => $partner->partner_code,
            'business_name' => $partner->business_name,
            'centre_type' => $partner->centre_type,
            'status' => $partner->status,
        ];
    }

    private function agentPayload(User $user): ?array
    {
        $agent = \App\Models\FieldAgent::where('user_id', $user->id)->first();

        if (! $agent) {
            return null;
        }

        return [
            'id' => $agent->id,
            'agent_code' => $agent->agent_code,
            'assigned_area' => $agent->assigned_area,
            'status' => $agent->status,
        ];
    }
}
