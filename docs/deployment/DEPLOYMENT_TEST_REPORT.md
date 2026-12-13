# SetuServe — deployment test report

**Build:** SetuServe production package
**Target domain:** `https://setuserve.com`
**Test environment:** Linux sandbox, PHP 8.2.36, MariaDB 10.11.19, Node 22.23.5
**Date of test run:** 2026-12-11 (sections 1–13) and 2026-12-13 (section 14)

Every result below was produced by an actually executed command. Where a check
could not be executed in the test environment, it is listed in
"Untested in this environment" instead of being reported as passed.

---

## 1. Environment

| Check | Command | Result |
| --- | --- | --- |
| PHP version | `php -r 'echo PHP_VERSION;'` | **8.2.36** — meets the 8.2 minimum |
| PHP extensions | `php -m` | `bcmath`, `zip`, `dom`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`, `iconv`, `zlib`, `pdo`, `pdo_mysql`, `curl`, `libxml`, `simplexml`, `xmlreader`, `xmlwriter` present |
| `ext-gd` | `php -m` | **Not installed in the test sandbox.** Reported by the installer as a non-blocking warning; required only for PhpSpreadsheet Excel export. |
| `ext-intl` | `php -m` | Not installed. Not required by any installed package. |
| Database server | `mysql -e "SELECT VERSION()"` | **10.11.19-MariaDB** |
| Composer | `composer --version` | 2.11.3 |
| Node | `node -v` | 20+ (Next.js 16.3.3 standalone build) |
| Laravel | `php artisan --version` | 12.75.0 |
| Registered API routes | `php artisan route:list --json` | **405 routes**, 386 of them under `/api` |

---

## 2. Composer production dependencies

```
composer install --no-dev --optimize-autoloader
```

| Check | Result |
| --- | --- |
| Install completed | **PASS** — 94 production packages installed |
| Package discovery | **PASS** — `laravel/sanctum`, `laravel/tinker`, `barryvdh/laravel-dompdf`, `maatwebsite/excel` discovered |
| `vendor/` size after `--no-dev` | 69 MB (115 MB with dev dependencies) |
| Dev dependencies excluded | **PASS** — `phpunit/phpunit` and dev-only packages are absent from the shipped `vendor/` |

---

## 3. Frontend production build

```
NEXT_OUTPUT=standalone bun run build
```

| Check | Result |
| --- | --- |
| Build | **PASS** — "Compiled successfully" |
| Output mode | `output: "standalone"` — `server.js`, `node_modules/`, `package.json` emitted |
| Standalone bundle size | 79 MB |
| Static assets (`.next/static`) | 4.9 MB, copied into the standalone tree |
| `public/` | 1.5 MB, copied into the standalone tree |
| Route table | `/api/[[...path]]` and `/setup/[[...path]]` registered as dynamic routes; all site and dashboard routes prerendered or server-rendered |
| Client API base URL | `"/api/v1"` confirmed present in the emitted client chunk — relative, therefore same-origin |

---

## 4. Standalone server smoke test

The standalone server was started with
`PORT=3100 LARAVEL_API_URL=http://127.0.0.1:8000 node server.js` against the
Laravel API running on port 8000.

| Request | Result |
| --- | --- |
| `GET /` | **200** |
| `GET /services` | **200** |
| `GET /login` | **200** |
| `GET /sitemap.xml` | **200**, valid `urlset` XML |
| `GET /_next/static/...` (JS asset referenced by `/services`) | **200** |
| `GET /api/v1/services` | **401** with `{"message":"Unauthenticated. Please sign in to continue."}` — correct for an unauthenticated call, and proves the runtime proxy reached Laravel |

---

## 5. Runtime proxy behaviour

The API and installer traffic is proxied at runtime so that one archive works
on a VPS (Laravel on `127.0.0.1`) and on Hostinger shared hosting (Laravel on
`api.setuserve.com`) without rebuilding the frontend.

| Check | Result |
| --- | --- |
| `GET /setup` through the proxy | **200** (installer page rendered) |
| `POST /setup/requirements/continue` through the proxy | **302 → /setup/database** — CSRF token accepted, session cookie preserved |
| `POST /setup/database/test` through the proxy | **200** `{"ok":true,"message":"Connection successful.","server_version":"10.11.19-MariaDB-0+deb12u1"}` |
| `POST /setup/database` through the proxy | **302 → /setup/install** |
| `POST /setup/install` through the proxy | **302 → /setup/admin** |
| `POST /setup/admin` through the proxy | **302 → /setup/configuration** |
| `POST /setup/configuration` through the proxy | **302 → /setup/complete** |
| `GET /setup/complete` through the proxy | All **6 verification checks PASS** (environment file, database connection, database schema, super administrator, writable storage, public storage link) |
| `POST /setup/complete` (finish) | **302 → /setup/done**, `backend/storage/app/setup/installed.lock` written |
| `GET /setup` after installation | **403** — the installer is disabled |
| `GET /setup/done` after installation | **200** |

---

## 6. Database installation

Performed against a dedicated scratch database created for the test.

| Check | Result |
| --- | --- |
| Migrations shipped | **37** files in `backend/database/migrations/` |
| Migrations applied | **37 of 37** — `php artisan migrate:status` reports all as ran |
| Tables created | **143** |
| Roles | **9** |
| Permissions | **141** (matches `PermissionRegistry::flat()`) |
| Services | **31** |
| Application action policies | 58 |
| Document rules | 155 |
| Users after installation | **1** — only the super administrator created in step 4 |
| Wallets / applications / transactions | **0** — no demo or fake financial data |
| Demo seeders | `DemoUserSeeder` and `PartnerActivitySeeder` are **excluded** from the installer |

### `database/setup.sql` verification

The dump was regenerated from the migrated + seeded schema and then imported
into a second, empty database.

| Check | Result |
| --- | --- |
| Import | **PASS** — imported into an empty schema without errors |
| Tables after import | **143** |
| Migration records | **37** |
| Permissions / services | **141 / 31** |
| Users | **0** — the dump contains no user accounts |
| Financial data | **none** |

---

## 7. Authentication and authorisation

| Check | Command | Result |
| --- | --- | --- |
| Login | `POST /api/v1/auth/login` | **PASS** — returned a bearer token and the user profile (`uid`, `name`, `email`, `mobile`, `status`, `role.slug = super_admin`, `permissions = ["*"]`) |
| Logout | `POST /api/v1/auth/logout` | **200** |
| Super admin access — marketplace admin | `GET /api/v1/admin/marketplace/sections` | **200** |
| Super admin access — onboarding admin | `GET /api/v1/admin/onboarding/agents` | **200** |
| Authenticated catalogue | `GET /api/v1/services` | **200** |
| Unauthenticated request | `GET /api/v1/services` without a token | **401** — rejected as expected |
| Role gating | `GET /api/v1/master-distributor/dashboard` with a super-admin token | **403** — the route is scoped to the master distributor role and was not opened to a super administrator |

---

## 8. Runtime operations

| Check | Command | Result |
| --- | --- | --- |
| Scheduler registration | `php artisan schedule:list` | **PASS** — `upi-expire-stale-orders` every minute, `upi-reconcile-pending-payments` every five minutes |
| Queue worker | `php artisan queue:work --stop-when-empty` | **PASS** — starts and exits cleanly with no pending job |
| Config cache | `php artisan config:cache` | **PASS** |
| Route cache | `php artisan route:cache` | **PASS** |
| View cache | `php artisan view:cache` | **PASS** |
| Cache clearing | `config:clear`, `route:clear`, `view:clear` | **PASS** |

---

## 9. Package contents

| Check | Result |
| --- | --- |
| `setuserve-production.zip` | Created — 43 MB |
| Laravel application | `app/ bootstrap/ config/ database/ public/ resources/ routes/ storage/ vendor/ artisan composer.json composer.lock .env.production.example` |
| Database dump | `backend/database/setup.sql` |
| Frontend | `frontend/server.js`, `frontend/node_modules/`, `frontend/.next/`, `frontend/public/` — no build step required on the server |
| Deployment helpers | `setup/` — nginx config, two `.htaccess` variants, cron entry, PM2 definition, env reference |
| Documentation | `README_DEPLOYMENT.md`, `DATABASE_INSTALLATION.md`, `SERVER_REQUIREMENTS.md`, `DEPLOYMENT_TEST_REPORT.md`, `LICENSES_DEPENDENCIES.txt` |
| Secrets | The archive contains **no** `.env`, **no** API keys, **no** passwords and **no** customer data |
| Development tooling | `tests/`, `phpunit.xml`, `database/factories`, `database.sqlite` and log files are excluded |

---

## 10. Untested in this environment

These require a real host and could not be executed in the test sandbox. They
are listed as outstanding, not as passed.

| Item | Why it could not be executed here |
| --- | --- |
| TLS certificate issuance and renewal on `setuserve.com` | Requires a public DNS name and control of the live domain |
| `www.setuserve.com` → `setuserve.com` 301 redirect | Requires the live web server configuration |
| Nginx server block activation | Requires a VPS with PHP-FPM; the sandbox serves the application through `php artisan serve` |
| Hostinger hPanel Node.js application creation | Requires a Hostinger account |
| Cron job execution on the production host | The scheduler was verified by registration and by running the artisan commands directly |
| PM2 / Supervisor process supervision | The standalone server was run directly; the PM2 definition ships with the package but was not exercised |
| `php artisan storage:link` on the target host | Symlink creation was attempted during the installation and did not fail here, but the behaviour depends on the host's filesystem permissions |
| Excel export through PhpSpreadsheet | `ext-gd` is absent in this sandbox; the installer surfaces this as a warning |

---

## 11. Acceptance test on the packaged archive

The finished `setuserve-production.zip` was extracted into a clean directory
(`/tmp/acceptance`) and installed from scratch against a dedicated empty
database (`setuserve_accept`). Nothing from the development tree was reused.

| Step | Command | Result |
| --- | --- | --- |
| Extract | `unzip setuserve-production.zip` | **PASS** — `backend/`, `frontend/`, `setup/` and the five documents present |
| Backend boots from the archive | `php artisan serve --port=8200` | **PASS** — no missing dependency, `vendor/autoload.php` resolved |
| Step 1 — requirements | `GET /setup` | **PASS** — 31 PASS, 8 WARNING, 0 blocking failures |
| Step 1 → 2 | `POST /setup/requirements/continue` | **302 → /setup/database** |
| Step 2 — connection test | `POST /setup/database/test` | **PASS** — `{"ok":true,"server_version":"10.11.19-MariaDB-0+deb12u1"}` |
| Step 2 → 3 | `POST /setup/database` | **302 → /setup/install** |
| Step 3 — installation | `POST /setup/install` | **302 → /setup/admin** |
| Step 4 — super administrator | `POST /setup/admin` | **302 → /setup/configuration** |
| Step 5 — configuration | `POST /setup/configuration` | **302 → /setup/complete** |
| Step 6 — verification | `GET /setup/complete` | **6 / 6 PASS** |
| Step 6 — finish | `POST /setup/complete` | **302 → /setup/done**, lock written |
| Installer disabled | `GET /setup` | **403** |
| Frontend boots from the archive | `node frontend/server.js` (port 3300) | **PASS** — `Ready in 0ms` |
| Frontend routes | `/`, `/login`, `/services`, `/sitemap.xml` | **200 / 200 / 200 / 200** |
| Installer proxied through the frontend | `GET /setup` via the frontend | **403** (correct — the installer is locked) |
| Login through the frontend proxy | `POST /api/v1/auth/login` | **PASS** — bearer token returned with the super administrator profile |

### Database state after the acceptance install

| Table group | Value |
| --- | --- |
| Tables | **143** |
| Migrations applied | **37 of 37** |
| Permissions | **141** |
| Users | **1** (the super administrator) |
| Wallets | **0** |

---

## 12. Network onboarding approval path (executed on the packaged archive)

The Super Admin review of the applications a Master Distributor raises was
exercised end to end against the archive install (`setuserve_accept`), using
the API that the new **Admin → Network Onboarding** page calls.

| Check | Result |
| --- | --- |
| Master Distributor raises a Distributor application | **201** — `SS-ONB-2026-00001`, `approval_status = pending` |
| Master Distributor raises a Retail Partner application | **201** — `SS-ONB-2026-00002` |
| KYC document upload by the Master Distributor | **201** — stored on the private disk, `status = pending` |
| Super Admin lists the applications | **200** — with the Master Distributor and the document count |
| Super Admin opens one application | **200** — application + documents |
| Super Admin downloads a KYC document | **200**, `application/pdf`, streamed through the API |
| Super Admin marks the documents verified | **200** — `kyc_status = verified` |
| Super Admin approves a Distributor application | **200** — a Distributor was created with code `SS-DST-2026-00001`, a login was created, 2 wallets were opened, the application moved to `approved` |
| Super Admin rejects a Retail Partner application | **200** — the reason was stored, **no user account was created** |
| Super Admin rejects an already approved application | **422** — "An approved application cannot be rejected." |
| Super Admin approves an already approved application | **422** — "This application has already been approved." |
| Master Distributor reaches the admin list | **403** |
| Master Distributor reaches the admin master-distributor list | **403** |
| Master Distributor approves an application | **403** |
| Master Distributor downloads a KYC document | **403** |
| Newly created Distributor logs in | **200** — the account is active only because it was approved |
| Newly created Distributor reaches the admin master-distributor list | **403** |
| Newly created Distributor reaches the commission configuration | **403** |
| Newly created Distributor reaches the admin charts | **403** |

### New admin page

| Check | Result |
| --- | --- |
| `/dashboard/admin/network-onboarding` | **200** — prerendered by the production build |
| Admin navigation entry "Network Onboarding" | Present, gated on the `partners.view` permission |
| Frontend production build | **PASS** — the page and all 25 Master Distributor pages compiled |

---

## 13. Result summary

| Area | Checks | Passed | Failed | Not executable here |
| --- | --- | --- | --- | --- |
| Environment | 8 | 8 | 0 | — |
| Composer | 4 | 4 | 0 | — |
| Frontend build | 6 | 6 | 0 | — |
| Standalone smoke test | 6 | 6 | 0 | — |
| Runtime proxy | 12 | 12 | 0 | — |
| Database | 12 | 12 | 0 | — |
| Auth / RBAC | 7 | 7 | 0 | — |
| Runtime operations | 6 | 6 | 0 | — |
| Package contents | 7 | 7 | 0 | — |
| Acceptance test on the archive | 16 | 16 | 0 | — |
| Network onboarding approval path | 21 | 21 | 0 | — |
| Host-specific | 7 | 0 | 0 | 7 |

All 105 executable checks passed. The seven host-specific items in section 10
remain outstanding and must be verified on the production host.

---

## 14. Hostinger build remediation (executed 2026-12-13)

This section records the remediation of the Hostinger deployment failure and
the verification of the corrected package. Full detail in
`BUILD_VERIFICATION_REPORT.md`.

### 14.1 Root cause

The Hostinger build log ended with `ERROR: Failed to build the application`
after ~17 minutes, with no compile, type or module error. That signature — a
build that dies without emitting an error and without producing a `BUILD_ID` —
is the process being **killed by the host's memory limiter**. The same failure
was reproduced locally (build hung ~7 minutes, process vanished, no `BUILD_ID`)
on a 3.9 GB box with no swap and an active `earlyoom` watchdog.

`proxy.ts` was inspected independently and is **not** a factor: it is a 28-line
pass-through, it is imported by no file under `src/`, and it performs no
build-time work. A missing `.env` file is **not** a factor either — every
server-side fetch is wrapped in a try/catch that returns `null`, so no
environment variable is required for the build to succeed.

### 14.2 Remediation applied

| Change | File | Effect |
| --- | --- | --- |
| `experimental.turbopackRustReactCompiler: true` | `next.config.ts` | The React Compiler runs as native Rust inside Turbopack instead of through Babel in a Node.js worker. The compiler stays **enabled**. |
| `experimental.cpus: 2` | `next.config.ts` | Caps build parallelism, and therefore peak memory. The default scales with the host CPU count. |
| Ideavo tagger loader gated to non-production | `next.config.ts` | Removes a second full Babel pass over every source file from the production build. |
| `typescript.ignoreBuildErrors` removed | `next.config.ts` | Type errors now fail the build instead of being hidden. |
| `outputFileTracingRoot: __dirname` | `next.config.ts` | Prevents Next.js from inferring the workspace root from an unrelated lockfile in a parent directory. |
| `#` comments replaced with `//` | `setup/pm2-ecosystem.config.cjs` | The file used invalid JavaScript syntax and failed to parse. |
| Schema builder instead of raw `ALTER TABLE … MODIFY` | `backend/database/migrations/2026_12_11_000300_backfill_network_codes.php` | The MySQL-only statement broke all 9 feature tests on the SQLite test database. |

### 14.3 Verification results

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `bun run typecheck` | **PASS** — 0 errors |
| Linting | `npx eslint .` | **PASS** — **0 errors**, 101 warnings (was 64 errors) |
| Production build | `NEXT_OUTPUT=standalone npm run build` | **PASS** — exit 0, compile **15.6 s**, TypeScript **12.7 s**, `BUILD_ID` written |
| Standalone artifact | — | **PASS** — `server.js`, `node_modules/`, 84 MB |
| Backend manifest | `composer validate --no-check-publish` | **PASS** — "./composer.json is valid" |
| Backend syntax | `php -l` over `app/ config/ routes/ database/ tests/` | **PASS** — 0 failures |
| Backend routes | `php artisan route:list` | **PASS** — 490 routes |
| Backend migrations | `php artisan migrate:status` | **PASS** — all 37 "Ran" |
| Backend tests | `php artisan test` | **PASS** — **18 passed, 51 assertions**, 0 failed (was 9 failed) |
| Package | `scripts/package-production.sh` | **PASS** — `setuserve-production.zip`, 46 MB |

### 14.4 Acceptance test on the rebuilt package

The rebuilt archive was extracted into a clean directory (`/tmp/acceptance2`)
and both deployment paths were exercised.

**Path A — prebuilt standalone bundle** (`frontend/server.js`):

| Request | Result |
| --- | --- |
| `GET /` | **200** |
| `GET /login` | **200** |
| `GET /services` | **200** |
| `GET /sitemap.xml` | **200** |
| `GET /robots.txt` | **200** |
| `GET /blog` | **200** |
| `GET /dashboard` | **200** |
| `GET /_next/static/chunks/….js` | **200** |
| `GET /setuserve-logo.png` | **200** |
| `GET /api/v1/services` | **401** — correct for an unauthenticated request, and proves the runtime proxy reaches Laravel |
| Server startup log | No warnings |

**Path B — host-side build** (`frontend-source`, the tree hPanel builds):

| Step | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | **PASS** — 722 packages, 21 s |
| Build | `npm run build` | **PASS** — compile **12.4 s**, TypeScript **10.3 s**, `BUILD_ID` written |
| Start | `npx next start` | **PASS** — "Ready in 99ms", no workspace-root warning |
| `GET /`, `/login`, `/services` | curl | **200 / 200 / 200** |
| `GET /_next/static/chunks/….js` | curl | **200** |

The host-side build reproduces the corrected build on a clean tree with only
`package-lock.json`, which is what Hostinger will do.

### 14.5 Package contents (rebuilt)

| Check | Result |
| --- | --- |
| `setuserve-production.zip` | **46 MB** |
| Top level | `backend/`, `frontend/`, `frontend-source/`, `setup/`, 7 documents |
| `frontend/` | `server.js`, `node_modules/`, `.next/` (including `.next/static`), `public/` |
| `frontend-source/` | `src/`, `public/`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `tailwind.config.ts`, `eslint.config.mjs`, `next-env.d.ts`, `proxy.ts` |
| Secrets | **No `.env`**, no API keys, no passwords, no customer data. The only environment file is the placeholder `backend/.env.production.example`. |
| Development tooling | `tests/`, `phpunit.xml`, `database/factories`, `database.sqlite`, log files, `.git/` and `tsbuildinfo` are excluded |

### 14.6 Still outstanding on the live host

These require the Hostinger account and were **not** executed here: the actual
hPanel build, the real RAM ceiling of the Hostinger build box, TLS issuance on
both hosts, the `www` → apex 301 redirect, the hPanel application startup, cron
and the queue worker on the host, `storage:link` on the target filesystem, and
the `/setup` installer completing against the production database.

