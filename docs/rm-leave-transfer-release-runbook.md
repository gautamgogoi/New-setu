# RM Leave Transfer — Release and Operations Runbook

## User-facing behaviour

1. Admin selects an RM and marks the RM **On leave**.
2. The system locks the RM and the affected active application rows in one database transaction.
3. Only applications whose status is not `COMPLETED`, `CANCELLED`, or `REJECTED` are transferred.
4. Admin may choose an eligible backup RM. If no backup is selected, active available RMs are balanced by workload. If no RM is available, cases enter the Admin unassigned queue.
5. Each move writes an application assignment and a transfer-audit row under a leave batch ID.
6. When Admin marks the original RM **Available**, only still-active applications from that RM's latest leave batch are considered for restoration.
7. A case is restored only if it is still assigned to the same temporary owner recorded by the leave transfer and has no later audited transfer. Closed cases and cases reassigned after the leave move are skipped.
8. The original application ID is retained. Documents, responses, remarks, status history, communications, disbursements, payment/commission relations and other application-linked records therefore remain attached.

The expected return date is informational. It does not automatically mark an RM available or restore cases. Admin must confirm the RM has returned and mark the RM available.

## Data and safety rules

- The feature uses the existing additive migration `2026_12_14_000300_add_rm_availability_and_case_transfer_audit.php`.
- The migration adds RM availability metadata and the `application_assignment_transfers` audit table.
- Never run `migrate:fresh`, `db:wipe`, or a database recreation as part of this release.
- Do not run the migration until the current production database has a verified backup.
- Do not run the migration twice manually; Laravel's migrations table controls whether it has already run.
- A code rollback should retain the additive schema. Do not run the migration's `down()` in production as that drops transfer history and RM availability fields.

## Production release checklist

1. Confirm the complete Laravel source tree and the real Laravel application root for `api.setuserve.com`. The live API has previously been found to contain an older nested copy; do not deploy into the public document root blindly.
2. Confirm the live PHP runtime supports the committed Composer lockfile and that `pdo_mysql` is enabled.
3. Confirm the production database configured in the API is the existing SetuServe database. Never substitute a newly created or empty database.
4. Take a fresh Hostinger account backup covering website files and databases. Confirm the backup request reaches `completed` before proceeding.
5. Deploy the complete matching Laravel backend source while preserving the live `.env`, storage files, uploaded documents, and database credentials.
6. Run `php artisan migrate --force` from the verified Laravel application root. Do not run any destructive migration/reset command.
7. Run `php artisan route:list --path=rm-workload` and confirm the four authenticated API routes are registered.
8. Clear/rebuild Laravel caches as appropriate for the release: `php artisan optimize:clear`, then `php artisan config:cache` and `php artisan route:cache` only after confirming production configuration is valid.
9. Deploy the matching frontend after the API is healthy.
10. Smoke-test: Admin workload list; leave transfer to backup; no-backup routing to unassigned queue; repeated leave action; return restoration; closed-case skip; manually reassigned-case skip; and confirmation that case documents and history remain accessible.
11. Verify both `https://api.setuserve.com/api/v1/rm-workload` (authenticated response expected) and the Admin UI. Do not treat an unauthenticated 401 as a failure of route registration.

## Validation status

GitHub Actions validates Composer configuration and runs the Laravel test suite. The frontend job regenerates the stale npm lockfile before running typecheck and the production Next.js build. A passing general test suite does not replace the production smoke tests listed above.
