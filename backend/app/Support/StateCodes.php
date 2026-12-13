<?php

namespace App\Support;

/**
 * Maps Indian states / union territories to the short code used inside a
 * centre registration id, e.g. Maharashtra -> MH, so the reference reads
 * CTR-MH-000001.
 */
class StateCodes
{
    /**
     * @var array<string, string>
     */
    protected const CODES = [
        'andaman and nicobar islands' => 'AN',
        'andhra pradesh' => 'AP',
        'arunachal pradesh' => 'AR',
        'assam' => 'AS',
        'bihar' => 'BR',
        'chandigarh' => 'CH',
        'chhattisgarh' => 'CG',
        'dadra and nagar haveli and daman and diu' => 'DH',
        'delhi' => 'DL',
        'goa' => 'GA',
        'gujarat' => 'GJ',
        'himachal pradesh' => 'HP',
        'haryana' => 'HR',
        'jammu and kashmir' => 'JK',
        'jharkhand' => 'JH',
        'karnataka' => 'KA',
        'kerala' => 'KL',
        'lakshadweep' => 'LD',
        'ladakh' => 'LA',
        'madhya pradesh' => 'MP',
        'maharashtra' => 'MH',
        'manipur' => 'MN',
        'meghalaya' => 'ML',
        'mizoram' => 'MZ',
        'nagaland' => 'NL',
        'odisha' => 'OD',
        'puducherry' => 'PY',
        'punjab' => 'PB',
        'rajasthan' => 'RJ',
        'sikkim' => 'SK',
        'tamil nadu' => 'TN',
        'telangana' => 'TG',
        'tripura' => 'TR',
        'uttar pradesh' => 'UP',
        'uttarakhand' => 'UK',
        'west bengal' => 'WB',
    ];

    /**
     * Resolve the two letter state code for a free text state name.
     */
    public static function for(?string $state): string
    {
        if (! $state) {
            return 'XX';
        }

        $key = strtolower(trim($state));

        if (isset(self::CODES[$key])) {
            return self::CODES[$key];
        }

        // Fall back to the first letters of the state name so an unmapped
        // state still receives a stable, readable code.
        $letters = preg_replace('/[^a-z]/', '', $key) ?? '';

        return strtoupper(substr($letters, 0, 2) ?: 'XX');
    }

    /**
     * @return array<int, string>
     */
    public static function all(): array
    {
        return array_values(self::CODES);
    }
}
