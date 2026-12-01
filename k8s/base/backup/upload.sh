#!/bin/sh
# Runs in amazon/aws-cli. Needs BACKUP_BUCKET and AWS credentials that can write to it.
set -eu
cd /work && sha256sum -c db.dump.sha256
key="db/$(date -u +%Y/%m/%d-%H%M%S).dump"
aws s3 cp db.dump "s3://$BACKUP_BUCKET/$key" --sse aws:kms --only-show-errors
# The checksum goes last, so a dump without one was not finished.
aws s3 cp db.dump.sha256 "s3://$BACKUP_BUCKET/$key.sha256" --sse aws:kms --only-show-errors
echo "stored $key"
