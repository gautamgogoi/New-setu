# SetuServe — production deployment

This folder contains the deployment helpers for the `setuserve-production.zip`
package.

| File / folder | Purpose |
| --- | --- |
| `nginx-setuserve.conf` | Nginx server block for a VPS (Laravel + Node on one host) |
| `apache-hostinger-shared.htaccess` | Apache rewrite for Hostinger shared hosting (Node app on the apex domain) |
| `apache-hostinger-laravel.htaccess` | Apache rewrite for the Laravel API on `api.setuserve.com` |
| `cron.txt` | Cron entries for the Laravel scheduler and the queue worker |
| `env-production.example` | Reference `.env` for the Laravel API |
| `pm2-ecosystem.config.cjs` | PM2 process definition for the Next.js server |

The full step-by-step guide is in `README_DEPLOYMENT.md` at the root of the
package.
