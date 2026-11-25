# Encrypted database backup

Supabase Free has no backups. `.github/workflows/backup-db.yml` dumps `portal-prod` every night (roles, schema, data, including Supabase Auth) and encrypts it to your **public certificate** with OpenSSL CMS (AES-256-GCM). GitHub only stores the encrypted file, kept 30 days. Only your **private key** can open it, and any change to the file makes decryption fail.

The dump is made on a GitHub-hosted runner, so the plaintext exists briefly on that machine during the job and is deleted afterwards.

## One-time setup

Do this in Git Bash on your own computer, in a folder you will delete afterwards.

1. Create the key pair. You'll be asked for a passphrase; use a long one. The double slash in `//CN` stops Git Bash from turning it into a file path.

   ```bash
   openssl req -x509 -newkey rsa:4096 -days 3650 -subj "//CN=Foretagsportal backup" \
     -keyout backup-key.pem -out backup-cert.pem
   ```

2. Store **`backup-key.pem` and its passphrase in your password manager** (as a file attachment and a separate field). Without both, the backups can't be opened. Then delete `backup-key.pem` from disk.
3. GitHub → repository → Settings → Secrets and variables → Actions:
   - **Variables**: `BACKUP_CERT` = the full contents of `backup-cert.pem` (it's public, so a variable is fine), and `BACKUP_ENABLED` = `true`.
   - **Environments → production → secrets**: `SUPABASE_DB_URL_PROD` = the **Session pooler** connection string from Supabase (Project → Connect → Session pooler), with the database password filled in. The direct connection is IPv6-only, which GitHub runners can't reach.
4. Actions → **Encrypted database backup** → Run workflow (from `main`). Check that it succeeds, then do a restore drill (below).

The certificate is valid for 10 years. Before it expires, create a new pair and update `BACKUP_CERT`. Keep the old private key as long as you keep old backups.

## Restore

1. Download the artifact from the workflow run and unzip it to get `portal-backup-<time>.tar.gz.cms`.
2. Decrypt and unpack. You'll be asked for the passphrase.

   ```bash
   openssl cms -decrypt -binary -inform DER -in portal-backup-<time>.tar.gz.cms -inkey backup-key.pem -out backup.tar.gz
   tar -xzf backup.tar.gz   # roles.sql, schema.sql, data.sql
   ```

3. Restore into a **new, empty** Supabase project in an EU region, using its Session pooler URL (Supabase's documented order). Never restore into `portal-dev` or a local stack: real employee data must not go there (spec §9). Supabase Free allows 2 active projects, so pause `portal-dev` first (paused projects don't count) and delete the temporary project after a drill.

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql --dbname "<session pooler URL>"
   ```

4. Delete the decrypted files and the key file from disk when you're done.

Do a restore drill once after setup and again now and then, into a temporary project as in step 3. A backup that has never been restored is not proven.
