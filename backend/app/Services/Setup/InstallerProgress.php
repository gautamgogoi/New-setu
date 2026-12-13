<?php

namespace App\Services\Setup;

/**
 * Stores the progress of the installation.
 *
 * The state is kept in a file outside the document root rather than in the
 * session, so a session cookie change (for example a new application key or a
 * different session driver) can never strand the operator in the middle of
 * the installation.
 */
class InstallerProgress
{
    private const STEPS = [
        'requirements',
        'database',
        'installed',
        'admin',
        'configuration',
    ];

    public static function path(): string
    {
        return Paths::setupState().'/progress.json';
    }

    /**
     * @return array<string, bool>
     */
    public static function all(): array
    {
        $stored = [];

        if (is_file(self::path())) {
            $decoded = json_decode((string) @file_get_contents(self::path()), true);

            if (is_array($decoded)) {
                $stored = $decoded;
            }
        }

        $progress = [];

        foreach (self::STEPS as $step) {
            $progress[$step] = (bool) ($stored[$step] ?? false);
        }

        return $progress;
    }

    public static function complete(string $step): void
    {
        $progress = self::all();

        if (! array_key_exists($step, $progress)) {
            return;
        }

        $progress[$step] = true;

        $directory = Paths::setupState();

        if (! is_dir($directory)) {
            @mkdir($directory, 0755, true);
        }

        @file_put_contents(self::path(), json_encode($progress, JSON_PRETTY_PRINT));
        @chmod(self::path(), 0640);
    }

    public static function isComplete(string $step): bool
    {
        return (bool) (self::all()[$step] ?? false);
    }

    public static function reset(): void
    {
        if (is_file(self::path())) {
            @unlink(self::path());
        }
    }
}
