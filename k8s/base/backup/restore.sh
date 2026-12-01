#!/bin/sh
# Restores /work/db.dump (with /work/db.dump.sha256 beside it) into the EMPTY database at DATABASE_URL.
# Run it in postgres:16-alpine, with the API and worker stopped.
set -eu
cd /work && sha256sum -c db.dump.sha256
q() { psql -X -v ON_ERROR_STOP=1 -At "$DATABASE_URL" -c "$1"; }
[ "$(q "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")" = 0 ] || { echo 'Refused: the database is not empty' >&2; exit 1; }
pg_restore --no-owner --exit-on-error --single-transaction -d "$DATABASE_URL" db.dump
# People signed out after the backup must not be signed in again, and work that was already done must not be repeated.
q "UPDATE sessions SET \"revokedAt\" = now() WHERE \"revokedAt\" IS NULL" > /dev/null
held=$(q "WITH h AS (UPDATE jobs SET status = 'DEAD', \"lastError\" = 'Held after a restore. Retry from the console if it is still needed.', \"finishedAt\" = now() WHERE status IN ('QUEUED', 'RUNNING') RETURNING 1) SELECT count(*) FROM h")
echo "Restored. Everyone must sign in again. $held waiting jobs are held: review them in the console under Jobs."
echo 'Next: re-send payment webhooks for the time since the backup, and revoke again any API key or member removed since then.'
