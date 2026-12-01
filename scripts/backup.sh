#!/usr/bin/env bash
# =============================================================================
# Vashundhara Foundation — Production Backup Script
# =============================================================================
# Creates timestamped PostgreSQL and Redis backups with integrity checks,
# manifest metadata and rotation (7 daily, 4 weekly, 12 monthly).
#
# Usage:
#   ./scripts/backup.sh                    # Full backup
#   ./scripts/backup.sh --full             # Explicit full backup
#   ./scripts/backup.sh --incremental      # Schema-only + data-only files
#   ./scripts/backup.sh --dry-run          # Show what would be done
#
# Environment:
#   DATABASE_URL   PostgreSQL connection string (required)
#   REDIS_URL      Redis URL, e.g. redis://localhost:6379 (optional)
#   BACKUP_DIR     Target directory (default: ./backups)
# =============================================================================

set -euo pipefail

# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
BACKUP_DIR="${BACKUP_DIR:-$(cd "$(dirname "$0")/.." && pwd)/backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DATE_STAMP=$(date +%Y-%m-%d)
LOG_FILE="${BACKUP_DIR}/backup.log"

# Determine backup type from CLI flags
BACKUP_TYPE="full"
DRY_RUN=false
for arg in "$@"; do
  case "$arg" in
    --full)        BACKUP_TYPE="full" ;;
    --incremental) BACKUP_TYPE="incremental" ;;
    --dry-run)     DRY_RUN=true ;;
    *)             echo "Unknown argument: $arg" >&2 ;;
  esac
done

# -----------------------------------------------------------------------------
# Helpers
# -----------------------------------------------------------------------------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Colour

log_info()  { printf "[%s] [INFO]  %s\n" "$(date +%H:%M:%S)" "$*" | tee -a "$LOG_FILE"; }
log_warn()  { printf "${YELLOW}[%s] [WARN]  %s${NC}\n" "$(date +%H:%M:%S)" "$*" | tee -a "$LOG_FILE"; }
log_error() { printf "${RED}[%s] [ERROR] %s${NC}\n" "$(date +%H:%M:%S)" "$*" | tee -a "$LOG_FILE"; }
log_ok()    { printf "${GREEN}[%s] [OK]    %s${NC}\n" "$(date +%H:%M:%S)" "$*" | tee -a "$LOG_FILE"; }

die() { log_error "$*"; exit 1; }

run_or_dry() {
  if $DRY_RUN; then
    log_info "[DRY-RUN] Would run: $*"
    return 0
  fi
  "$@"
}

# -----------------------------------------------------------------------------
# Pre-flight checks
# -----------------------------------------------------------------------------
mkdir -p "$BACKUP_DIR"

if [ -z "${DATABASE_URL:-}" ]; then
  die "DATABASE_URL is not set. Export it before running this script."
fi

if ! command -v pg_dump &>/dev/null; then
  die "pg_dump not found. Install PostgreSQL client tools."
fi

if ! command -v sha256sum &>/dev/null && ! command -v shasum &>/dev/null; then
  die "sha256sum or shasum is required."
fi

SHA_CMD="sha256sum"
if ! command -v sha256sum &>/dev/null; then
  SHA_CMD="shasum -a 256"
fi

# -----------------------------------------------------------------------------
# Determine the period for rotation
# -----------------------------------------------------------------------------
# day of year (1-366) and week of year (1-52) — GNU date and macOS date both
# support +%j and +%V (ISO week).
DOY=$(date +%j)   # 001-366
WEEK=$(date +%V)  # 01-53
MONTH=$(date +%m) # 01-12

# -----------------------------------------------------------------------------
# Create backup directory
# -----------------------------------------------------------------------------
SUFFIX="full"
if [ "$BACKUP_TYPE" = "incremental" ]; then
  SUFFIX="incr"
fi

BACKUP_PATH="${BACKUP_DIR}/${TIMESTAMP}_${SUFFIX}"
run_or_dry mkdir -p "$BACKUP_PATH"

log_info "Starting ${BACKUP_TYPE} backup → ${BACKUP_PATH}"
$DRY_RUN && log_info "--- DRY RUN — no files will be written ---"

# =============================================================================
# Stage 1 — PostgreSQL backup
# =============================================================================
DB_BACKUP_FILE="${BACKUP_PATH}/db.dump"
DB_GZ_FILE="${DB_BACKUP_FILE}.gz"

if $DRY_RUN; then
  log_info "[DRY-RUN] pg_dump --format=custom --no-owner --file=${DB_BACKUP_FILE} \"${DATABASE_URL}\""
else
  log_info "Starting PostgreSQL dump…"

  if [ "$BACKUP_TYPE" = "full" ]; then
    # Full backup — everything in one custom-format dump
    pg_dump --format=custom --no-owner --file="${DB_BACKUP_FILE}" "${DATABASE_URL}"
  else
    # Incremental backup — schema-only + data-only in separate files
    SCHEMA_FILE="${BACKUP_PATH}/db_schema.sql"
    DATA_FILE="${BACKUP_PATH}/db_data.dump"

    pg_dump --schema-only --no-owner --file="${SCHEMA_FILE}" "${DATABASE_URL}"
    pg_dump --data-only --format=custom --no-owner --file="${DATA_FILE}" "${DATABASE_URL}"

    DB_BACKUP_FILE="${SCHEMA_FILE}"  # primary file for manifest / compression
    log_ok "Schema-only:    $(du -h "${SCHEMA_FILE}" | cut -f1)"
    log_ok "Data-only:      $(du -h "${DATA_FILE}" | cut -f1)"
  fi

  # Validate the dump file by reading it back
  if [ "$BACKUP_TYPE" = "full" ]; then
    pg_restore -f /dev/null "${DB_BACKUP_FILE}" 2>/dev/null || die "Dump file validation failed — backup is corrupt."
  fi

  # Compress the primary dump file
  if [ "$BACKUP_TYPE" = "incremental" ]; then
    # Compress both incremental files
    gzip -f "${SCHEMA_FILE}"
    gzip -f "${DATA_FILE}"
    DB_GZ_FILE="${DATA_FILE}.gz"
  else
    gzip -f "${DB_BACKUP_FILE}"
    DB_GZ_FILE="${DB_BACKUP_FILE}.gz"
  fi
  DB_SIZE=$(stat -f%z "${DB_GZ_FILE}" 2>/dev/null || stat -c%s "${DB_GZ_FILE}" 2>/dev/null || echo "0")

  # Generate checksums for all compressed files
  (cd "$BACKUP_PATH" && for f in *.gz; do
    [ -f "$f" ] || continue
    $SHA_CMD "$f" > "${f}.sha256"
  done)

  log_ok "PostgreSQL dump complete: $(du -h "${DB_GZ_FILE}" | cut -f1)"
fi

# =============================================================================
# Stage 2 — Redis backup
# =============================================================================
REDIS_BACKUP=false
REDIS_FILE=""
if [ -n "${REDIS_URL:-}" ]; then
  REDIS_BACKUP=true
  REDIS_FILE="${BACKUP_PATH}/redis.rdb"

  if $DRY_RUN; then
    log_info "[DRY-RUN] redis-cli -u \"${REDIS_URL}\" --rdb \"${REDIS_FILE}\""
  else
    log_info "Starting Redis backup…"

    # redis-cli --rdb connects, triggers a BGSAVE and copies the dump.
    # On success it prints "(error) TRY LATER" only if a save is already in
    # progress; we wait and retry once.
    if ! redis-cli -u "${REDIS_URL}" --rdb "${REDIS_FILE}" 2>/dev/null; then
      log_warn "Redis --rdb failed, retrying after 5s…"
      sleep 5
      redis-cli -u "${REDIS_URL}" --rdb "${REDIS_FILE}" 2>/dev/null || log_warn "Redis backup failed; continuing without it."
    fi

    if [ -f "${REDIS_FILE}" ]; then
      # Compress
      gzip -f "${REDIS_FILE}"
      REDIS_GZ="${REDIS_FILE}.gz"
      if command -v sha256sum &>/dev/null; then
        (cd "$BACKUP_PATH" && sha256sum "$(basename "${REDIS_GZ}")" > "${REDIS_GZ}.sha256")
      else
        (cd "$BACKUP_PATH" && shasum -a 256 "$(basename "${REDIS_GZ}")" > "${REDIS_GZ}.sha256")
      fi
      log_ok "Redis backup complete: $(du -h "${REDIS_GZ}" | cut -f1)"
    else
      log_warn "Redis backup file not created; skipping."
      REDIS_BACKUP=false
    fi
  fi
else
  log_info "REDIS_URL not set — skipping Redis backup."
fi

# =============================================================================
# Stage 3 — Generate manifest.json
# =============================================================================
if ! $DRY_RUN; then
  BACKUP_FILES=()
  for f in "${BACKUP_PATH}"/*.gz; do
    [ -f "$f" ] && BACKUP_FILES+=("$(basename "$f")")
  done
  CHECKSUMS_JSON="{"
  FIRST=true
  for f in "${BACKUP_PATH}"/*.sha256; do
    [ -f "$f" ] || continue
    BASE="$(basename "$f" .sha256)"
    CHK=$(cut -d' ' -f1 "$f")
    if $FIRST; then FIRST=false; else CHECKSUMS_JSON+=", "; fi
    CHECKSUMS_JSON+="\"${BASE}\": \"${CHK}\""
  done
  CHECKSUMS_JSON+="}"

  FILES_JSON=$(printf '%s\n' "${BACKUP_FILES[@]}" | jq -R . | jq -s . 2>/dev/null || printf '["%s"]' "$(IFS=,; echo "${BACKUP_FILES[*]}")")

  cat > "${BACKUP_PATH}/manifest.json" <<-MANIFEST_EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "backup_type": "${BACKUP_TYPE}",
  "database_size": ${DB_SIZE:-0},
  "files": ${FILES_JSON},
  "checksums": ${CHECKSUMS_JSON},
  "pg_version": "$(pg_dump --version 2>/dev/null || echo 'unknown')",
  "redis_backup": ${REDIS_BACKUP}
}
MANIFEST_EOF

  log_ok "Manifest written to ${BACKUP_PATH}/manifest.json"
fi

# =============================================================================
# Stage 4 — Backup rotation
# =============================================================================
# Strategy (granular per period):
#   daily  — keep the 7 most recent backup directories
#   weekly — keep the 4 most recent ISO weeks (one per week)
#   monthly — keep the 12 most recent calendar months (one per month)
# All other backup directories within those periods are pruned.
#
# Naming convention:  YYYYMMDD_HHMMSS_full   or   YYYYMMDD_HHMMSS_incr
# We use the YYYYMMDD prefix to determine the period.

if $DRY_RUN; then
  log_info "[DRY-RUN] Would run rotation: keep 7 daily, 4 weekly, 12 monthly"
else
  log_info "Running backup rotation…"

  # Collect all backup dirs (both full and incremental) sorted by name (oldest first)
  ALL_BACKUPS=()
  while IFS= read -r -d '' d; do
    ALL_BACKUPS+=("$d")
  done < <(find "${BACKUP_DIR}" -maxdepth 1 -type d -name "*_full" -o -name "*_incr" 2>/dev/null | sort)

  [ "${#ALL_BACKUPS[@]}" -eq 0 ] && log_info "  No backups to rotate." && exit 0

  # ---------- helpers ----------
  # Extract YYYYMMDD and YYYYMM from a backup dir name
  date_prefix() { local b; b=$(basename "$1"); echo "${b%%_*}"; }
  year_week()   { local d; d=$(date_prefix "$1"); local y=${d:0:4} m=${d:4:2} day=${d:6:2}; date -j -f '%Y%m%d' "${d}" '+%Y-%V' 2>/dev/null || date -d "${d}" '+%Y-%V' 2>/dev/null || echo "${y}-00"; }
  year_month()  { local d; d=$(date_prefix "$1"); echo "${d:0:6}"; }

  rotate_period() {
    local label="$1"
    local keep="$2"          # how many periods to keep
    local extractor="$3"     # function name that maps a backup dir to a period key

    # Build a map: period_key -> newest_dir (last in sorted order wins)
    declare -A newest_for_period
    local ordered_periods=()

    for d in "${ALL_BACKUPS[@]}"; do
      local key
      key=$($extractor "$d")
      newest_for_period["$key"]="$d"
    done

    # Collect unique periods, sorted
    local sorted_periods=()
    while IFS= read -r key; do
      sorted_periods+=("$key")
    done < <(for k in "${!newest_for_period[@]}"; do echo "$k"; done | sort)

    local count="${#sorted_periods[@]}"
    if [ "$count" -le "$keep" ]; then
      log_info "  ${label}: ${count} period(s) (≤ ${keep}), nothing to prune."
      return
    fi

    # Periods to remove: the oldest ones
    local to_remove=$((count - keep))
    local removed=0
    for ((i=0; i<to_remove; i++)); do
      local old_key="${sorted_periods[$i]}"
      local old_dir="${newest_for_period[$old_key]}"
      log_info "  Removing old ${label} backup [${old_key}]: $(basename "${old_dir}")"
      rm -rf "${old_dir}"
      removed=$((removed + 1))
    done

    log_info "  ${label}: removed ${removed} old backup(s), keeping newest ${keep} period(s)."
  }

  # Run rotation for each retention tier
  rotate_period "daily"   7   "date_prefix"
  rotate_period "weekly"  4   "year_week"
  rotate_period "monthly" 12  "year_month"

  log_ok "Rotation complete."
fi

# =============================================================================
# Finish
# =============================================================================
log_info "────────────────────────────────────────────────────────"
if $DRY_RUN; then
  log_info "DRY RUN finished — no changes made."
else
  log_ok "${BACKUP_TYPE} backup completed successfully."
  log_ok "Backup location: ${BACKUP_PATH}"
  log_ok "Disk usage: $(du -sh "${BACKUP_PATH}" | cut -f1)"
fi
log_info "────────────────────────────────────────────────────────"