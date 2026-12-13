<?php

namespace App\Services\Setup;

/**
 * Small filesystem helper shared by the installer.
 *
 * Every path used here is resolved from the application base path. No user
 * supplied value is ever concatenated into a path without being resolved and
 * verified to stay inside the expected directory.
 */
class Paths
{
    public static function base(string $path = ''): string
    {
        return rtrim(base_path($path), '/');
    }

    public static function storage(string $path = ''): string
    {
        return rtrim(storage_path($path), '/');
    }

    /**
     * The directory that holds the one-time installation marker.
     */
    public static function setupState(): string
    {
        $directory = self::storage('app/setup');

        if (! is_dir($directory)) {
            @mkdir($directory, 0755, true);
        }

        return $directory;
    }

    public static function lockFile(): string
    {
        return self::setupState().'/installed.lock';
    }

    public static function tempKeyFile(): string
    {
        return self::setupState().'/temporary-app-key';
    }
}
