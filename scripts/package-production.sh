#!/usr/bin/env bash
#
# Builds setuserve-production.zip from the current working tree.
#
#   ./scripts/package-production.sh
#
# The script performs a real production build of the Next.js frontend
# (standalone output), installs production-only Composer dependencies for the
# Laravel API, and assembles a ZIP that contains no secrets, no node_modules
# for the frontend source tree and no development tooling.
#
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
STAGE_DIR="$ROOT_DIR/.release/stage"
RELEASE_DIR="$ROOT_DIR/.release"
ZIP_PATH="$ROOT_DIR/setuserve-production.zip"
DOCS_DIR="$ROOT_DIR/docs/deployment"

echo "==> Cleaning release workspace"
rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR"

echo "==> Installing production Composer dependencies"
(
  cd "$BACKEND_DIR"
  COMPOSER_ALLOW_SUPERUSER=1 composer install \
    --no-dev \
    --optimize-autoloader \
    --no-interaction \
    --no-progress \
    --ignore-platform-req=ext-gd \
    --ignore-platform-req=ext-intl
)

echo "==> Building Next.js standalone bundle"
(
  cd "$ROOT_DIR"
  NEXT_OUTPUT=standalone npm run build
)

echo "==> Assembling payload"
PAYLOAD="$STAGE_DIR/setuserve-production"
mkdir -p "$PAYLOAD/backend" "$PAYLOAD/frontend" "$PAYLOAD/setup"

# ---------------------------------------------------------------- Laravel API
echo "    backend: application files"
for item in app bootstrap config database public resources routes storage vendor artisan composer.json composer.lock .env.production.example; do
  cp -R "$BACKEND_DIR/$item" "$PAYLOAD/backend/"
done

# Keep the storage tree structure but never ship runtime content.
rm -rf "$PAYLOAD/backend/storage/logs"/* \
       "$PAYLOAD/backend/storage/framework/cache/data"/* \
       "$PAYLOAD/backend/storage/framework/sessions"/* \
       "$PAYLOAD/backend/storage/framework/views"/* \
       "$PAYLOAD/backend/storage/app/public"/* \
       "$PAYLOAD/backend/storage/app/private"/* \
       "$PAYLOAD/backend/storage/app/setup"
mkdir -p "$PAYLOAD/backend/storage/logs" \
         "$PAYLOAD/backend/storage/framework/cache/data" \
         "$PAYLOAD/backend/storage/framework/sessions" \
         "$PAYLOAD/backend/storage/framework/views" \
         "$PAYLOAD/backend/storage/app/public" \
         "$PAYLOAD/backend/storage/app/private"
touch "$PAYLOAD/backend/storage/logs/.gitignore" \
      "$PAYLOAD/backend/storage/framework/cache/data/.gitignore" \
      "$PAYLOAD/backend/storage/framework/sessions/.gitignore" \
      "$PAYLOAD/backend/storage/framework/views/.gitignore" \
      "$PAYLOAD/backend/storage/app/public/.gitignore" \
      "$PAYLOAD/backend/storage/app/private/.gitignore"

rm -f "$PAYLOAD/backend/public/storage"
rm -f "$PAYLOAD/backend/database.sqlite"
rm -f "$PAYLOAD/backend/database/database.sqlite"
rm -rf "$PAYLOAD/backend/database/factories"
find "$PAYLOAD/backend" -name "*.log" -delete
find "$PAYLOAD/backend" -name ".DS_Store" -delete
find "$PAYLOAD/backend/tests" -type f -delete 2>/dev/null || true
rm -rf "$PAYLOAD/backend/tests"
rm -f "$PAYLOAD/backend/phpunit.xml"

# ------------------------------------------------------------ Frontend (Next)
echo "    frontend: standalone server bundle"
cp -R "$ROOT_DIR/.next/standalone/." "$PAYLOAD/frontend/"
# A standalone build emits only the server half. The static assets and the
# public folder have to be copied in, otherwise every JS and CSS request
# returns 404 and the site renders unstyled.
rm -rf "$PAYLOAD/frontend/.next/static" "$PAYLOAD/frontend/public"
cp -R "$ROOT_DIR/.next/static" "$PAYLOAD/frontend/.next/static"
cp -R "$ROOT_DIR/public" "$PAYLOAD/frontend/public"
rm -rf "$PAYLOAD/frontend/.git" "$PAYLOAD/frontend/.env"* "$PAYLOAD/frontend/.next/cache"

# ------------------------------------------------- Frontend source (host build)
# Some hosts build the frontend themselves. This tree is the exact input the
# build needs: sources, configuration and the npm lockfile. No node_modules,
# no .env and no build output are included.
echo "    frontend-source: sources for a host-side build"
mkdir -p "$PAYLOAD/frontend-source"
for item in src public package.json package-lock.json next.config.ts tsconfig.json \
            postcss.config.mjs tailwind.config.ts eslint.config.mjs next-env.d.ts proxy.ts; do
  cp -R "$ROOT_DIR/$item" "$PAYLOAD/frontend-source/"
done
rm -rf "$PAYLOAD/frontend-source/.git" "$PAYLOAD/frontend-source/.env"* \
       "$PAYLOAD/frontend-source/.next" "$PAYLOAD/frontend-source/.release"

# ------------------------------------------------------------------- Support
echo "    docs + setup helpers"
cp "$DOCS_DIR/README_DEPLOYMENT.md" "$PAYLOAD/"
cp "$DOCS_DIR/HOSTINGER_DEPLOYMENT.md" "$PAYLOAD/"
cp "$DOCS_DIR/DATABASE_INSTALLATION.md" "$PAYLOAD/"
cp "$DOCS_DIR/SERVER_REQUIREMENTS.md" "$PAYLOAD/"
cp "$DOCS_DIR/BUILD_VERIFICATION_REPORT.md" "$PAYLOAD/"
cp "$DOCS_DIR/DEPLOYMENT_TEST_REPORT.md" "$PAYLOAD/"
cp "$DOCS_DIR/LICENSES_DEPENDENCIES.txt" "$PAYLOAD/"
cp -R "$ROOT_DIR/setup/." "$PAYLOAD/setup/" 2>/dev/null || true

# ------------------------------------------------------------------ Zip it up
echo "==> Creating ZIP"
rm -f "$ZIP_PATH"
(
  cd "$STAGE_DIR"
  zip -rq "$ZIP_PATH" setuserve-production \
    -x "*.DS_Store" \
       "*/node_modules/.cache/*" \
       "*/.env" \
       "*/.env.local" \
       "*/.env.production" \
       "*/.git/*" \
       "*.tsbuildinfo"
)

echo "==> Package ready"
ls -lh "$ZIP_PATH"
echo "    path: $ZIP_PATH"
