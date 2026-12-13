<?php

namespace App\Services\Setup;

/**
 * Reads and writes the Laravel environment file.
 *
 * The file is always rewritten atomically (write to a temporary file in the
 * same directory, then rename) and the permissions are forced to 0640 so the
 * database password is not world readable.
 */
class EnvWriter
{
    public static function path(): string
    {
        return base_path('.env');
    }

    public static function exists(): bool
    {
        return is_file(self::path());
    }

    /**
     * Reads the current environment file as a key => value map.
     *
     * @return array<string, string>
     */
    public static function read(): array
    {
        if (! self::exists()) {
            return [];
        }

        $values = [];
        $lines = file(self::path(), FILE_IGNORE_NEW_LINES) ?: [];

        foreach ($lines as $line) {
            $line = trim($line);

            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }

            if (! str_contains($line, '=')) {
                continue;
            }

            [$key, $value] = explode('=', $line, 2);

            $key = trim($key);
            $value = trim($value);

            // Strip surrounding quotes.
            if (strlen($value) >= 2 && ($value[0] === '"' || $value[0] === "'") && $value[0] === substr($value, -1)) {
                $value = substr($value, 1, -1);
            }

            if ($key !== '') {
                $values[$key] = $value;
            }
        }

        return $values;
    }

    /**
     * Writes the given values into the environment file, preserving the
     * comments and the ordering of the existing keys.
     *
     * @param  array<string, string|null>  $values
     */
    public static function write(array $values): bool
    {
        $path = self::path();

        if (! is_file($path)) {
            $template = base_path('.env.production.example');

            if (is_file($template)) {
                @copy($template, $path);
            } else {
                @file_put_contents($path, '');
            }
        }

        $lines = is_file($path) ? (file($path, FILE_IGNORE_NEW_LINES) ?: []) : [];
        $remaining = $values;
        $output = [];

        foreach ($lines as $line) {
            $trimmed = trim($line);

            if ($trimmed !== '' && ! str_starts_with($trimmed, '#') && str_contains($trimmed, '=')) {
                $key = trim(explode('=', $trimmed, 2)[0]);

                if (array_key_exists($key, $remaining)) {
                    $value = $remaining[$key];
                    unset($remaining[$key]);

                    $output[] = $key.'='.(is_string($value) ? self::escape($value) : 'null');

                    continue;
                }
            }

            $output[] = $line;
        }

        foreach ($remaining as $key => $value) {
            $output[] = $key.'='.($value === null ? '' : self::escape((string) $value));
        }

        $temporary = $path.'.setup-tmp';

        if (@file_put_contents($temporary, implode(PHP_EOL, $output).PHP_EOL) === false) {
            return false;
        }

        @chmod($temporary, 0640);

        if (! @rename($temporary, $path)) {
            @unlink($temporary);

            return false;
        }

        @chmod($path, 0640);

        return true;
    }

    /**
     * Quotes a value when it contains characters that the dotenv parser would
     * otherwise mangle.
     */
    private static function escape(string $value): string
    {
        if ($value === '') {
            return '';
        }

        if (preg_match('/[^\w\.\-\/:@=\+,\s]/', $value) || str_contains($value, ' ')) {
            return '"'.str_replace('"', '\\"', $value).'"';
        }

        return $value;
    }

    /**
     * Generates a fresh application key.
     */
    public static function generateAppKey(): string
    {
        return 'base64:'.base64_encode(random_bytes(32));
    }
}
