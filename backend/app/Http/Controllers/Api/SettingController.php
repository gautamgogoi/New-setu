<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSettingGroupRequest;
use App\Models\SystemSetting;
use App\Models\WebsiteSetting;
use App\Support\AuditLogger;
use App\Support\Masking;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SettingController extends Controller
{
    use ChecksPermissions;

    public const GROUPS = [
        'general',
        'application',
        'wallet',
        'commission',
        'payment',
        'sms',
        'email',
        'whatsapp',
        'ai',
        'website',
        'notification',
    ];

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'settings.view');

        $groups = [];

        foreach (self::GROUPS as $group) {
            $groups[$group] = $this->groupValues($group);
        }

        return response()->json(['data' => $groups]);
    }

    public function show(Request $request, string $group): JsonResponse
    {
        $this->authorize($request, 'settings.view');

        if (! in_array($group, self::GROUPS, true)) {
            return response()->json(['message' => 'Unknown settings group.'], 404);
        }

        return response()->json([
            'group' => $group,
            'data' => $this->groupValues($group),
            'meta' => $this->groupMeta($group),
        ]);
    }

    public function update(UpdateSettingGroupRequest $request, string $group): JsonResponse
    {
        if (! in_array($group, self::GROUPS, true)) {
            return response()->json(['message' => 'Unknown settings group.'], 404);
        }

        // Website content is editable by staff holding settings.edit; every other
        // group is restricted to the super admin.
        if ($group !== 'website') {
            $this->authorizeSuperAdmin($request);
        } else {
            $this->authorize($request, 'settings.edit');
        }

        $settings = $request->input('settings');
        $written = [];

        DB::transaction(function () use ($group, $settings, &$written, $request) {
            foreach ($settings as $key => $value) {
                if (is_array($value)) {
                    $raw = $value['value'] ?? null;
                    $type = $value['type'] ?? 'string';
                    $isSecret = (bool) ($value['is_secret'] ?? false);
                } else {
                    $raw = $value;
                    $type = 'string';
                    $isSecret = false;
                }

                $stored = $this->encodeValue($raw, $type);
                $storageKey = $group.'.'.$key;

                if ($group === 'website') {
                    $model = $this->findSetting(WebsiteSetting::class, $group, $key) ?? new WebsiteSetting();
                    if (! $model->exists) {
                        $model->key = $storageKey;
                    }
                    $model->group = $group;
                    $model->value = $stored;
                    $model->type = $type;
                } else {
                    $model = $this->findSetting(SystemSetting::class, $group, $key) ?? new SystemSetting();
                    if (! $model->exists) {
                        $model->key = $storageKey;
                    }
                    $model->group = $group;

                    // A masked secret coming back from the client must never
                    // overwrite the stored credential. Leaving the field blank
                    // in the UI means "keep the current value".
                    if ($isSecret && $model->exists && $this->isMaskedEcho($raw, (string) $model->value)) {
                        $written[$key] = $this->presentValue($model, $group);

                        continue;
                    }

                    $model->value = $stored;
                    $model->is_secret = $isSecret;
                }

                $model->save();

                $written[$key] = $this->presentValue($model, $group);
            }

            AuditLogger::record($request, 'settings.update', 'setting-group', null, null, [
                'group' => $group,
                'keys' => array_keys($written),
            ]);
        });

        return response()->json([
            'message' => 'Settings updated.',
            'group' => $group,
            'data' => $written,
        ]);
    }

    private function groupValues(string $group): array
    {
        if ($group === 'website') {
            $rows = WebsiteSetting::where('group', $group)->orderBy('key')->get();

            return $rows->mapWithKeys(fn (WebsiteSetting $row) => [
                $this->publicKey($row->key, $group) => $this->presentValue($row, $group),
            ])->all();
        }

        $rows = SystemSetting::where('group', $group)->orderBy('key')->get();

        return $rows->mapWithKeys(fn (SystemSetting $row) => [
            $this->publicKey($row->key, $group) => $this->presentValue($row, $group),
        ])->all();
    }

    /**
     * Find the stored row for a group key.
     *
     * Rows have been seeded both with a bare key ("razorpay_key_id") and with a
     * group qualified key ("payment.razorpay_key_id"), so both are matched to
     * avoid creating a duplicate row on update.
     *
     * @param  class-string<\Illuminate\Database\Eloquent\Model>  $modelClass
     */
    private function findSetting(string $modelClass, string $group, string $key)
    {
        return $modelClass::query()
            ->where('group', $group)
            ->whereIn('key', [$key, $group.'.'.$key])
            ->first();
    }

    /**
     * Type and secret metadata for a group, so the client can render the right
     * input and submit the right payload shape without guessing.
     */
    private function groupMeta(string $group): array
    {
        $rows = $group === 'website'
            ? WebsiteSetting::where('group', $group)->orderBy('key')->get()
            : SystemSetting::where('group', $group)->orderBy('key')->get();

        return $rows->mapWithKeys(fn ($row) => [
            $this->publicKey($row->key, $group) => [
                'type' => (string) ($row->type ?? 'string'),
                'is_secret' => (bool) ($row->is_secret ?? false),
            ],
        ])->all();
    }

    /**
     * True when the submitted value is either blank or the mask that was
     * returned to the browser, so the stored secret can be left untouched.
     */
    private function isMaskedEcho(mixed $raw, string $stored): bool
    {
        if (! is_scalar($raw)) {
            return true;
        }

        $value = trim((string) $raw);

        if ($value === '') {
            return true;
        }

        return $value === (string) Masking::secret($stored);
    }

    private function presentValue($model, string $group)
    {
        $value = $this->decodeValue((string) ($model->value ?? ''), (string) ($model->type ?? 'string'));

        if ($group !== 'website' && (bool) ($model->is_secret ?? false)) {
            return Masking::secret(is_scalar($value) ? (string) $value : null);
        }

        return $value;
    }

    private function publicKey(string $key, string $group): string
    {
        $prefix = $group.'.';

        return str_starts_with($key, $prefix) ? substr($key, strlen($prefix)) : $key;
    }

    private function encodeValue($value, string $type): string
    {
        return match ($type) {
            'json' => json_encode($value, JSON_UNESCAPED_UNICODE),
            'boolean' => $value ? '1' : '0',
            'integer' => (string) (int) $value,
            'decimal' => bcadd((string) $this->toDecimal($value), '0', 2),
            default => is_array($value) ? json_encode($value, JSON_UNESCAPED_UNICODE) : (string) $value,
        };
    }

    private function decodeValue(string $value, string $type)
    {
        return match ($type) {
            'json' => json_decode($value, true),
            'boolean' => in_array(strtolower(trim($value)), ['1', 'true', 'yes', 'on'], true),
            'integer' => (int) $value,
            'decimal' => (float) $value,
            default => $value,
        };
    }
}
