# SetuServe — Hostinger deployment guide

This guide covers deploying SetuServe to **Hostinger shared hosting**, which
runs the Next.js frontend as a Node.js application on `setuserve.com` and the
Laravel API as a PHP application on `api.setuserve.com`.

For the VPS variant, see `README_DEPLOYMENT.md`.

> **Read this first.** The previous Hostinger build failed because the build
> process was killed by the memory limiter, not because of a code error. The
> root cause and the fix are documented in `BUILD_VERIFICATION_REPORT.md`. The
> build now completes in roughly 16 seconds of compile time.

---

## 1. What you need

| Item | Value |
| --- | --- |
| Hostinger plan | Business or Premium — a plan with **Node.js application support** and **at least 2 GB RAM** |
| Node.js version | **22.x** (22 LTS) |
| PHP version | **8.2** or newer, with `pdo_mysql`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`, `bcmath`, `curl`, `iconv`, `zlib`, `zip` |
| Databases | One MySQL database for the Laravel API |
| Domains | `setuserve.com` (frontend) and `api.setuserve.com` (API) |

Full detail: `SERVER_REQUIREMENTS.md`.

---

## 2. Clean the server before uploading

The failed deployment left artefacts on the Hostinger side. Delete them through
**hPanel → File Manager** before uploading the corrected tree:

| Delete | Why |
| --- | --- |
| `6b1ca77ab1238.next.config.ts` | A stray config file created on the Hostinger side during the failed upload. It is not part of the repository and confuses the build. |
| Any uploaded `.next/` directory | A stale build output. A fresh build is produced on the server; shipping an old one only wastes disk and can be served instead of the new build. |
| Any uploaded `.release/` directory | Local packaging staging area. It must never be uploaded. |
| Any uploaded `setuserve-production.zip` | The archive itself. Unpack it, don't leave it in the application root. |
| Any uploaded `.env` file at the application root | **Important.** The repository's root `.env` contains a live database password. It must not be uploaded. Configure the environment variables in hPanel instead. |

---

## 3. Upload the application

### Option A — upload the source and let hPanel build (recommended for Hostinger)

1. Create the Node.js application in **hPanel → Advanced → Node.js** with:
   - Node.js version: **22.x**
   - Application mode: **Production**
   - Application root: the folder that contains `package.json` (see below)
   - Application startup file: `node_modules/next/dist/bin/next` — hPanel runs this with `start`, i.e. `next start`
   - Application URL: `setuserve.com`

2. Upload the **frontend source** to that application root:

   ```
   package.json
   package-lock.json
   next.config.ts
   tsconfig.json
   postcss.config.mjs
   tailwind.config.ts
   eslint.config.mjs
   next-env.d.ts
   proxy.ts
   src/
   public/
   ```

   The `backend/` directory is **not** part of the Node.js application — it
   belongs to the PHP application (step 4).

3. Add the environment variables in **hPanel → Advanced → Node.js → Environment
   variables**:

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `NEXT_PUBLIC_API_BASE_URL` | `/api/v1` |
   | `LARAVEL_API_URL` | `https://api.setuserve.com` |
   | `LARAVEL_API_PORT` | `443` |
   | `NEXT_PUBLIC_SITE_URL` | `https://setuserve.com` |
   | `NODE_OPTIONS` | `--max-old-space-size=2048` |

4. Set the **build command** in hPanel (usually `npm run build`) and the
   **startup command** to `next start`. If hPanel exposes only a startup file,
   use `node_modules/next/dist/bin/next` as the startup file.

5. Click **Restart**. hPanel installs the dependencies (`npm ci` against
   `package-lock.json`) and runs the build.

> **Use `npm`, not `bun`, on Hostinger.** `package-lock.json` is the
> deployment source of truth. The repository also contains `bun.lock` for
> local development, but the Hostinger build must use the npm lockfile so the
> installed tree is reproducible.

### Option B — upload the prebuilt package

`setuserve-production.zip` contains a prebuilt standalone server under
`frontend/`. Extract it and point the Node.js application at
`setuserve-production/frontend` with the startup file `server.js`. This skips
the build on Hostinger entirely, which is the safest option if the plan has a
tight RAM ceiling.

**If you use Option B, remember to copy `.next/static` and `public/` into the
standalone folder.** The archive already does this — a standalone build alone
serves HTML but returns **404 for every JS and CSS chunk**.

---

## 4. Deploy the Laravel API to `api.setuserve.com`

1. Create the subdomain `api.setuserve.com` and its PHP application in hPanel.
2. Upload the `backend/` directory of the archive (or the `backend/` folder of
   the repository) to the subdomain folder, e.g.
   `~/domains/api.setuserve.com/laravel/`.
3. Point the subdomain document root at `laravel/public/`. `backend/.env`,
   `backend/vendor/` and `backend/storage/` must stay **outside** the web root.
4. Set the PHP version to **8.2** or newer and enable the required extensions
   in **hPanel → Advanced → PHP Configuration**.
5. Copy `backend/.env.production.example` to `backend/.env` and fill in the
   database credentials, or let the installer write it for you (step 6).
6. Make the storage directories writable:

   ```bash
   chmod -R 775 storage bootstrap/cache
   ```

7. Upload `setup/apache-hostinger-laravel.htaccess` as `backend/public/.htaccess`.

---

## 5. Create the database

In **hPanel → Databases → MySQL Databases**:

1. Create a database (e.g. `u123456_setuserve`).
2. Create a user with full privileges on it.
3. Note the database name, username and password — you need all three for the
   installer and for `backend/.env`.

Details: `DATABASE_INSTALLATION.md`.

---

## 6. Enable SSL and point the domains

| Domain | Target |
| --- | --- |
| `setuserve.com` | The Node.js application (hPanel → Domains → set the document root / Node.js application) |
| `api.setuserve.com` | The PHP application rooted at `backend/public` |
| `www.setuserve.com` | **301 redirect** to `setuserve.com` |

Enable the free SSL certificate in hPanel for both hosts. **HTTPS is
mandatory** — the installer blocks the installation without it, and the session
cookie is issued with the `secure` flag.

---

## 7. Run the installer

Open **https://setuserve.com/setup** and follow the six steps:

1. **Requirements** — PHP version, extensions, PDO/MySQL, writable paths,
   Composer dependencies, HTTPS and domain.
2. **Database** — enter the MySQL credentials and press **Test database
   connection**.
3. **Install** — runs the real migrations and the production seeders. There
   are **no demo users and no fake financial records**.
4. **Super administrator** — create the first real account.
5. **Configuration** — application name, URL, timezone, session/cache/queue
   drivers, storage disk and optional mail settings.
6. **Complete** — verifies everything, clears the caches and writes the
   installation lock.

After the installer finishes, `/setup` returns **403**.

Then, from the Laravel folder:

```bash
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

---

## 8. Cron and queue worker

Add the cron entry from `setup/cron.txt` in **hPanel → Advanced → Cron Jobs**:

```
* * * * * cd /home/user/domains/api.setuserve.com/laravel && php artisan schedule:run >> /dev/null 2>&1
```

The scheduler expires stale UPI payment orders every minute and reconciles
payments every five minutes.

Run the queue worker as a background process (`php artisan queue:work
--sleep=3 --tries=3`). On shared hosting, use the hPanel background-process
feature or a cron-driven `queue:work --stop-when-empty`.

---

## 9. Acceptance checklist

| # | Check | Expected |
| --- | --- | --- |
| 1 | hPanel build log | Ends with a successful build, **not** `ERROR: Failed to build the application` |
| 2 | `https://setuserve.com/` | Loads, styled (CSS and JS return 200) |
| 3 | `https://setuserve.com/login` | Loads |
| 4 | `https://setuserve.com/services` | Loads |
| 5 | `https://setuserve.com/sitemap.xml` | Valid `urlset` XML |
| 6 | `https://setuserve.com/robots.txt` | Loads |
| 7 | `https://setuserve.com/setup` | Installer renders (or 403 if already installed) |
| 8 | `https://api.setuserve.com/api/v1/services` | 401 with an authentication error (proves the API is reachable) |
| 9 | Sign in at `/login` with the super administrator | The admin dashboard loads |
| 10 | `https://www.setuserve.com` | Redirects permanently to `setuserve.com` |

---

## 10. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `ERROR: Failed to build the application` after ~17 minutes, no other output | The build was **killed by the memory limiter** | See `BUILD_VERIFICATION_REPORT.md` §1. Confirm Node 22 is selected, `NODE_OPTIONS=--max-old-space-size=2048` is set, and no dev server is running. If the plan cannot spare 2 GB, use Option B and upload the prebuilt package. |
| Build log says `no .env file` | Informational only | The build does not require any env var. Set the variables in hPanel → Node.js → Environment variables. |
| The site loads but is unstyled, and every `/_next/static/...` request is 404 | The standalone bundle is missing `.next/static` and `public/` | Copy both into the standalone folder (Option B). With Option A this cannot happen. |
| `GET /api/v1/...` returns 502 from the browser | The frontend cannot reach Laravel | Check `LARAVEL_API_URL=https://api.setuserve.com` and that the PHP application is running. |
| API returns 401 for a signed-in user | The token was not sent | Confirm `NEXT_PUBLIC_API_BASE_URL=/api/v1`. |
| Uploads fail | PHP `upload_max_filesize` too small | Raise it to `25M` in hPanel → PHP Configuration and match `post_max_size`. |
| Redirects loop | `TRUSTED_PROXIES` does not match the proxy | Set `TRUSTED_PROXIES=*` behind a proxy. |
| Scheduled jobs never run | Cron not configured | Add the entry from `setup/cron.txt`. |
| The build is killed but memory looks sufficient | The build competes with another process | Stop the dev server and any other Node process before restarting the hPanel build. |

---

## 11. Security notes

- The archive contains **no API keys, passwords or customer data**.
- Do **not** upload the repository's root `.env` — it contains a live database
  password. Configure the variables in hPanel.
- `APP_DEBUG=false` and `APP_ENV=production` in every shipped configuration.
- The `.env` file is written with `0640` permissions and is never displayed
  after saving.
- `backend/.env`, `backend/vendor/` and `backend/storage/` must never be inside
  a web-servable directory.
