<?php

namespace App\Services\Setup;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Support\PermissionRegistry;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Installs the database schema and the minimum configuration rows that the
 * application needs in order to run.
 *
 * The installer never runs the demo seeders, so a fresh production database
 * contains no sample users, wallets, applications or financial transactions.
 */
class DatabaseInstaller
{
    /**
     * The seeders that are safe to run in production.
     *
     * @var array<int, class-string<\Illuminate\Database\Seeder>>
     */
    public const PRODUCTION_SEEDERS = [
        \Database\Seeders\RoleSeeder::class,
        \Database\Seeders\ServiceCatalogSeeder::class,
        \Database\Seeders\MarketplaceSeeder::class,
        \Database\Seeders\PlatformSeeder::class,
        \Database\Seeders\BlogContentSeeder::class,
        \Database\Seeders\OnboardingSeeder::class,
        \Database\Seeders\ApplicationActionPolicySeeder::class,
    ];

    /**
     * Tests a database connection without touching the application
     * configuration.
     *
     * @return array{ok:bool,message:string,server_version:?string}
     */
    public function testConnection(string $host, int $port, string $database, string $username, string $password): array
    {
        try {
            $pdo = new \PDO(
                sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $database),
                $username,
                $password,
                [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_TIMEOUT => 5]
            );

            $version = (string) $pdo->getAttribute(\PDO::ATTR_SERVER_VERSION);

            return [
                'ok' => true,
                'message' => 'Connection successful.',
                'server_version' => $version,
            ];
        } catch (\Throwable $exception) {
            return [
                'ok' => false,
                'message' => $this->friendlyDatabaseError($exception),
                'server_version' => null,
            ];
        }
    }

    /**
     * Detects whether the target database already holds an installation.
     */
    public function detectExistingInstallation(): array
    {
        try {
            if (! Schema::hasTable('migrations')) {
                return ['installed' => false, 'tables' => 0, 'users' => 0];
            }

            $tables = (int) DB::table('information_schema.tables')
                ->where('table_schema', DB::getDatabaseName())
                ->count();

            $users = Schema::hasTable('users')
                ? (int) DB::table('users')->count()
                : 0;

            $pending = (int) DB::table('migrations')->count();

            return [
                'installed' => $pending > 0 || $users > 0,
                'tables' => $tables,
                'users' => $users,
            ];
        } catch (\Throwable) {
            return ['installed' => false, 'tables' => 0, 'users' => 0];
        }
    }

    /**
     * Runs the migrations and the production seeders.
     *
     * @return array<string, mixed>
     */
    public function install(): array
    {
        $log = [];

        Artisan::call('migrate', ['--force' => true]);
        $log['migrate'] = trim(Artisan::output());

        $ran = [];

        foreach (self::PRODUCTION_SEEDERS as $seeder) {
            Artisan::call('db:seed', ['--class' => $seeder, '--force' => true]);
            $ran[] = class_basename($seeder);
        }

        $log['seeders'] = $ran;

        try {
            Artisan::call('storage:link');
            $log['storage_link'] = trim(Artisan::output());
        } catch (\Throwable $exception) {
            // Some shared hosts forbid symlinks. The requirement check reports
            // this and the operator can create the link manually.
            $log['storage_link'] = 'The public storage link could not be created automatically: '.$exception->getMessage();
        }

        return $log;
    }

    /**
     * Returns the migration status rows as a simple list.
     *
     * @return array<int, array{migration:string,ran:bool}>
     */
    public function migrationStatus(): array
    {
        $ran = [];

        try {
            if (Schema::hasTable('migrations')) {
                $ran = DB::table('migrations')->pluck('migration')->all();
            }
        } catch (\Throwable) {
            $ran = [];
        }

        $files = array_map(
            static fn (string $file): string => basename($file, '.php'),
            glob(base_path('database/migrations/*.php')) ?: []
        );

        sort($files);

        $status = [];

        foreach ($files as $file) {
            $status[] = [
                'migration' => $file,
                'ran' => in_array($file, $ran, true),
            ];
        }

        return $status;
    }

    /**
     * Creates the very first super administrator.
     *
     * @return array{ok:bool,message:string,user_id:?int}
     */
    public function createSuperAdmin(
        string $name,
        string $email,
        string $mobile,
        string $password,
        string $passwordConfirmation
    ): array {
        if ($password !== $passwordConfirmation) {
            return ['ok' => false, 'message' => 'The password confirmation does not match.', 'user_id' => null];
        }

        if (strlen($password) < 12) {
            return ['ok' => false, 'message' => 'The password must be at least 12 characters long.', 'user_id' => null];
        }

        if (User::where('email', $email)->exists()) {
            return ['ok' => false, 'message' => 'A user with this email address already exists.', 'user_id' => null];
        }

        $role = Role::where('slug', 'super_admin')->first();

        if (! $role) {
            return [
                'ok' => false,
                'message' => 'The super_admin role is missing. Run the database installation step again.',
                'user_id' => null,
            ];
        }

        $user = User::create([
            'uid' => 'SS-USR-'.str_pad((string) (User::count() + 1), 6, '0', STR_PAD_LEFT),
            'name' => $name,
            'email' => $email,
            'mobile' => $mobile,
            'password' => Hash::make($password),
            'status' => 'active',
            'role_id' => $role->id,
            'email_verified_at' => now(),
        ]);

        // The super administrator receives every permission in the registry.
        $permissionIds = Permission::pluck('id')->all();
        $user->permissions()->sync($permissionIds);

        return [
            'ok' => true,
            'message' => 'Super administrator created.',
            'user_id' => $user->id,
        ];
    }

    /**
     * Counts the permissions registered for the super administrator role.
     */
    public function permissionCounts(): array
    {
        return [
            'registered' => count(PermissionRegistry::flat()),
            'granted' => (int) Permission::count(),
            'super_admin_role' => (bool) Role::where('slug', 'super_admin')->exists(),
        ];
    }

    /**
     * Turns a PDO exception into a message that is safe to show.
     */
    private function friendlyDatabaseError(\Throwable $exception): string
    {
        $message = $exception->getMessage();

        if (str_contains($message, 'SQLSTATE[HY000] [1045]')) {
            return 'Access denied for the given user name or password.';
        }

        if (str_contains($message, 'SQLSTATE[HY000] [2002]')) {
            return 'Could not connect to the database host. Check the host name and port.';
        }

        if (str_contains($message, 'SQLSTATE[HY000] [1049]')) {
            return 'The database does not exist. Create it first in your hosting control panel.';
        }

        if (str_contains($message, 'SQLSTATE[HY000] [2003]')) {
            return 'Could not connect to the database server. Check the host, port and firewall rules.';
        }

        if (str_contains($message, 'Access denied for user')) {
            return 'Access denied for the given user name or password.';
        }

        return Str::limit(preg_replace('/\s+/', ' ', $message) ?: 'The connection failed.', 200);
    }
}
