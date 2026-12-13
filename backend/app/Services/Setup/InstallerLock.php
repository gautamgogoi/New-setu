<?php

namespace App\Services\Setup;

/**
 * Owns the one-time installation marker.
 *
 * The marker lives outside the document root (storage/app/setup) so it can
 * never be served over HTTP. Once it exists the installer refuses to run.
 */
class InstallerLock
{
    public static function isInstalled(): bool
    {
        return is_file(Paths::lockFile());
    }

    /**
     * Writes the installation marker.
     */
    public static function lock(?string $installedAt = null): bool
    {
        $directory = Paths::setupState();

        if (! is_dir($directory) && ! @mkdir($directory, 0755, true) && ! is_dir($directory)) {
            return false;
        }

        $payload = json_encode([
            'installed_at' => $installedAt ?: now()->toIso8601String(),
            'application' => config('app.name'),
            'url' => config('app.url'),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        return @file_put_contents(Paths::lockFile(), $payload) !== false;
    }

    /**
     * Removes the marker. Only used by the installer's own "uninstall" step
     * when the operator explicitly asks for it from the CLI.
     */
    public static function unlock(): bool
    {
        if (! is_file(Paths::lockFile())) {
            return false;
        }

        return @unlink(Paths::lockFile());
    }
}
