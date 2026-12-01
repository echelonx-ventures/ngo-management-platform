# Vashundhara Foundation — Backup & Disaster Recovery

## Overview

Two scripts provide production-grade backup and restore for the Vashundhara
Foundation platform's PostgreSQL and Redis data. They are designed for cron
scheduling, integrity validation, and safe recovery.

| Script | Purpose |
|---|---|
| `backup.sh` | Create timestamped, checksummed, rotated backups |
| `restore.sh` | Validate and restore from a backup directory |

---

## Quick Start

```bash
# 1. Export connection strings (see below)
export DATABASE_URL="postgresql://vf:password@localhost:5432/vf"
export REDIS_URL="redis://localhost:6379"

# 2. Full backup
./scripts/backup.sh

# 3. Dry-run restore (validate only)
./scripts/restore.sh --backup-path ./backups/20250315_020000_full --dry-run

# 4. Actual restore (confirms first)
./scripts/restore.sh --backup-path ./backups/20250315_020000_full
```

---

## Required Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `REDIS_URL` | No | — | Redis URL (skips Redis backup if empty) |
| `BACKUP_DIR` | No | `<project>/backups` | Target directory for all backups |

Example `.envrc` or crontab preamble:

```bash
DATABASE_URL="postgresql://vf:${DB_PASSWORD}@postgres:5432/vf"
REDIS_URL="redis://redis:6379"
BACKUP_DIR="/var/backups/vashundhara"
```

---

## Usage

### `backup.sh`

```
./scripts/backup.sh                    # Full backup (default)
./scripts/backup.sh --full             # Same
./scripts/backup.sh --incremental      # Schema SQL + data-only dump
./scripts/backup.sh --dry-run          # Show what would be done
```

**Flags:**
- `--full` — Single custom-format dump (faster restore).
- `--incremental` — Two files: `db_schema.sql.gz` (plain SQL) and
  `db_data.dump.gz` (custom-format). Useful when schema changes are rare.
- `--dry-run` — Print every operation without executing.

**What it does:**

1. Creates `<BACKUP_DIR>/<YYYYMMDD_HHMMSS>_full/` (or `_incr/`).
2. Runs `pg_dump` (`--format=custom --no-owner` for full, `--schema-only` +
   `--data-only` for incremental).
3. Validates the dump with `pg_restore -f /dev/null`.
4. Compresses with `gzip`.
5. Generates SHA-256 checksums beside each `.gz` file.
6. Optionally saves Redis data via `redis-cli --rdb` and compresses it.
7. Writes `manifest.json` with timestamp, type, file list and checksums.
8. **Rotation** (see below).

### `restore.sh`

```
./scripts/restore.sh --backup-path <dir>   # Restore from backup dir
./scripts/restore.sh --backup-path <dir> --dry-run   # Validate only
```

**Flags:**
- `--backup-path <dir>` — Path to the backup directory (required).
- `--dry-run` — Validate checksums and confirm steps without making changes.

**What it does:**

1. Reads and validates all `.sha256` checksums against their `.gz` files.
2. Parses `manifest.json` for backup type (`full` or `incremental`).
3. **Prompts for confirmation** before touching the target database.
4. Drops all existing tables (`DROP SCHEMA public CASCADE`).
5. Restores PostgreSQL (full: `pg_restore --single-transaction`;
   incremental: schema SQL via `psql`, then data via `pg_restore`).
6. Invalidates stale sessions (`sessions.revokedAt = now()`).
7. Holds queued/running jobs (sets them to `DEAD` with a message).
8. Optionally restores Redis from `redis.rdb.gz` in the backup dir.

**Safety checks:**
- Refuses to run if checksums do not match (backup may be corrupt).
- Prompts for confirmation (`Type 'yes' to continue`) before any
  destructive operation.
- Lists all databases/tables that will be affected.

---

## Backup Rotation

Rotation happens automatically after every successful backup. Strategy:

| Tier | Retention | Criteria |
|---|---|---|
| **Daily** | 7 backups | One per calendar day (YYYYMMDD) |
| **Weekly** | 4 backups | One per ISO week (YYYY-WW) |
| **Monthly** | 12 backups | One per calendar month (YYYYMM) |

For each tier, only the newest backup per period is kept. Older periods are
removed. For example, with daily retention of 7, if there are backups from
10 different days, the 3 oldest days' backups are deleted.

---

## Automated Backups with Cron

### 1. Set up environment file

Create `/etc/vashundhara-backup.env` (owned by root, mode 600):

```bash
DATABASE_URL="postgresql://vf:${DB_PASSWORD}@postgres:5432/vf"
REDIS_URL="redis://redis:6379"
BACKUP_DIR="/var/backups/vashundhara"
```

### 2. Install cron job

**Daily full backup at 2 AM:**

```cron
0 2 * * * root . /etc/vashundhara-backup.env && /opt/vashundhara/scripts/backup.sh --full >> /var/log/vashundhara-backup.log 2>&1
```

**Optional — two incremental backups during the day:**

```cron
0 10 * * 1-6 root . /etc/vashundhara-backup.env && /opt/vashundhara/scripts/backup.sh --incremental >> /var/log/vashundhara-backup.log 2>&1
0 18 * * 1-6 root . /etc/vashundhara-backup.env && /opt/vashundhara/scripts/backup.sh --incremental >> /var/log/vashundhara-backup.log 2>&1
```

### 3. Verify

Check the log file and backup directory:

```bash
tail -20 /var/log/vashundhara-backup.log
ls -la /var/backups/vashundhara/
```

---

## DR Runbook

### Scenario: Database corrupt or accidentally deleted

**Step 1 — Stop the API**

```bash
kubectl scale deployment vf-api --replicas=0
# or: docker compose stop api worker
```

**Step 2 — Identify the latest good backup**

```bash
ls -lt /var/backups/vashundhara/ | head -5
```

**Step 3 — Validate the backup**

```bash
bash scripts/restore.sh \
  --backup-path /var/backups/vashundhara/20250315_020000_full \
  --dry-run
```

Check for: all checksums OK, correct backup type, correct timestamps.

**Step 4 — Restore**

```bash
bash scripts/restore.sh \
  --backup-path /var/backups/vashundhara/20250315_020000_full
```

You will be prompted: `Type 'yes' to continue`.

**Step 5 — Verify**

```bash
# Check table counts
psql "$DATABASE_URL" -c "SELECT count(*) FROM pg_tables WHERE schemaname='public'"

# Check a known record
psql "$DATABASE_URL" -c "SELECT count(*) FROM tenants"

# Check the last manifest entry
cat /var/backups/vashundhara/20250315_020000_full/manifest.json
```

**Step 6 — Post-restore actions**

1. Re-start the API: `kubectl scale deployment vf-api --replicas=3`
2. All users must sign in again (sessions were invalidated).
3. Review held jobs in the admin console — re-queue any that are still
   needed.
4. Re-send any payment webhooks that were missed during the outage.
5. Re-apply any API key or member revocation that happened after the
   backup timestamp.

**Step 7 — Document the incident**

Record the timeline, root cause, recovery time and any data loss in your
incident management system.

---

## Testing the Backup/Restore Process

### Automated drill (recommended)

Use the existing drill script which spins up throwaway containers:

```bash
python3 tooling/backup-drill.py vf-api:latest
```

This creates temporary PostgreSQL and Redis instances, seeds data, runs the
backup scripts, corrupts a copy (to verify integrity checks fail), restores
and verifies data integrity.

### Manual local test

```bash
# 1. Create a test database
createdb vf_test_restore

# 2. Export URL
export DATABASE_URL="postgresql://vf:vf@localhost:5432/vf_test_restore"

# 3. Create a backup of the real database first
./scripts/backup.sh

# 4. Restore to the test database
./scripts/restore.sh \
  --backup-path ./backups/20250315_020000_full

# 5. Verify
psql "$DATABASE_URL" -c "\dt"

# 6. Clean up
dropdb vf_test_restore
```

### Integrity test

```bash
# Corrupt a backup file and verify restore refuses it
echo "garbage" >> ./backups/20250315_020000_full/db.dump.gz
bash scripts/restore.sh \
  --backup-path ./backups/20250315_020000_full \
  --dry-run
# Expected: CHECKSUM MISMATCH error and abort
```

---

## Troubleshooting

### "pg_dump not found"

Install PostgreSQL client tools:

```bash
# macOS
brew install postgresql

# Ubuntu/Debian
apt install postgresql-client

# Alpine (Docker)
apk add postgresql-client
```

### "Checksum MISMATCH"

The backup file is corrupt or was tampered with.

1. Check the file size: `ls -lh <backup-dir>/db.dump.gz`
2. Re-run backup to create a fresh copy.
3. If the issue persists, check disk health and filesystem integrity.

### "Redis backup failed; continuing without it"

The `redis-cli --rdb` command failed. Common causes:

- Redis server unreachable — check `REDIS_URL` and network.
- Redis authentication required — ensure the URL includes password:
  `redis://:password@host:6379`
- A BGSAVE was already in progress — the script retries once after 5s.

If Redis data is critical, set up Redis replication or use
`redis-cli --rdb` manually after verifying connectivity.

### "Target database has N table(s)"

The restore script warns if the database is not empty before dropping
tables. This is normal — it will clean and re-create the schema.
If you see this in error, ensure `DATABASE_URL` points to the correct
target database and not your production instance.

### "Held after a restore"

After every restore, queued and running jobs are set to `DEAD` status.
This prevents re-execution of tasks that may have already been partially
processed. Review them in the admin console under **Jobs** and manually
re-queue any that are still needed.

### Permission denied on backup directory

Ensure the backup user owns the directory:

```bash
sudo mkdir -p /var/backups/vashundhara
sudo chown -R $(whoami) /var/backups/vashundhara
```

### Rotation not removing old backups

The rotation script compares **YYYYMMDD prefixes** (daily), ISO weeks
(weekly) and calendar months (monthly). If your backup directories have
a different naming pattern (e.g. were created manually), they will not
be included in rotation. Only directories matching `YYYYMMDD_HHMMSS_full`
or `YYYYMMDD_HHMMSS_incr` are rotated.

---

## Files Layout

```
scripts/
├── backup.sh        # Backup script (this file)
├── restore.sh       # Restore script
└── README.md        # This documentation

backups/
└── YYYYMMDD_HHMMSS_full/     # Example backup directory
    ├── db.dump.gz             # Compressed PostgreSQL dump
    ├── db.dump.gz.sha256      # Checksum
    ├── redis.rdb.gz           # Compressed Redis dump (if REDIS_URL set)
    ├── redis.rdb.gz.sha256    # Checksum
    └── manifest.json          # Metadata
```