<?php

namespace App\Support;

use App\Models\SystemSetting;

/**
 * Settings for the AI form proposal providers.
 *
 * The OpenRouter API key is a secret: it is stored as a secret system setting
 * and is never returned to the browser in clear text.
 */
class AiSettings
{
    public const GROUP = 'ai';

    public static function apiKey(): ?string
    {
        $value = GatewaySettings::get(self::GROUP, 'openrouter_api_key');

        if ($value === null || trim($value) === '') {
            return null;
        }

        return trim($value);
    }

    public static function model(): string
    {
        $value = GatewaySettings::get(self::GROUP, 'openrouter_model');

        return $value && trim($value) !== '' ? trim($value) : 'openai/gpt-4o-mini';
    }

    public static function baseUrl(): string
    {
        $value = GatewaySettings::get(self::GROUP, 'openrouter_base_url');

        return $value && trim($value) !== '' ? trim($value) : 'https://openrouter.ai/api/v1';
    }

    public static function siteUrl(): ?string
    {
        $value = GatewaySettings::get(self::GROUP, 'site_url');

        return $value && trim($value) !== '' ? trim($value) : null;
    }

    public static function appName(): ?string
    {
        $value = GatewaySettings::get(self::GROUP, 'app_name');

        return $value && trim($value) !== '' ? trim($value) : 'SetuServe';
    }

    /**
     * True when the administrator has explicitly enabled the AI provider.
     */
    public static function isEnabled(): bool
    {
        $value = GatewaySettings::get(self::GROUP, 'enabled');

        return $value !== null && in_array(strtolower(trim($value)), ['1', 'true', 'yes', 'on'], true);
    }

    public static function isOpenRouterConfigured(): bool
    {
        return self::apiKey() !== null;
    }

    /**
     * The provider name that will actually be used, for display purposes.
     */
    public static function activeProvider(): string
    {
        return self::isEnabled() && self::isOpenRouterConfigured() ? 'openrouter' : 'local';
    }

    /**
     * Seed any missing AI settings so the admin screen always renders.
     */
    public static function seedDefaults(): void
    {
        $defaults = [
            ['enabled', 'false', 'boolean', false],
            ['openrouter_api_key', '', 'string', true],
            ['openrouter_model', 'openai/gpt-4o-mini', 'string', false],
            ['openrouter_base_url', 'https://openrouter.ai/api/v1', 'string', false],
            ['site_url', '', 'string', false],
            ['app_name', 'SetuServe', 'string', false],
        ];

        foreach ($defaults as [$key, $value, $type, $isSecret]) {
            SystemSetting::firstOrCreate(
                ['key' => self::GROUP.'.'.$key],
                [
                    'group' => self::GROUP,
                    'value' => $value,
                    'type' => $type,
                    'is_secret' => $isSecret,
                ],
            );
        }
    }
}
