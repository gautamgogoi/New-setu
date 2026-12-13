# SetuServe — server requirements

## Summary

| Component | Minimum | Recommended |
| --- | --- | --- |
| PHP | 8.2 | 8.2 or 8.3 |
| MySQL / MariaDB | MySQL 8.0, MariaDB 10.4 | MySQL 8.0+ |
| Node.js | **22** | 22 LTS |
| Web server | Apache 2.4 or Nginx 1.24 | Nginx |
| RAM | 2 GB | 4 GB |
| Disk | 10 GB | 20 GB |
| Free RAM during a host-side `next build` | 2 GB | 3 GB |

> The build-RAM row matters on Hostinger shared hosting: when the build cannot
> allocate enough memory the host kills it and the log ends with a bare
> `ERROR: Failed to build the application` with no other output. See
> `BUILD_VERIFICATION_REPORT.md`.

---

## PHP

### Version

PHP **8.2 or newer**. Laravel 12 requires PHP 8.2. The installer checks the
running version and blocks the installation when it is too old.

### Required extensions

| Extension | Purpose | Required |
| --- | --- | --- |
| `pdo` | Database abstraction | Yes |
| `pdo_mysql` | MySQL/MariaDB driver | Yes |
| `mbstring` | Multibyte string handling | Yes |
| `openssl` | Encryption, app key generation | Yes |
| `tokenizer` | PHP token parsing | Yes |
| `xml` | XML parsing | Yes |
| `dom` | DOM document handling | Yes |
| `simplexml` | SimpleXML parsing | Yes |
| `xmlreader` | Streaming XML reading | Yes |
| `xmlwriter` | XML writing | Yes |
| `libxml` | XML support layer | Yes |
| `ctype` | Character type checks | Yes |
| `json` | JSON encoding/decoding | Yes |
| `fileinfo` | MIME type detection | Yes |
| `bcmath` | Arbitrary precision decimal maths | Yes |
| `curl` | HTTP client for payment gateways | Yes |
| `iconv` | Character set conversion | Yes |
| `zlib` | Compression | Yes |
| `zip` | ZIP archives for exports | Yes |
| `gd` | Image processing (PhpSpreadsheet) | Recommended — see note |
| `intl` | Internationalisation | Recommended — see note |

Check what is enabled:

```bash
php -m
php -r 'echo PHP_VERSION, PHP_EOL;'
```

### Note on `ext-gd` and `ext-intl`

`ext-gd` is a hard requirement of `phpspreadsheet`, which is installed for
Excel exports. The installer reports it as a **warning** rather than a blocking
failure so that a production install is never blocked by a feature you may not
use. Excel export will fail without it. Install it if you need exports:

```bash
sudo apt install php8.2-gd php8.2-intl
```

`ext-intl` is not required by any installed package.

### PHP configuration

| Directive | Minimum | Notes |
| --- | --- | --- |
| `memory_limit` | 256M | 512M recommended for exports |
| `upload_max_filesize` | 25M | Must match `post_max_size` |
| `post_max_size` | 25M | |
| `max_execution_time` | 120 | Installer and migrations |
| `max_input_vars` | 5000 | Default is sufficient |
| `date.timezone` | `Asia/Kolkata` | Also set via `APP_TIMEZONE` |

### Required file permissions

| Path | Permission |
| --- | --- |
| `backend/storage` | `775` (writable by the web server user) |
| `backend/storage/app` | `775` |
| `backend/storage/app/public` | `775` |
| `backend/storage/app/private` | `775` |
| `backend/storage/framework/cache` | `775` |
| `backend/storage/framework/sessions` | `775` |
| `backend/storage/framework/views` | `775` |
| `backend/storage/logs` | `775` |
| `backend/bootstrap/cache` | `775` |
| `backend/.env` | `640` (created by the installer) |

---

## MySQL / MariaDB

| Setting | Requirement |
| --- | --- |
| Version | MySQL 8.0+ or MariaDB 10.4+ |
| Character set | `utf8mb4` |
| Collation | `utf8mb4_unicode_ci` |
| Storage engine | InnoDB |
| Strict mode | Enabled |
| Time zone | `+05:30` or convert on the application side (`APP_TIMEZONE=Asia/Kolkata`) |

The database user needs full privileges on its own schema:

```sql
CREATE DATABASE setuserve CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'setuserve'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT ALL PRIVILEGES ON setuserve.* TO 'setuserve'@'localhost';
FLUSH PRIVILEGES;
```

---

## Node.js

| Setting | Requirement |
| --- | --- |
| Version | **22** (22 LTS) |
| Package manager | `npm` on the server — `package-lock.json` is the deployment source of truth |
| Memory | 1 GB for the Next.js server, 2 GB free during a host-side build |

Two ways to deploy the frontend:

- **Prebuilt standalone bundle.** The server does **not** need `npm install`
  or a build step; `frontend/server.js` is the entry point. The archive ships
  `.next/static` and `public/` alongside it — without them every JS and CSS
  request returns 404.
- **Source build on the host.** The server runs `npm ci && npm run build` and
  then `next start`. This needs the build-RAM headroom listed above and
  `NODE_OPTIONS=--max-old-space-size=2048`.

---

## Web server

### Nginx

- PHP-FPM (recommended) or FastCGI.
- `client_max_body_size` at least `25M`.
- The document root for the API must be `backend/public`.
- `setup/nginx-setuserve.conf` contains complete server blocks.

### Apache / LiteSpeed (Hostinger shared hosting)

- `mod_rewrite` must be enabled.
- `AllowOverride All` for the directory containing the `.htaccess` file.
- `setup/apache-hostinger-shared.htaccess` and
  `setup/apache-hostinger-laravel.htaccess` contain the rewrites.

---

## Background processes

| Process | Why | How |
| --- | --- | --- |
| Laravel scheduler | Expires stale UPI payment orders (every minute), reconciles payments (every five minutes) | Cron: `* * * * * cd /path/backend && php artisan schedule:run` |
| Queue worker | Deferred jobs: notifications, exports, reconciliation | `php artisan queue:work --sleep=3 --tries=3` under PM2 or Supervisor |

---

## Network and TLS

| Requirement | Details |
| --- | --- |
| HTTPS | Mandatory. The installer checks for it and the session cookie uses the `secure` flag. |
| Ports | 80 and 443 must be reachable. The application processes themselves only need to listen on `127.0.0.1`. |
| `www.setuserve.com` | Should redirect permanently (301) to `setuserve.com`. |
| Outbound HTTPS | Required for payment gateway callbacks, mail and the WhatsApp/SMS integrations. |

---

## Directory layout after installation

```
setuserve-production/
├── backend/                  ← Laravel document root is backend/public
│   ├── app/  bootstrap/  config/  database/  public/  resources/  routes/
│   ├── storage/              ← writable
│   ├── vendor/               ← production dependencies
│   ├── artisan
│   ├── .env                  ← created by the installer, 0640
│   └── composer.json  composer.lock
├── frontend/                 ← Next.js standalone server
│   ├── server.js
│   ├── .next/  public/  node_modules/
├── setup/
└── *.md
```

`backend/.env`, `backend/vendor/` and `backend/storage/` must never be inside a
web-servable directory. The document root must be `backend/public`.
