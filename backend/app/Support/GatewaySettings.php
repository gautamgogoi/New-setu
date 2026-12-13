<?php

namespace App\Support;

use App\Models\SystemSetting;

class GatewaySettings
{
    /**
     * Reads a setting that may be stored either as a bare key ("razorpay_key_id")
     * or as a group-qualified key ("payment.razorpay_key_id").
     */
    public static function get(string $group, string $key): ?string
    {
        $row = SystemSetting::where('key', $group.'.'.$key)
            ->orWhere(fn ($q) => $q->where('group', $group)->where('key', $key))
            ->first();

        if (! $row || $row->value === null || $row->value === '') {
            return null;
        }

        return $row->value;
    }

    public static function isConfigured(string $group, string $keyId, string $keySecret): bool
    {
        return self::get($group, $keyId) !== null && self::get($group, $keySecret) !== null;
    }
}
