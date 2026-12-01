# Operations

## Before going live

- DNS: the root domain, `admin`, `api`, `docs` and a wildcard `*` record, with a wildcard certificate (DNS-01).
- Secrets in your secret manager: see `k8s/secrets.example.yaml`. `ENCRYPTION_KEY` protects PAN numbers, gateway keys and two-step secrets. **If it is lost they cannot be recovered**, so keep an offline copy.
- Managed PostgreSQL with point-in-time recovery, Redis with `noeviction`, and a private S3 bucket whose CORS rule allows POST from your sites.
- An SMTP service with SPF, DKIM and DMARC. MSG91 needs DLT-registered templates.
- Run the restore drill below, and restore one real backup into an empty database, before launch and every quarter.
- Turn on versioning for the uploads bucket. Database backups do not contain uploaded files.
- An independent penetration test.

## Backups

The `backup` job runs every night at 2 a.m. India time. It dumps the database, reads the whole file back, writes a checksum, and stores both encrypted. A dump without a `.sha256` beside it was not finished. Give the job write access only, and keep the bucket in another account with versioning, so a stolen key cannot remove backups.

**Not in the backup:** uploaded files, and `ENCRYPTION_KEY`. Without the same key, PAN numbers, gateway keys and two-step secrets stay closed for ever.

### Restore

1. Scale `api` and `worker` to 0.
2. Create an empty database, on PostgreSQL 16 or newer.
3. Download the dump as `db.dump` and its checksum as `db.dump.sha256` into one folder.
4. `docker run --rm -v "$PWD:/work" -v "<repo>/k8s/base/backup:/scripts:ro" -e DATABASE_URL=... postgres:16-alpine sh /scripts/restore.sh`. It refuses a damaged file or a database that already has data.
5. Point `DATABASE_URL` at it, run the `migrate` job, then scale up.
6. Everyone must sign in again. Emails and other work that were waiting are held, so nothing is sent twice: review them in the console under Jobs.
7. For the time between the backup and the failure: re-send payment webhooks from Razorpay, compare with its settlement report, and check the receipt numbers already sent to donors **before** taking new donations, because the counter has gone back. Revoke again any API key or member removed since then.

Prefer the managed database's point-in-time recovery when it is available. It loses minutes instead of up to a day.

### Drill

`docker build -f docker/Dockerfile.api -t vf-api:check . && python3 tooling/backup-drill.py vf-api:check` runs the real backup and restore scripts against throwaway containers and checks 20 things, including damaged files, receipts, sign-in and NGO separation. It needs Docker and Python 3, and never touches a real database.

## Deploy

`kubectl apply -k k8s/overlays/production`. The `migrate` job runs migrations and reference data first. Roll back by applying the previous image tag; migrations only add, so old code keeps working.

## Watch

`/health/ready` checks the database and Redis. `/metrics` (bearer `METRICS_TOKEN`) has request latency and job counts. Alert on: any `DEAD` job, 5xx above 1%, p95 above 1s, backup job failure, certificate expiry.

## Common problems

- **Donation stuck on pending:** check Razorpay's webhook log, then Console, Jobs. Re-sending a webhook is safe.
- **Email not arriving:** Console, Jobs, status DEAD, type `notification.send`.
- **Lost two-step device:** confirm identity offline, then clear two-step in the database with a second person present, and record it.

## Moving the WordPress site

`pnpm import:wordpress <file.wpress> <output folder>` unpacks published pages, posts and media and writes `redirects.csv`. It deliberately skips users, comments, orders and form entries. Review the result, then publish in Pages and Old links.
