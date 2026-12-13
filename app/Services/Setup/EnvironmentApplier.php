<?php

namespace App\Services\Setup;

use Illuminate\Support\Facades\DB;

/**
 * Applies the values written to the environment file to the running
 * application so the installer can continue working in the same request.
 */
class EnvironmentApplier
{
    /**
     * @param  array<string, string|null>  $values
     */
    public function apply(array $values): void
    {
        $map = [
            'APP_NAME' => 'app.name',
            'APP_ENV' => 'app.env',
            'APP_DEBUG' => 'app.debug',
            'APP_URL' => 'app.url',
            'APP_TIMEZONE' => 'app.timezone',
            'FRONTEND_URL' => 'app.frontend_url',
            'SESSION_DRIVER' => 'session.driver',
            'SESSION_SECURE_COOKIE' => 'session.secure',
            'SESSION_SAME_SITE' => 'session.same_site',
            'CACHE_STORE' => 'cache.default',
            'QUEUE_CONNECTION' => 'queue.default',
            'FILESYSTEM_DISK' => 'filesystems.default',
            'MAIL_MAILER' => 'mail.default',
            'MAIL_HOST' => 'mail.mailers.smtp.host',
            'MAIL_PORT' => 'mail.mailers.smtp.port',
            'MAIL_USERNAME' => 'mail.mailers.smtp.username',
            'MAIL_PASSWORD' => 'mail.mailers.smtp.password',
            'MAIL_FROM_ADDRESS' => 'mail.from.address',
            'MAIL_FROM_NAME' => 'mail.from.name',
            'SANCTUM_STATEFUL_DOMAINS' => 'sanctum.stateful',
        ];

        foreach ($map as $key => $configKey) {
            if (! array_key_exists($key, $values)) {
                continue;
            }

            $value = $values[$key];

            if ($configKey === 'app.debug') {
                config([$configKey => filter_var($value, FILTER_VALIDATE_BOOLEAN)]);

                continue;
            }

            if ($configKey === 'sanctum.stateful') {
                config([$configKey => array_values(array_filter(array_map('trim', explode(',', (string) $value))))]);

                continue;
            }

            config([$configKey => $value]);
        }

        if (isset($values['APP_KEY']) && $values['APP_KEY'] !== '') {
            config(['app.key' => $values['APP_KEY']]);
        }

        $this->applyDatabase($values);
    }

    /**
     * @param  array<string, string|null>  $values
     */
    private function applyDatabase(array $values): void
    {
        if (! isset($values['DB_CONNECTION'])) {
            return;
        }

        $connection = $values['DB_CONNECTION'];

        if (! in_array($connection, ['mysql', 'mariadb'], true)) {
            return;
        }

        config([
            'database.default' => $connection,
            "database.connections.{$connection}.host" => $values['DB_HOST'] ?? '127.0.0.1',
            "database.connections.{$connection}.port" => $values['DB_PORT'] ?? '3306',
            "database.connections.{$connection}.database" => $values['DB_DATABASE'] ?? '',
            "database.connections.{$connection}.username" => $values['DB_USERNAME'] ?? '',
            "database.connections.{$connection}.password" => $values['DB_PASSWORD'] ?? '',
        ]);

        DB::purge($connection);
    }
}
