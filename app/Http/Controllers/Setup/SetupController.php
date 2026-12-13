<?php

namespace App\Http\Controllers\Setup;

use App\Http\Controllers\Controller;
use App\Services\Setup\DatabaseInstaller;
use App\Services\Setup\EnvironmentApplier;
use App\Services\Setup\EnvWriter;
use App\Services\Setup\InstallerLock;
use App\Services\Setup\InstallerProgress;
use App\Services\Setup\RequirementsChecker;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\View\View;

/**
 * The one-time production installer.
 *
 * Every step validates its input on the server, writes only to the
 * application's own configuration, and never renders a stored secret back to
 * the browser.
 */
class SetupController extends Controller
{
    public function __construct(
        private readonly RequirementsChecker $requirements,
        private readonly DatabaseInstaller $installer,
        private readonly EnvironmentApplier $applier,
    ) {
    }

    /**
     * Step 1: server requirements.
     */
    public function index(Request $request): View|RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        $checks = $this->requirements->run();
        $blocked = $this->requirements->hasBlockingFailure($checks);

        return view('setup.requirements', [
            'checks' => $checks,
            'blocked' => $blocked,
            'progress' => $this->progress($request),
        ]);
    }

    /**
     * Confirms that the requirement checks passed and moves to step 2.
     */
    public function continueToDatabase(Request $request): RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        $checks = $this->requirements->run();

        if ($this->requirements->hasBlockingFailure($checks)) {
            return redirect()->route('setup.index')->withErrors([
                'requirements' => 'Resolve the failed checks before continuing.',
            ]);
        }

        InstallerProgress::complete('requirements');

        return redirect()->route('setup.database');
    }

    /**
     * Step 2: database configuration.
     */
    public function database(Request $request): View|RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('requirements')) {
            return redirect()->route('setup.index');
        }

        $current = EnvWriter::read();

        return view('setup.database', [
            'current' => [
                'host' => $current['DB_HOST'] ?? '127.0.0.1',
                'port' => $current['DB_PORT'] ?? '3306',
                'database' => $current['DB_DATABASE'] ?? '',
                'username' => $current['DB_USERNAME'] ?? '',
                'has_password' => ($current['DB_PASSWORD'] ?? '') !== '',
            ],
            'progress' => $this->progress($request),
        ]);
    }

    /**
     * Tests a database connection without persisting anything.
     */
    public function testDatabase(Request $request)
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        $data = $request->validate([
            'db_host' => ['required', 'string', 'max:190'],
            'db_port' => ['required', 'integer', 'min:1', 'max:65535'],
            'db_database' => ['required', 'string', 'max:64', 'regex:/^[A-Za-z0-9_\-]+$/'],
            'db_username' => ['required', 'string', 'max:80'],
            'db_password' => ['nullable', 'string', 'max:255'],
        ]);

        $result = $this->installer->testConnection(
            $data['db_host'],
            (int) $data['db_port'],
            $data['db_database'],
            $data['db_username'],
            (string) ($data['db_password'] ?? ''),
        );

        return response()->json([
            'ok' => $result['ok'],
            'message' => $result['message'],
            'server_version' => $result['server_version'],
        ]);
    }

    /**
     * Stores the database configuration in the environment file.
     */
    public function saveDatabase(Request $request): RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        $data = $request->validate([
            'db_host' => ['required', 'string', 'max:190'],
            'db_port' => ['required', 'integer', 'min:1', 'max:65535'],
            'db_database' => ['required', 'string', 'max:64', 'regex:/^[A-Za-z0-9_\-]+$/'],
            'db_username' => ['required', 'string', 'max:80'],
            'db_password' => ['nullable', 'string', 'max:255'],
        ]);

        $values = [
            'DB_CONNECTION' => 'mysql',
            'DB_HOST' => $data['db_host'],
            'DB_PORT' => (string) $data['db_port'],
            'DB_DATABASE' => $data['db_database'],
            'DB_USERNAME' => $data['db_username'],
            'DB_PASSWORD' => (string) ($data['db_password'] ?? ''),
        ];

        if (! EnvWriter::write($values)) {
            return back()->withErrors(['db_host' => 'The configuration file could not be written. Check the file permissions.']);
        }

        $this->applier->apply($values);

        InstallerProgress::complete('database');

        return redirect()->route('setup.install');
    }

    /**
     * Step 3: database installation.
     */
    public function install(Request $request): View|RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('database')) {
            return redirect()->route('setup.database');
        }

        $existing = $this->installer->detectExistingInstallation();

        return view('setup.install', [
            'existing' => $existing,
            'migrations' => $this->installer->migrationStatus(),
            'progress' => $this->progress($request),
        ]);
    }

    /**
     * Runs the migrations and the production seeders.
     */
    public function runInstall(Request $request): RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('database')) {
            return redirect()->route('setup.database');
        }

        $data = $request->validate([
            'confirm_existing' => ['nullable', 'boolean'],
            'confirm_database' => ['nullable', 'string', 'max:64'],
        ]);

        $existing = $this->installer->detectExistingInstallation();

        if ($existing['installed']) {
            $confirmed = (bool) $data['confirm_existing']
                && $data['confirm_database'] === config('database.connections.mysql.database');

            if (! $confirmed) {
                return back()->withErrors([
                    'confirm_existing' => 'This database already contains data. Type the database name exactly to continue. No data is ever dropped automatically.',
                ]);
            }
        }

        try {
            $log = $this->installer->install();
        } catch (\Throwable $exception) {
            report($exception);

            return back()->withErrors([
                'confirm_existing' => 'The installation failed: '.\Illuminate\Support\Str::limit($exception->getMessage(), 180),
            ]);
        }

        InstallerProgress::complete('installed');

        return redirect()->route('setup.admin');
    }

    /**
     * Step 4: super administrator.
     */
    public function admin(Request $request): View|RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('installed')) {
            return redirect()->route('setup.install');
        }

        return view('setup.admin', [
            'progress' => $this->progress($request),
            'permissions' => $this->installer->permissionCounts(),
        ]);
    }

    /**
     * Creates the first super administrator.
     */
    public function createAdmin(Request $request): RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('installed')) {
            return redirect()->route('setup.install');
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'mobile' => ['required', 'string', 'max:20', 'regex:/^[0-9+\-\s()]{6,20}$/'],
            'password' => ['required', 'confirmed', Password::min(12)->letters()->mixedCase()->numbers()->symbols()],
        ]);

        $result = $this->installer->createSuperAdmin(
            $data['name'],
            $data['email'],
            $data['mobile'],
            $data['password'],
            (string) $request->input('password_confirmation'),
        );

        if (! $result['ok']) {
            return back()->withErrors(['email' => $result['message']]);
        }

        InstallerProgress::complete('admin');

        return redirect()->route('setup.configuration');
    }

    /**
     * Step 5: application configuration.
     */
    public function configuration(Request $request): View|RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('admin')) {
            return redirect()->route('setup.admin');
        }

        $current = EnvWriter::read();

        return view('setup.configuration', [
            'current' => [
                'app_name' => $current['APP_NAME'] ?? 'SetuServe',
                'app_url' => $current['APP_URL'] ?? 'https://setuserve.com',
                'app_timezone' => $current['APP_TIMEZONE'] ?? 'Asia/Kolkata',
                'frontend_url' => $current['FRONTEND_URL'] ?? 'https://setuserve.com',
                'session_driver' => $current['SESSION_DRIVER'] ?? 'database',
                'cache_store' => $current['CACHE_STORE'] ?? 'database',
                'queue_connection' => $current['QUEUE_CONNECTION'] ?? 'database',
                'filesystem_disk' => $current['FILESYSTEM_DISK'] ?? 'public',
                'mail_mailer' => $current['MAIL_MAILER'] ?? 'smtp',
                'mail_host' => $current['MAIL_HOST'] ?? '',
                'mail_port' => $current['MAIL_PORT'] ?? '587',
                'mail_username' => $current['MAIL_USERNAME'] ?? '',
                'mail_from_address' => $current['MAIL_FROM_ADDRESS'] ?? 'support@setuserve.com',
                'has_app_key' => ($current['APP_KEY'] ?? '') !== '',
            ],
            'progress' => $this->progress($request),
        ]);
    }

    /**
     * Stores the application configuration and generates the application key.
     */
    public function saveConfiguration(Request $request): RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('admin')) {
            return redirect()->route('setup.admin');
        }

        $data = $request->validate([
            'app_name' => ['required', 'string', 'max:80'],
            'app_url' => ['required', 'url', 'max:190'],
            'app_timezone' => ['required', 'string', 'max:64'],
            'frontend_url' => ['required', 'url', 'max:190'],
            'session_driver' => ['required', 'in:database,file'],
            'cache_store' => ['required', 'in:database,file'],
            'queue_connection' => ['required', 'in:database,sync'],
            'filesystem_disk' => ['required', 'in:public,local,private'],
            'mail_mailer' => ['required', 'in:smtp,log'],
            'mail_host' => ['nullable', 'string', 'max:190'],
            'mail_port' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'mail_username' => ['nullable', 'string', 'max:190'],
            'mail_password' => ['nullable', 'string', 'max:255'],
            'mail_from_address' => ['required', 'email', 'max:190'],
        ]);

        $current = EnvWriter::read();

        $appKey = ($current['APP_KEY'] ?? '') !== ''
            ? $current['APP_KEY']
            : EnvWriter::generateAppKey();

        $values = [
            'APP_NAME' => $data['app_name'],
            'APP_ENV' => 'production',
            'APP_DEBUG' => 'false',
            'APP_KEY' => $appKey,
            'APP_URL' => rtrim($data['app_url'], '/'),
            'APP_TIMEZONE' => $data['app_timezone'],
            'FRONTEND_URL' => rtrim($data['frontend_url'], '/'),
            'SESSION_DRIVER' => $data['session_driver'],
            'SESSION_SECURE_COOKIE' => 'true',
            'SESSION_SAME_SITE' => 'lax',
            'CACHE_STORE' => $data['cache_store'],
            'QUEUE_CONNECTION' => $data['queue_connection'],
            'FILESYSTEM_DISK' => $data['filesystem_disk'],
            'MAIL_MAILER' => $data['mail_mailer'],
            'MAIL_SCHEME' => 'smtp',
            'MAIL_HOST' => $data['mail_host'] ?? '',
            'MAIL_PORT' => (string) ($data['mail_port'] ?? 587),
            'MAIL_USERNAME' => $data['mail_username'] ?? '',
            'MAIL_PASSWORD' => $data['mail_password'] ?? '',
            'MAIL_FROM_ADDRESS' => $data['mail_from_address'],
            'MAIL_FROM_NAME' => '"${APP_NAME}"',
            'SANCTUM_STATEFUL_DOMAINS' => $this->statefulDomains($data['app_url'], $data['frontend_url']),
        ];

        if (! EnvWriter::write($values)) {
            return back()->withErrors(['app_name' => 'The configuration file could not be written. Check the file permissions.']);
        }

        $this->applier->apply($values);

        InstallerProgress::complete('configuration');

        return redirect()->route('setup.complete');
    }

    /**
     * Step 6: verification and completion.
     */
    public function complete(Request $request): View|RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('configuration')) {
            return redirect()->route('setup.configuration');
        }

        $checks = $this->completionChecks();

        return view('setup.complete', [
            'checks' => $checks,
            'progress' => $this->progress($request),
        ]);
    }

    /**
     * Finishes the installation and locks the installer.
     */
    public function finish(Request $request): RedirectResponse
    {
        if (InstallerLock::isInstalled()) {
            return response()->view('setup.installed', [], 403);
        }

        if (! InstallerProgress::isComplete('configuration')) {
            return redirect()->route('setup.configuration');
        }

        foreach (['config:clear', 'route:clear', 'view:clear', 'cache:clear', 'event:clear'] as $command) {
            try {
                Artisan::call($command);
            } catch (\Throwable) {
                // A cache that cannot be cleared must not abort the installer.
            }
        }

        if (! InstallerLock::lock()) {
            return back()->withErrors([
                'app_name' => 'The installation marker could not be written. Make storage/app/setup writable.',
            ]);
        }

        InstallerProgress::reset();

        return redirect()->route('setup.done');
    }

    /**
     * The final confirmation page.
     */
    public function done(): View
    {
        return view('setup.done', [
            'app_url' => config('app.url'),
        ]);
    }

    /**
     * Runs the final verification before the installer is locked.
     *
     * @return array<int, array{label:string,state:string,detail:string}>
     */
    private function completionChecks(): array
    {
        $checks = [];
        $current = EnvWriter::read();

        $checks[] = [
            'label' => 'Environment file',
            'state' => ($current['APP_KEY'] ?? '') !== '' ? RequirementsChecker::PASS : RequirementsChecker::FAILED,
            'detail' => ($current['APP_KEY'] ?? '') !== ''
                ? 'APP_KEY is configured and APP_ENV is '.(($current['APP_ENV'] ?? 'unknown')).'.'
                : 'APP_KEY is missing.',
        ];

        $checks[] = [
            'label' => 'Database connection',
            'state' => $this->requirements->databaseServerVersion() !== null ? 'pass' : 'failed',
            'detail' => $this->requirements->databaseServerVersion() !== null
                ? 'The application is connected to the database.'
                : 'The application cannot reach the database.',
        ];

        $migrations = $this->installer->migrationStatus();
        $pending = array_values(array_filter($migrations, static fn (array $row): bool => ! $row['ran']));

        $checks[] = [
            'label' => 'Database schema',
            'state' => $pending === [] && $migrations !== [] ? 'pass' : 'failed',
            'detail' => $pending === []
                ? count($migrations).' migrations applied.'
                : count($pending).' migration(s) are still pending.',
        ];

        $permissions = $this->installer->permissionCounts();

        $checks[] = [
            'label' => 'Super administrator',
            'state' => $permissions['super_admin_role'] ? 'pass' : 'failed',
            'detail' => $permissions['super_admin_role']
                ? 'The super_admin role exists with '.$permissions['granted'].' permissions.'
                : 'The super_admin role is missing.',
        ];

        $checks[] = [
            'label' => 'Writable storage',
            'state' => is_writable(storage_path()) ? 'pass' : 'failed',
            'detail' => is_writable(storage_path())
                ? 'storage/ is writable.'
                : 'storage/ is not writable.',
        ];

        $checks[] = [
            'label' => 'Public storage link',
            'state' => file_exists(public_path('storage')) ? 'pass' : 'warning',
            'detail' => file_exists(public_path('storage'))
                ? 'Public uploads are served from storage/app/public.'
                : 'Run: php artisan storage:link',
        ];

        return $checks;
    }

    /**
     * Builds the comma separated list of stateful Sanctum domains.
     */
    private function statefulDomains(string $appUrl, string $frontendUrl): string
    {
        $hosts = [];

        foreach ([$appUrl, $frontendUrl] as $url) {
            $host = parse_url($url, PHP_URL_HOST);

            if (is_string($host) && $host !== '') {
                $hosts[] = $host;
                $hosts[] = 'www.'.$host;
            }
        }

        return implode(',', array_values(array_unique($hosts)));
    }

    /**
     * The completion state of the individual steps.
     *
     * @return array<string, bool>
     */
    private function progress(Request $request): array
    {
        return InstallerProgress::all();
    }
}
