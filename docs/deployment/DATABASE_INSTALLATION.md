# SetuServe — database installation

SetuServe uses **MySQL 8.0+ or MariaDB 10.4+** with the `utf8mb4` character set
and the `utf8mb4_unicode_ci` collation.

There are two supported ways to install the database. Both produce the same
schema.

---

## Option 1 — the browser installer (recommended)

Open `https://setuserve.com/setup`, complete **Step 2 (Database)** and
**Step 3 (Install)**.

The installer:

1. Tests the connection with a raw PDO connection and reports the server
   version.
2. Writes the credentials to `backend/.env` with `0640` permissions. The
   password is never displayed or logged again.
3. Detects whether the target database already contains a SetuServe
   installation. If it does, it asks for an explicit confirmation and an exact
   database-name confirmation before touching anything.
4. Runs `php artisan migrate --force`, which applies the **37 real migration
   files** shipped in `backend/database/migrations/`.
5. Runs the production seeders.
6. Verifies that every migration is marked as applied.

### Seeders executed by the installer

| Seeder | Purpose |
| --- | --- |
| `RoleSeeder` | 9 roles and 141 permissions |
| `ServiceCatalogSeeder` | Service catalogue (31 services) with categories and pricing |
| `MarketplaceSeeder` | Marketplace sections, items and tags |
| `PlatformSeeder` | Platform-wide settings and website settings |
| `BlogContentSeeder` | Blog categories, posts and banners |
| `OnboardingSeeder` | Onboarding forms, fields, sections, statuses and transitions |
| `ApplicationActionPolicySeeder` | Application action policies and document rules |

`DemoUserSeeder` and `PartnerActivitySeeder` are **deliberately excluded**.
They are development fixtures; they must never run on a production database.

After the installer creates the super administrator, the database contains
exactly one user — the account you created.

---

## Option 2 — the SQL dump

`backend/database/setup.sql` is a complete, verified dump of the same schema
and the same default configuration. Use it when you want to provision the
database outside the application, for example through the hosting panel's
phpMyAdmin importer.

```bash
mysql -u <user> -p <database> < backend/database/setup.sql
```

Or in phpMyAdmin: open the database → **Import** → choose
`backend/database/setup.sql` → **Go**.

### What the dump contains

| Item | Value |
| --- | --- |
| Tables | 143 |
| Migration records | 37 (all migrations marked as applied) |
| Permissions | 141 |
| Roles | 9 |
| Services | 31 |
| Users | 0 |
| Wallets, applications, transactions | 0 |

The dump contains **no user accounts and no financial data**.

### After importing the dump

1. Point `backend/.env` at the imported database.
2. Create the super administrator. There is no seeder that creates an
   administrator, so use the installer's **Step 4** — open `https://setuserve.com/setup`
   and continue from the administration step. If the installer reports that the
   installation already exists, create the account directly instead:

   ```bash
   cd backend
   php artisan tinker --execute='
   $u = new App\Models\User();
   $u->name = "Super Admin";
   $u->email = "admin@setuserve.com";
   $u->mobile = "9876543210";
   $u->password = Illuminate\Support\Facades\Hash::make("choose-a-strong-password");
   $u->status = "active";
   $u->role_id = 1;
   $u->uid = "SS-USR-000001";
   $u->save();
   $u->syncPermissions(App\Support\PermissionRegistry::flat());
   echo "created";
   '
   ```

   Replace the placeholder email, mobile and password with your own values.

---

## Verifying the installation

```bash
cd backend
php artisan migrate:status     # every migration must show "Ran"
php artisan db:show            # connection summary and table count
```

Expected: 37 migrations marked as ran, 143 tables.

---

## Database settings that matter

| Setting | Value | Why |
| --- | --- | --- |
| Character set | `utf8mb4` | Full Unicode, including Indic scripts and emoji |
| Collation | `utf8mb4_unicode_ci` | Case- and accent-insensitive matching |
| Strict mode | On (`STRICT_TRANS_TABLES`) | Silent truncation is rejected |
| Storage engine | InnoDB | Transactions and foreign keys |

These are set by the application's `config/database.php` connection definition
and are enforced on every connection the application opens.

---

## Common problems

| Problem | Cause | Fix |
| --- | --- | --- |
| `SQLSTATE[HY000] [2002] Connection refused` | Wrong host or port | Use `localhost` instead of `127.0.0.1` when the database is on the same host and MySQL only listens on the socket. |
| `Access denied for user` | Wrong credentials or missing grant | Re-check the user in hPanel and grant privileges on the exact database name. |
| `Base table or view not found` | Migrations were not applied | Run `php artisan migrate --force` or re-run the installer. |
| `Specified key was too long` | MySQL 5.6 or older | Upgrade to MySQL 8.0 / MariaDB 10.4+. |
| Tables exist but the app errors | Import used a different database name | Confirm `DB_DATABASE` in `.env` matches the imported schema. |
