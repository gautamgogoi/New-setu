#!/usr/bin/env bash
#
# Regenerates backend/database/setup.sql from a real scratch database.
#
#   ./scripts/generate-setup-sql.sh
#
# The scratch database is created empty, migrated with the real Laravel
# migrations and seeded with the production reference seeders (no demo
# users, no partner activity), then dumped with mysqldump.
#
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
OUT="$BACKEND_DIR/database/setup.sql"
SCRATCH_DB="${SCRATCH_DB:-setuserve_setupgen}"

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-setuserve}"
DB_PASS="${DB_PASS:-setu_local_dev_pw}"

echo "==> Recreating scratch database ${SCRATCH_DB}"
sudo mysql -e "DROP DATABASE IF EXISTS \`${SCRATCH_DB}\`; CREATE DATABASE \`${SCRATCH_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; GRANT ALL PRIVILEGES ON \`${SCRATCH_DB}\`.* TO '${DB_USER}'@'${DB_HOST}'; FLUSH PRIVILEGES;"

echo "==> Running migrations"
(
  cd "$BACKEND_DIR"
  DB_HOST="$DB_HOST" DB_PORT="$DB_PORT" DB_DATABASE="$SCRATCH_DB" \
  DB_USERNAME="$DB_USER" DB_PASSWORD="$DB_PASS" \
  php artisan migrate --force --no-interaction
)

echo "==> Seeding production reference data"
(
  cd "$BACKEND_DIR"
  export DB_HOST="$DB_HOST" DB_PORT="$DB_PORT" DB_DATABASE="$SCRATCH_DB" \
         DB_USERNAME="$DB_USER" DB_PASSWORD="$DB_PASS"
  for seeder in RoleSeeder ServiceCatalogSeeder MarketplaceSeeder PlatformSeeder \
                BlogContentSeeder OnboardingSeeder ApplicationActionPolicySeeder; do
    php artisan db:seed --class="$seeder" --force --no-interaction
  done
)

echo "==> Dumping schema"
TMP_DUMP="$(mktemp)"
sudo mysqldump \
  --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --password="$DB_PASS" \
  --no-tablespaces --skip-add-locks --skip-comments --tz-utc --routines \
  --default-character-set=utf8mb4 "$SCRATCH_DB" > "$TMP_DUMP"

HEADER="$(cat <<'EOF'
-- ---------------------------------------------------------------------------
-- SetuServe production database schema
--
-- Generated from the real Laravel migrations plus the production seeders
-- (RoleSeeder, ServiceCatalogSeeder, MarketplaceSeeder, PlatformSeeder,
-- BlogContentSeeder, OnboardingSeeder, ApplicationActionPolicySeeder).
--
-- Contains: table structures + essential default configuration only.
-- Contains NO user accounts, wallets, applications or transactions.
--
-- Usage (command line):
--   mysql -u <user> -p <database> < database/setup.sql
--
-- Or use the browser installer at /setup which runs the migrations for you.
-- ---------------------------------------------------------------------------

SET NAMES utf8mb4;
EOF
)"

# Keep the mysqldump header/footer verbatim, drop only the sandbox-mode line.
{
  printf '%s\n' "$HEADER"
  grep -v 'enable the sandbox mode' "$TMP_DUMP"
} > "$OUT"

rm -f "$TMP_DUMP"

echo "==> Cleaning scratch database"
sudo mysql -e "DROP DATABASE IF EXISTS \`${SCRATCH_DB}\`;"

echo "==> Written: $OUT"
wc -l "$OUT"
