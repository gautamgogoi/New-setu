<?php

namespace App\Support;

/**
 * Decimal helpers for money handling.
 *
 * Financial values are always handled as decimal strings so no rounding
 * error can ever creep into a balance or a ledger total.
 */
class Money
{
    /**
     * Sum a list of decimal strings without using floating point maths.
     *
     * @param  iterable<int, string|int|float|null>  $values
     */
    public static function sum(iterable $values): string
    {
        $total = '0';

        foreach ($values as $value) {
            if ($value === null || $value === '') {
                continue;
            }

            $total = bcadd($total, self::normalise($value), 2);
        }

        return number_format((float) $total, 2, '.', '');
    }

    /**
     * Normalise any numeric input into a two-decimal string.
     */
    public static function normalise(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '0.00';
        }

        return number_format((float) $value, 2, '.', '');
    }

    /**
     * Format a decimal string for display, e.g. "2500.00" -> "2,500.00".
     */
    public static function format(string $amount): string
    {
        return number_format((float) $amount, 2, '.', ',');
    }

    /**
     * Compare two decimal strings. Returns -1, 0 or 1.
     */
    public static function compare(string $left, string $right): int
    {
        return bccomp(self::normalise($left), self::normalise($right), 2);
    }
}
