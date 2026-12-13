<?php

namespace App\Support;

class Masking
{
    /**
     * Mask a PAN number keeping only the last 4 characters visible.
     */
    public static function pan(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        $length = strlen($value);
        $visible = min(4, $length);

        return str_repeat('X', $length - $visible).substr($value, -$visible);
    }

    /**
     * Mask an Aadhaar reference keeping only the last 4 digits visible.
     */
    public static function aadhaar(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        $length = strlen($value);
        $visible = min(2, $length);

        return str_repeat('X', $length - $visible).substr($value, -$visible);
    }

    /**
     * Mask a secret setting value.
     */
    public static function secret(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        return str_repeat('*', min(12, strlen($value)));
    }
}
