#!/usr/bin/env bash
# Dumps the database and encrypts it to a public certificate (OpenSSL CMS,
# AES-256-GCM), so the stored backup can only be read with the matching private
# key, which the owner keeps offline. See docs/BACKUP.md.
#
# Environment:
#   BACKUP_DB_URL     Database URL to dump. Empty: the local Supabase stack.
#   BACKUP_CERT_FILE  PEM certificate (public key) to encrypt to.
#   BACKUP_OUT_DIR    Directory for the encrypted archive.
# Prints the path of the encrypted archive. Plaintext only exists in a private temp dir.
set -euo pipefail
umask 077

: "${BACKUP_CERT_FILE:?BACKUP_CERT_FILE is required}"
: "${BACKUP_OUT_DIR:?BACKUP_OUT_DIR is required}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

target=()
if [[ -n "${BACKUP_DB_URL:-}" ]]; then
  target=(--remote="$BACKUP_DB_URL")
fi

# The three dumps Supabase documents for a full restore: roles, schema, data.
npx supabase db dump "${target[@]}" --role-only -f "$work/roles.sql" >&2
npx supabase db dump "${target[@]}" -f "$work/schema.sql" >&2
npx supabase db dump "${target[@]}" --data-only --use-copy -f "$work/data.sql" >&2

stamp="$(date -u +%Y-%m-%dT%H%MZ)"
mkdir -p "$BACKUP_OUT_DIR"
archive="$BACKUP_OUT_DIR/portal-backup-$stamp.tar.gz.cms"

tar -C "$work" -czf "$work/backup.tar.gz" roles.sql schema.sql data.sql
openssl cms -encrypt -binary -aes-256-gcm -outform DER \
  -in "$work/backup.tar.gz" -out "$archive" "$BACKUP_CERT_FILE"

echo "$archive"
