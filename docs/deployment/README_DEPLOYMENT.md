# SetuServe — production deployment guide

SetuServe ships as a single archive with two runtime processes:

| Process | Technology | Role |
| --- | --- | --- |
| **Frontend** | Next.js 16 standalone Node server | Public website, dashboard, SEO pages |
| **API** | Laravel 12 on PHP 8.2+ | Authentication, business logic, database |

The API is never exposed to browsers directly in the recommended setup. The
frontend proxies `/api/*` and `/setup/*` to Laravel at runtime, so the browser
always talks to one origin and no CORS configuration is required.

```
Browser  ──►  https://setuserve.com  ──►  Next.js (Node, :3000)
                                                 │
                                                 ├── /api/*  ──► Laravel (PHP)
                                                 └── /setup/* ──► Laravel (PHP)
```

---

## Contents of this package

```
setuserve-production/
├── backend/            Laravel API (app, vendor, config, migrations, seeders, setup.sql)
├── frontend/           Next.js standalone server (server.js + node_modules + .next + public)
├── setup/              Deployment helpers (nginx, .htaccess, cron, PM2, env reference)
├── README_DEPLOYMENT.md
├── HOSTINGER_DEPLOYMENT.md
├── DATABASE_INSTALLATION.md
├── SERVER_REQUIREMENTS.md
├── BUILD_VERIFICATION_REPORT.md
├── DEPLOYMENT_TEST_REPORT.md
└── LICENSES_DEPENDENCIES.txt
```

> **`frontend/` must contain `.next/static` and `public/`.** A standalone Next
> build alone emits only the server half; without those two directories every
> JavaScript and CSS request returns **404** and the site renders unstyled.
> The packaging script copies both in.

---

## Read this before deploying

The frontend can be deployed in two ways, and the choice affects the RAM
requirement of the host:

| Variant | How the frontend is deployed | Build on the server? |
| --- | --- | --- |
| **A — prebuilt** | Upload the archive, point the Node application at `frontend/server.js` | No |
| **B — source** | Upload the frontend source, let the host run `npm ci && npm run build`, then `next start` | Yes — needs ~2 GB free RAM |

Variant B is what Hostinger's hPanel does by default and is what failed on
the previous deployment. The failure was **not** a code error: the build
process was killed by the host's memory limiter, which ends the log with a
bare `ERROR: Failed to build the application`. The root cause, the fix and the
measured before/after build results are in **`BUILD_VERIFICATION_REPORT.md`**.
For the step-by-step Hostinger procedure see **`HOSTINGER_DEPLOYMENT.md`**.

---

## Choose your deployment variant

Both variants use the **same archive**. Only the way the two processes are
addressed differs.

### Variant A — VPS (recommended)

One host runs both processes. Nginx terminates TLS and routes traffic.

```
setuserve.com      → Nginx → Next.js  127.0.0.1:3000
api.setuserve.com  → Nginx → Laravel  127.0.0.1:8000 (PHP-FPM)
```

- Full control over PHP version, extensions, cron and the queue worker.
- `setup/nginx-setuserve.conf` contains ready-to-use server blocks.
- `LARAVEL_API_URL=http://127.0.0.1:8000`

### Variant B — Hostinger shared hosting

Hostinger shared hosting runs Apache/LiteSpeed and PHP, and supports a Node.js
application per domain. Only one application can own a domain, so the split is:

```
setuserve.com      → Node.js app (frontend), Laravel on api.setuserve.com
api.setuserve.com  → PHP/Laravel app
```

- The Node app proxies `/api/*` and `/setup/*` to `https://api.setuserve.com`
  at runtime.
- `LARAVEL_API_URL=https://api.setuserve.com`
- `setup/apache-hostinger-shared.htaccess` and
  `setup/apache-hostinger-laravel.htaccess` contain the rewrites.

> **Shared hosting limitation:** the Laravel application must live in a folder
> that is *not* the document root of `api.setuserve.com`. On Hostinger, put the
> Laravel files in `~/domains/api.setuserve.com/laravel/` and point the
> subdomain document root at `laravel/public/`. `.env`, `vendor/` and
> `storage/` then stay outside the web root. If your plan does not allow
> changing a subdomain document root, use Variant A.

---

## Step-by-step installation

### 1. Upload and extract

Upload `setuserve-production.zip` through hPanel File Manager (or `scp`/`rsync`
on a VPS) and extract it. You should end up with a `setuserve-production`
folder containing `backend/`, `frontend/`, `setup/` and the documentation.

### 2. Prepare the Laravel application

```bash
cd setuserve-production/backend
composer install --no-dev --optimize-autoloader
cp .env.production.example .env
php artisan key:generate
```

> The bundled `backend/vendor/` already contains the production dependencies.
> Running `composer install` is optional; it is only needed if you change
> `composer.json`.

Make the storage directories writable:

```bash
chmod -R 775 storage bootstrap/cache
chown -R <ftp-user>:<ftp-user> storage bootstrap/cache
```

### 3. Create the database

Create a MySQL/MariaDB database and a user with full privileges on it. Note
the database name, username and password — you will enter them in the
installer.

### 4. Start the processes

**VPS (Variant A)**

```bash
cd setuserve-production/frontend
NODE_ENV=production PORT=3000 HOSTNAME=127.0.0.1 \
LARAVEL_API_URL=http://127.0.0.1:8000 node server.js
```

Keep it running with PM2 or systemd. `setup/pm2-ecosystem.config.cjs` contains a
ready PM2 definition for both the frontend and the queue worker.

**Hostinger shared (Variant B)**

In hPanel: **Advanced → Node.js** → create an application:

| Field | Value |
| --- | --- |
| Node.js version | **22.x** |
| Application mode | Production |
| Application root | `setuserve-production/frontend` |
| Application startup file | `server.js` |
| Application URL | `setuserve.com` |

Add the environment variables `LARAVEL_API_URL=https://api.setuserve.com`,
`NODE_ENV=production`, `NEXT_PUBLIC_API_BASE_URL=/api/v1` and
`NEXT_PUBLIC_SITE_URL=https://setuserve.com`, then restart the application
from hPanel.

For the Laravel side, create a second PHP application (or a subdomain) for
`api.setuserve.com` with the document root at `setuserve-production/backend/public`
and PHP 8.2+.

The full Hostinger procedure — including the cleanup of the artefacts the
failed deployment left on the server, the environment-variable list and the
acceptance checklist — is in `HOSTINGER_DEPLOYMENT.md`.

### 5. Point the domain and enable SSL

- `setuserve.com` → the frontend application.
- `api.setuserve.com` → the Laravel application (Variant B) or the Nginx server
  block (Variant A).
- Redirect `www.setuserve.com` to `setuserve.com`.
- Enable the free SSL certificate in hPanel, or use Let's Encrypt on the VPS.
  **HTTPS is mandatory** — the installer refuses to complete without it and the
  session cookie is issued with the `secure` flag.

### 6. Run the installer

Open:

```
https://setuserve.com/setup
```

The installer has six steps:

1. **Requirements** — PHP version, extensions, PDO/MySQL, writable paths, PHP
   limits, Composer dependencies, HTTPS and domain. Blocking failures stop the
   installation; warnings are informational.
2. **Database** — enter the MySQL credentials and press **Test database
   connection**. The password is written to `.env` and never shown again.
3. **Install** — runs the real migrations and the production seeders. If a
   database already contains an installation, you must confirm explicitly
   before anything is touched.
4. **Super administrator** — create the first real account. There are no
   default credentials and no demo users.
5. **Configuration** — application name, URL, timezone, session/cache/queue
   drivers, storage disk and optional mail settings.
6. **Complete** — verifies the environment file, the database connection, the
   applied migrations, the super administrator and the writable paths, clears
   the caches and writes the installation lock.

When the installer finishes, `/setup` returns **403** and the setup assistant
is permanently disabled for that installation.

### 7. Post-install tasks

```bash
cd setuserve-production/backend
php artisan storage:link      # publishes storage/app/public
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

`storage:link` may fail on hosts that forbid symlinks. In that case create the
link manually or point the `public` disk at a directory that is already inside
the document root.

### 8. Cron and queue worker

The scheduler expires stale UPI payment orders every minute and reconciles
payments every five minutes. Add the cron entry from `setup/cron.txt`:

```
* * * * * cd /absolute/path/to/setuserve-production/backend && php artisan schedule:run >> /dev/null 2>&1
```

Run the queue worker as a supervised background process:

```bash
php artisan queue:work --sleep=3 --tries=3
```

`setup/pm2-ecosystem.config.cjs` already declares it.

---

## Acceptance flow

1. Upload the ZIP and extract it.
2. Set the document roots (VPS: Nginx; Hostinger: the Node app and the PHP subdomain).
3. Enable SSL for both hosts.
4. Open `https://setuserve.com/setup`.
5. Enter the MySQL credentials and confirm the connection test.
6. Run the database installation.
7. Create the super administrator.
8. Complete the configuration.
9. Sign in at `https://setuserve.com/login` with the super administrator
   account and confirm the admin dashboard loads.

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `/setup` shows "Already installed" | The install lock exists | Expected after installation. Delete `backend/storage/app/setup/installed.lock` only if you are intentionally re-installing. |
| Installer reports a failing requirement | Missing PHP extension or unwritable path | See `SERVER_REQUIREMENTS.md`. |
| "The API service is currently unavailable" (502) | The frontend cannot reach Laravel | Check `LARAVEL_API_URL` and that the Laravel process is running. |
| API returns 401 in the browser | The token was not sent | Confirm the frontend bundle was built with `NEXT_PUBLIC_API_BASE_URL=/api/v1` (the default). |
| Uploads fail | PHP `upload_max_filesize` too small | Raise it to `25M` and restart PHP-FPM. |
| Redirects loop | `TRUSTED_PROXIES` does not match the proxy | Set `TRUSTED_PROXIES=*` behind a proxy. |
| Scheduled jobs never run | Cron not configured | Add the entry from `setup/cron.txt`. |

---

## Security notes

- `APP_DEBUG=false` and `APP_ENV=production` in every shipped configuration.
- The install lock is stored in `backend/storage/app/setup/installed.lock`.
- The `.env` file is written with `0640` permissions and is never displayed
  after saving.
- `.env`, SQL dumps and logs are blocked from direct web access by the shipped
  Apache rules; on Nginx keep the document root at `backend/public`.
- The archive contains **no API keys, passwords or customer data**.
