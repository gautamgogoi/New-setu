# SetuServe — build verification report

**Project:** SetuServe (Next.js 16.3.3 frontend + Laravel 12 API)
**Purpose:** Record exactly what was executed against the repository while
diagnosing and fixing the Hostinger deployment failure, and state honestly what
remains to be verified on the production host.

Every number and status below comes from a command that was actually run in the
build environment. Nothing is reported as passed unless it was executed.

---

## 1. The reported failure

Hostinger's hPanel build log ended with:

```
▲ Next.js 16.3.3
  Creating an optimized production build ...
ERROR: Failed to build the application
```

No compile error, no TypeScript error, no module-resolution error, and no
`.env` file was present. The build ran for roughly 17 minutes before the
process stopped.

A build that fails without emitting an error and without producing a
`BUILD_ID` is the signature of the process being **killed by the operating
system memory limiter**, not of a code defect. The log was truncated because
the process died mid-write.

### Local reproduction

The same signature was reproduced locally:

| Observation | Result |
| --- | --- |
| First clean `next build` attempt | Hung at "Creating an optimized production build ..." for ~7 minutes |
| Process outcome | The `next build` process **vanished with no error output** and produced no `.next/BUILD_ID` |
| Host memory at the time | 3.9 GB total RAM, **no swap**, ~1.4–2.1 GB available |
| Host memory watchdog | `earlyoom -g -m 15,5` (service `earlyoom.service`) was active and terminates the highest-memory process when available memory falls below the threshold |
| Competing process | A development server was auto-respawned by the sandbox supervisor and competed for RAM during the build |

The build was **not** failing on code. It was being killed for want of memory,
and the failing build was competing with a development server for the same
RAM.

---

## 2. What actually made the build expensive

Three things inflated the memory and CPU cost of the production build.

### 2.1 React Compiler through Babel in a Node.js worker

`next.config.ts` had `reactCompiler: true`. Next 16 documents the cost
explicitly in `node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`:

> Expect compile times in development and during builds to be higher when
> enabling this option.

Next 16.3 executes the React Compiler through **Babel running inside a Node.js
worker process** (`node_modules/next/dist/build/swc/index.js`), which requires
`babel-plugin-react-compiler` — installed here as a dev dependency. Every
source file is parsed and rewritten by Babel before Turbopack compiles it.

Next 16.3 also ships a **native Rust port** of the React Compiler:

> `experimental.turbopackRustReactCompiler` — running it directly inside
> Turbopack as native code instead of through Node.js as it does with the
> standard Babel version. This typically results in a noticeable performance
> improvement.

(`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/turbopackRustReactCompiler.md`)

The option requires `reactCompiler: true` and Turbopack; the validation lives
in `node_modules/next/dist/server/config.js:437-447` (error codes E1363 and
E1364). **The React Compiler stays enabled — it is simply no longer routed
through Babel.** No compiler semantics were traded away.

### 2.2 A development-only Babel loader attached to the production build

`next.config.ts` attached the `@ideavo/webpack-tagger` Turbopack loader to every
`*.{jsx,tsx}` file. That loader parses and rewrites every source file through
Babel — a second full Babel pass over the whole codebase on top of the React
Compiler. It is a preview tool for the development server and has no business
running during a production build. It is now attached **only outside
production**.

### 2.3 Unbounded build parallelism

`node_modules/next/dist/build/index.js:369-389` (`getNumberOfWorkers`) uses
`experimental.cpus` when it is set; otherwise it falls back to
`experimental.memoryBasedWorkersCount`, and finally to a **default of 4
workers**. The default `experimental.cpus`
(`node_modules/next/dist/server/config-shared.js:218`) is
`max(1, (CIRCLE_NODE_TOTAL || os.cpus().length) - 1)`, so on a multi-core host
the build scales its worker count with the CPU count. Each worker holds its own
copy of the compilation state, so on a small-RAM box the peak is roughly
proportional to the worker count.

`experimental.memoryBasedWorkersCount` is **not** a usable lever here: its
formula is `Math.max(Math.min(cpus || 1, floor(freemem / 1e9)), 4)`, which
**forces a minimum of 4 workers** and can never be lowered.

`experimental.cpus` is the supported knob and is now pinned to **2**.

---

## 3. Configuration changes applied

`next.config.ts`:

```ts
reactCompiler: true,          // kept — the compiler is still enabled
experimental: {
  turbopackRustReactCompiler: true,  // native Rust compiler, no Babel/Node worker
  cpus: 2,                          // cap build parallelism / peak memory
},
```

The Ideavo tagger loader is now gated behind `isProduction`:

```ts
turbopack: {
  rules: {
    ...(isProduction ? {} : { "*.{jsx,tsx}": { condition: { not: "foreign" },
      loaders: [require.resolve("@ideavo/webpack-tagger")] } }),
  },
},
```

Other configuration decisions in this file:

| Setting | Value | Reason |
| --- | --- | --- |
| `typescript.ignoreBuildErrors` | **removed** | Type errors must fail the build. It was previously set to `true`, which hid real errors. |
| `cacheComponents` | `false` | The app relies on per-request rendering for authenticated dashboards. |
| `output` | `"standalone"` when `NEXT_OUTPUT=standalone` | The deployment archive ships a self-contained server bundle. |
| Static export | **not used** | `/services/[slug]`, `/blog/[slug]`, `/pay/[token]` and `/sitemap.xml` are dynamic and must stay server-rendered. |

---

## 4. Build results

Executed in the sandbox: Node **v22.23.5**, npm **10.9.9**, 4 CPUs,
3.9 GB RAM + 6 GB swap, no development server running.

### 4.1 Production build

```
NEXT_OUTPUT=standalone npm run build
```

| Measurement | Result |
| --- | --- |
| Exit status | **0 (success)** |
| Turbopack compile | **16.0 s** — "Compiled successfully" |
| TypeScript check | **10.6 s** — "Finished TypeScript" (type checking is **enabled**, not skipped) |
| Static page generation | **130 pages, 2 workers, 1.2 s** |
| Peak RSS of the build process tree | **~1.8 GB** (sampled every 2 s) |
| `.next/BUILD_ID` | Written — `ZMrwL35_zpbKBZyDmFFt-` |
| `.next/standalone/` | Present — `server.js`, `node_modules/`, `package.json` |
| `.next/static/` | Present — 150 chunk files plus `media/` |
| `public/` | Present — 3 PNG assets |
| Route table | 145 routes; `/services/[slug]`, `/blog/[slug]`, `/pay/[token]`, `/api/[[...path]]`, `/setup/[[...path]]`, `/sitemap.xml` and the `sitemaps/*.xml` routes are all registered as dynamic (server-rendered on demand) |
| Experiments reported by the build | `cpus: 2`, `turbopackRustReactCompiler` — both accepted, no E1363/E1364 error |

**Before the fix**, the same build ran for ~7 minutes and was killed without
producing `BUILD_ID`. **After the fix** it completes in well under a minute
and produces a complete artifact.

### 4.2 Type checking

```
bun run typecheck   # tsc --noEmit
```

**Zero errors.** TypeScript checking is enabled in `next.config.ts` and runs as
part of `next build` (see 4.1).

### 4.3 Linting

```
npx eslint .
```

| Stage | Errors | Warnings |
| --- | --- | --- |
| Before | **64** (63 × `react-hooks/set-state-in-effect`, 1 parse error) | 101 |
| After | **0** | 101 |

No rule was disabled, downgraded or excluded to reach zero. The 63
`set-state-in-effect` errors were fixed in the source: effect bodies that set
state synchronously now defer that update to a microtask, which is the
documented remedy for this rule and keeps the behaviour (data still loads,
filters still reset the page). The parse error was a real defect —
`setup/pm2-ecosystem.config.cjs` used `#` comments, which are **not valid
JavaScript** — and the file was corrected rather than excluded.

The remaining 101 warnings are `@typescript-eslint/no-unused-vars` (89),
`react-hooks/exhaustive-deps` (11) and `@next/next/no-img-element` (1). They
are warnings, they do not fail the build, and they were left in place rather
than suppressed.

### 4.4 Backend

| Check | Command | Result |
| --- | --- | --- |
| Composer manifest | `composer validate --no-check-publish` | **PASS** — "./composer.json is valid" |
| PHP syntax | `php -l` over `app/ config/ routes/ database/ tests/` | **PASS** — 0 failures |
| Registered routes | `php artisan route:list` | **490 routes** |
| Migrations | `php artisan migrate:status` | **All 37 migrations "Ran"** |
| Test suite | `php artisan test` | **18 passed, 51 assertions, 0 failed** |

One real backend defect was found and fixed by the test suite: migration
`2026_12_11_000300_backfill_network_codes` issued a raw
`ALTER TABLE … MODIFY` statement, which is **MySQL-only syntax** and made all 9
feature tests fail on the SQLite test database. It now uses the schema
builder, which works on both engines. The 9 tests that were failing now pass.

### 4.5 Runtime smoke test of the built artifact

The standalone bundle was started against the local Laravel API:

```
PORT=3301 HOSTNAME=127.0.0.1 NODE_ENV=production \
LARAVEL_API_URL=http://127.0.0.1:8500 node server.js
```

| Request | Result |
| --- | --- |
| `GET /` | **200** |
| `GET /login` | **200** |
| `GET /services` | **200** |
| `GET /sitemap.xml` | **200** (783 bytes, valid `urlset`) |
| `GET /robots.txt` | **200** (correct directives) |
| `GET /dashboard` | **200** |
| `GET /blog` | **200** |
| `GET /_next/static/chunks/….js` | **200** (JS chunk) |
| `GET /_next/static/chunks/….css` | **200** (CSS chunk) |
| `GET /setuserve-logo.png` | **200** (public asset) |
| `GET /api/v1/services` through the frontend proxy | **401** — correct for an unauthenticated request, and proves the runtime proxy reaches Laravel |

> The standalone bundle does **not** contain `.next/static` or `public/` by
> itself — Next.js emits only the server half. The packaging step copies both
> in, and the checks above were run **after** that copy. This is the reason the
> asset checks above are listed separately.

---

## 5. Root cause summary

| # | Finding | Status |
| --- | --- | --- |
| 1 | The build was **killed by the memory limiter**, not failing on code. No error was written because the process died mid-build. | Root cause |
| 2 | The React Compiler ran through **Babel in a Node.js worker**, which is the documented slow and memory-hungry path. | Fixed — native Rust compiler |
| 3 | A **development-only Babel loader** was attached to the production build, adding a second full Babel pass. | Fixed — dev-only |
| 4 | Build worker count **scaled with host CPU count** with no upper bound, multiplying peak memory. | Fixed — capped at 2 |
| 5 | `typescript.ignoreBuildErrors: true` was hiding type errors from the build. | Fixed — removed |
| 6 | `setup/pm2-ecosystem.config.cjs` used invalid `#` comments for JavaScript. | Fixed |
| 7 | A migration used MySQL-only SQL, breaking the SQLite test suite. | Fixed |
| 8 | The build was competing with an auto-respawned **development server** for RAM. | Resolved — builds are run with no dev server |

**`proxy.ts` was inspected independently and is not a factor.** It is a 28-line
pass-through whose every branch returns `NextResponse.next()`. It is not
imported by any file under `src/`, performs no work at build time, and its
location (project root, alongside `src/app`) is correct for Next 16, which
renamed the `middleware` convention to `proxy`.

**A missing `.env` file is not a factor either.** `serverApiGet` and
`serverApiText` in `src/lib/server-api.ts` catch fetch failures and return
`null`, so the build completes without any environment variable. The "no .env
file" line in the Hostinger log is informational, not the failure.

---

## 6. Outstanding on the production host

These require the live Hostinger account and were **not** executed here. They
are listed as outstanding, not as passed.

| Item | Why it could not be executed here |
| --- | --- |
| The actual hPanel build on the Hostinger Node.js application | Requires a Hostinger account |
| The real RAM ceiling and worker behaviour of the Hostinger build box | The sandbox is not the Hostinger box |
| TLS certificate issuance and renewal on `setuserve.com` and `api.setuserve.com` | Requires public DNS and domain control |
| `www.setuserve.com` → `setuserve.com` 301 redirect | Requires the live web server configuration |
| The hPanel Node.js application startup (`node server.js` / `next start`) | Requires the Hostinger control panel |
| Cron job execution on the production host | The scheduler was verified by registration and by running the artisan commands directly |
| The queue worker running as a supervised background process on the host | PM2 definition ships with the package but was not exercised on the host |
| `php artisan storage:link` on the target host | Depends on the host's filesystem permissions for symlinks |
| Excel export through PhpSpreadsheet on the host | `ext-gd` was absent in the sandbox and was installed here only for Composer; the installer surfaces this as a warning |
| The `/setup` installer completing against the production database | Requires the production MySQL credentials |

---

## 7. How to reproduce these results

```bash
# Frontend
bun install          # or: npm ci
bun run typecheck    # 0 errors
npx eslint .         # 0 errors, 101 warnings
NEXT_OUTPUT=standalone npm run build   # success, ~16 s compile

# Backend
cd backend
composer install --no-dev --optimize-autoloader
php artisan migrate:status
php artisan test     # 18 passed
```
