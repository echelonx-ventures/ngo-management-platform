#!/bin/sh
# Runs in postgres:16-alpine. Needs DATABASE_URL and an empty /work.
set -eu
pg_dump --format=custom --no-owner --file=/work/db.dump "$DATABASE_URL"
# Reads every block back, not only the table of contents.
pg_restore -f /dev/null /work/db.dump
cd /work && sha256sum db.dump > db.dump.sha256
