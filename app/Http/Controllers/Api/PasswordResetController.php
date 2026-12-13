<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;

class PasswordResetController extends Controller
{
    /**
     * The response is intentionally identical whether or not the account
     * exists, so the endpoint cannot be used to enumerate registered users.
     */
    private const GENERIC_MESSAGE = 'If that account exists, a password reset link has been sent to your registered email address.';

    public function requestLink(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'max:160'],
            'mobile' => ['nullable', 'string', 'max:20'],
        ]);

        $user = $this->resolveUser($data);

        $token = null;

        if ($user) {
            $token = Password::broker()->createToken($user);

            $user->notify(new ResetPasswordNotification($token, $user->email));

            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'auth.password_reset_requested',
                'subject_type' => 'user',
                'subject_id' => $user->id,
                'description' => 'Password reset link requested',
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        }

        $payload = ['message' => self::GENERIC_MESSAGE];

        if ($token && config('password_reset.expose_link')) {
            $payload['reset_url'] = config('password_reset.frontend_url').'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->email,
            ]);
        }

        return response()->json($payload);
    }

    public function verifyLink(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'max:160'],
            'token' => ['required', 'string', 'max:255'],
        ]);

        $user = User::where('email', $data['email'])->first();

        $valid = $user ? Password::broker()->tokenExists($user, $data['token']) : false;

        return response()->json([
            'valid' => (bool) $valid,
            'email' => $data['email'],
            'message' => $valid
                ? 'This reset link is valid. Choose a new password to continue.'
                : 'This reset link is invalid or has expired. Please request a new one.',
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'max:160'],
            'token' => ['required', 'string', 'max:255'],
            'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()],
        ]);

        $resetUser = null;

        $status = Password::broker()->reset(
            [
                'email' => $data['email'],
                'password' => $data['password'],
                'password_confirmation' => $data['password_confirmation'] ?? $data['password'],
                'token' => $data['token'],
            ],
            function (User $user, string $password) use (&$resetUser) {
                $resetUser = $user;

                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                // Every existing session token is invalidated so a stolen
                // session cannot survive a password change.
                $user->tokens()->delete();

                AuditLog::create([
                    'user_id' => $user->id,
                    'action' => 'auth.password_reset_completed',
                    'subject_type' => 'user',
                    'subject_id' => $user->id,
                    'description' => 'Password reset completed',
                ]);
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'This reset link is invalid or has expired. Please request a new one.',
            ], 422);
        }

        if ($resetUser instanceof User) {
            event(new PasswordReset($resetUser));
        }

        return response()->json([
            'message' => 'Your password has been updated. You can now sign in with your new password.',
        ]);
    }

    private function resolveUser(array $data): ?User
    {
        $email = Str::lower(trim($data['email']));

        $user = User::where('email', $email)->first();

        if (! $user && ! empty($data['mobile'])) {
            $user = User::where('mobile', trim($data['mobile']))->first();
        }

        if (! $user) {
            // Accept a mobile number submitted in the email field as well.
            $candidate = preg_replace('/\D+/', '', $email);
            if (strlen((string) $candidate) === 10) {
                $user = User::where('mobile', $candidate)->first();
            }
        }

        return $user;
    }
}
