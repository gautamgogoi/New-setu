<?php

namespace App\Services\Setup;

/**
 * Runs the server requirement checks shown in step 1 of the installer.
 *
 * Every check returns a label, a state (pass, warning, failed) and a detail
 * message. Mandatory failures block the installer from moving forward.
 */
class RequirementsChecker
{
    public const PASS = 'pass';

    public const WARNING = 'warning';

    public const FAILED = 'failed';

    /**
     * PHP extensions required by the application and its Composer packages.
     *
     * @var array<int, string>
     */
    private const REQUIRED_EXTENSIONS = [
        'pdo',
        'pdo_mysql',
        'mbstring',
        'openssl',
        'tokenizer',
        'xml',
        'dom',
        'simplexml',
        'xmlreader',
        'xmlwriter',
        'libxml',
        'ctype',
        'json',
        'fileinfo',
        'bcmath',
        'curl',
        'iconv',
        'zlib',
        'zip',
    ];

    /**
     * Extensions that are recommended but not required by the application.
     *
     * @var array<int, string>
     */
    private const RECOMMENDED_EXTENSIONS = [
        'gd',
        'intl',
    ];

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    public function run(): array
    {
        return array_merge(
            $this->phpChecks(),
            $this->extensionChecks(),
            $this->databaseChecks(),
            $this->filesystemChecks(),
            $this->iniChecks(),
            $this->applicationChecks(),
            $this->networkChecks(),
        );
    }

    /**
     * @param  array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>  $checks
     */
    public function hasBlockingFailure(array $checks): bool
    {
        foreach ($checks as $check) {
            if ($check['state'] === self::FAILED && $check['mandatory']) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function phpChecks(): array
    {
        $version = PHP_VERSION;

        return [[
            'key' => 'php_version',
            'label' => 'PHP version 8.2 or newer',
            'state' => version_compare($version, '8.2.0', '>=') ? self::PASS : self::FAILED,
            'detail' => 'Detected PHP '.$version,
            'mandatory' => true,
        ]];
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function extensionChecks(): array
    {
        $checks = [];

        foreach (self::REQUIRED_EXTENSIONS as $extension) {
            $loaded = extension_loaded($extension);

            $checks[] = [
                'key' => 'ext_'.$extension,
                'label' => 'PHP extension: '.$extension,
                'state' => $loaded ? self::PASS : self::FAILED,
                'detail' => $loaded ? 'Extension is available.' : 'Extension is missing. Enable it in your PHP configuration.',
                'mandatory' => true,
            ];
        }

        foreach (self::RECOMMENDED_EXTENSIONS as $extension) {
            $loaded = extension_loaded($extension);

            $checks[] = [
                'key' => 'ext_'.$extension,
                'label' => 'PHP extension: '.$extension,
                'state' => $loaded ? self::PASS : self::WARNING,
                'detail' => $loaded
                    ? 'Extension is available.'
                    : 'Extension is missing. It is only needed for Excel image handling and internationalised formatting.',
                'mandatory' => false,
            ];
        }

        return $checks;
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function databaseChecks(): array
    {
        $drivers = class_exists(\PDO::class) ? \PDO::getAvailableDrivers() : [];

        $checks = [[
            'key' => 'pdo_mysql_driver',
            'label' => 'PDO MySQL driver',
            'state' => in_array('mysql', $drivers, true) ? self::PASS : self::FAILED,
            'detail' => in_array('mysql', $drivers, true)
                ? 'The mysql PDO driver is available.'
                : 'The mysql PDO driver is missing. Enable pdo_mysql in your PHP configuration.',
            'mandatory' => true,
        ]];

        $server = $this->databaseServerVersion();

        if ($server === null) {
            $checks[] = [
                'key' => 'db_server',
                'label' => 'MySQL / MariaDB server reachable',
                'state' => self::WARNING,
                'detail' => 'The database connection has not been configured yet. This is checked again in step 2.',
                'mandatory' => false,
            ];
        } else {
            $checks[] = [
                'key' => 'db_server',
                'label' => 'MySQL / MariaDB server reachable',
                'state' => self::PASS,
                'detail' => 'Connected to '.$server,
                'mandatory' => true,
            ];
        }

        return $checks;
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function filesystemChecks(): array
    {
        $checks = [];

        $writable = [
            'storage' => storage_path(),
            'bootstrap_cache' => base_path('bootstrap/cache'),
            'environment_file' => base_path('.env'),
        ];

        foreach ($writable as $key => $path) {
            if ($key === 'environment_file') {
                $exists = is_file($path);
                $writableNow = $exists ? is_writable($path) : is_writable(dirname($path));

                $checks[] = [
                    'key' => 'writable_'.$key,
                    'label' => 'Writable: .env',
                    'state' => $writableNow ? self::PASS : self::FAILED,
                    'detail' => $writableNow
                        ? 'The environment file can be written.'
                        : 'Make the application directory writable so the installer can store the configuration.',
                    'mandatory' => true,
                ];

                continue;
            }

            $writableNow = is_dir($path) && is_writable($path);

            $checks[] = [
                'key' => 'writable_'.$key,
                'label' => 'Writable: '.basename($path),
                'state' => $writableNow ? self::PASS : self::FAILED,
                'detail' => $writableNow
                    ? 'Directory is writable.'
                    : 'Run: chmod -R 775 '.$path.' && chown -R <php-user>:<php-user> '.$path,
                'mandatory' => true,
            ];
        }

        $links = [
            'storage_link' => public_path('storage'),
        ];

        foreach ($links as $key => $path) {
            $exists = file_exists($path);

            $checks[] = [
                'key' => $key,
                'label' => 'Public storage symlink',
                'state' => $exists ? self::PASS : self::WARNING,
                'detail' => $exists
                    ? 'The public storage link exists.'
                    : 'The installer creates it automatically. If it fails, run: php artisan storage:link',
                'mandatory' => false,
            ];
        }

        return $checks;
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function iniChecks(): array
    {
        $checks = [];

        $limits = [
            ['upload_max_filesize', '8M', 'Upload file size limit'],
            ['post_max_size', '8M', 'POST body size limit'],
            ['memory_limit', '256M', 'PHP memory limit'],
        ];

        foreach ($limits as [$key, $required, $label]) {
            $current = (string) ini_get($key);
            $ok = $this->iniAtLeast($current, $required);

            $checks[] = [
                'key' => 'ini_'.$key,
                'label' => $label,
                'state' => $ok ? self::PASS : self::WARNING,
                'detail' => 'Current value: '.$current.' (recommended: at least '.$required.')',
                'mandatory' => false,
            ];
        }

        $checks[] = [
            'key' => 'ini_openssl',
            'label' => 'OpenSSL available for HTTPS',
            'state' => extension_loaded('openssl') ? self::PASS : self::FAILED,
            'detail' => extension_loaded('openssl')
                ? 'OpenSSL is available.'
                : 'OpenSSL is required to serve the application over HTTPS.',
            'mandatory' => true,
        ];

        return $checks;
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function applicationChecks(): array
    {
        $checks = [];

        $vendor = is_file(base_path('vendor/autoload.php'));

        $checks[] = [
            'key' => 'composer_dependencies',
            'label' => 'Composer dependencies installed',
            'state' => $vendor ? self::PASS : self::FAILED,
            'detail' => $vendor
                ? 'vendor/autoload.php is present.'
                : 'The vendor directory is missing. Extract the full archive or run: composer install --no-dev --optimize-autoloader',
            'mandatory' => true,
        ];

        $migrations = glob(base_path('database/migrations/*.php')) ?: [];

        $checks[] = [
            'key' => 'migrations',
            'label' => 'Database migrations available',
            'state' => count($migrations) > 0 ? self::PASS : self::FAILED,
            'detail' => count($migrations).' migration file(s) found.',
            'mandatory' => true,
        ];

        $seeders = glob(base_path('database/seeders/*.php')) ?: [];

        $checks[] = [
            'key' => 'seeders',
            'label' => 'Production seeders available',
            'state' => count($seeders) > 0 ? self::PASS : self::FAILED,
            'detail' => count($seeders).' seeder file(s) found.',
            'mandatory' => true,
        ];

        $frontend = $this->frontendBuildPath();

        $checks[] = [
            'key' => 'frontend_build',
            'label' => 'Frontend build present',
            'state' => $frontend !== null ? self::PASS : self::WARNING,
            'detail' => $frontend !== null
                ? 'Frontend bundle found at '.$frontend.'.'
                : 'The frontend bundle was not found next to the API. If the Next.js app runs on a separate host this is expected.',
            'mandatory' => false,
        ];

        $checks[] = [
            'key' => 'laravel_storage_framework',
            'label' => 'Framework storage directories present',
            'state' => is_dir(storage_path('framework/views')) ? self::PASS : self::FAILED,
            'detail' => is_dir(storage_path('framework/views'))
                ? 'storage/framework is ready.'
                : 'storage/framework is missing. Extract the full archive.',
            'mandatory' => true,
        ];

        return $checks;
    }

    /**
     * @return array<int, array{key:string,label:string,state:string,detail:string,mandatory:bool}>
     */
    private function networkChecks(): array
    {
        $https = request()->isSecure()
            || strtolower((string) request()->header('X-Forwarded-Proto')) === 'https';

        $checks = [[
            'key' => 'https',
            'label' => 'HTTPS connection',
            'state' => $https ? self::PASS : self::WARNING,
            'detail' => $https
                ? 'The current request is served over HTTPS.'
                : 'This request is not over HTTPS. Enable an SSL certificate and redirect HTTP to HTTPS.',
            'mandatory' => false,
        ]];

        $host = request()->getHost();
        $configured = parse_url((string) config('app.url'), PHP_URL_HOST);

        $domainMatches = $host !== '' && ($host === $configured || str_ends_with($host, '.'.(string) $configured));

        $checks[] = [
            'key' => 'domain',
            'label' => 'Domain configuration',
            'state' => $domainMatches ? self::PASS : self::WARNING,
            'detail' => $domainMatches
                ? 'The current host '.$host.' matches the configured application URL.'
                : 'The current host is '.$host.' while the application URL points to '.($configured ?: 'not set').'. Update APP_URL in step 5 if this is intentional.',
            'mandatory' => false,
        ];

        return $checks;
    }

    /**
     * Reads the database server version using the currently configured
     * connection, if it is reachable.
     */
    public function databaseServerVersion(): ?string
    {
        try {
            $connection = config('database.default');
            $name = config("database.connections.{$connection}.driver");

            if (! in_array($name, ['mysql', 'mariadb'], true)) {
                return null;
            }

            $pdo = \DB::connection()->getPdo();

            return (string) $pdo->getAttribute(\PDO::ATTR_SERVER_VERSION);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Locates the compiled frontend bundle when it is deployed next to the API.
     */
    public function frontendBuildPath(): ?string
    {
        $candidates = [
            base_path('../frontend/.next/standalone/server.js'),
            base_path('../frontend/.next/server.js'),
            base_path('public/frontend/server.js'),
        ];

        foreach ($candidates as $candidate) {
            if (is_file($candidate)) {
                return $candidate;
            }
        }

        return null;
    }

    /**
     * Compares two php.ini shorthand values.
     */
    private function iniAtLeast(string $current, string $required): bool
    {
        $toBytes = static function (string $value): int {
            $value = trim($value);

            if ($value === '' || $value === '-1') {
                return 0;
            }

            $unit = strtolower(substr($value, -1));
            $number = (int) $value;

            return match ($unit) {
                'g' => $number * 1024 * 1024 * 1024,
                'm' => $number * 1024 * 1024,
                'k' => $number * 1024,
                default => $number,
            };
        };

        if (trim($current) === '-1') {
            return true;
        }

        return $toBytes($current) >= $toBytes($required);
    }
}
