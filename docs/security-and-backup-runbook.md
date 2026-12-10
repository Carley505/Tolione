# Tolione GS Security Architecture, Incident Response & Backup Runbook

## 1. Zero-Cost Security Hardening Controls

### HTTP Headers & Indexing (`next.config.ts`, `src/app/robots.ts`)
- Defensive response headers applied globally:
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()`
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `Content-Security-Policy` restricting script, style, connect (`'self'`, Supabase HTTPS/WSS, Vercel scripts/vitals), image, base-uri, form-action, object (`'none'`), and frame ancestors (`'none'`).
- `robots.txt` disallows `/api/`, `/portal/`, and `/auth/` while indexing public marketing pages and `/resources/*`.

### Authentication, Authorization & Auditability
- **Default-deny RLS** across all tables in `public.*`, backed by `SECURITY DEFINER` helpers in private schema (`private.is_admin()`, `private.mfa_satisfied()`, etc.).
- **AAL2 TOTP MFA gate** in proxy/layout/API checks for `admin`, `staff`, and `contractor`.
- **Append-only Audit Log (`public.audit_log`)**: `UPDATE` and `DELETE` rejected at Postgres trigger level (`0005_phase2_audit_log_actor_immutable.sql`).

### Durable Rate Limiting (`public.api_rate_limits`)
- Restricted strictly to `service_role` (zero access for `anon`/`authenticated`).
- Enforced server-side on:
  - Public forms (`/api/leads`, `/api/contractors`): sliding window per route + hashed client IP, plus honeypot and HMAC-signed form timing tokens.
  - Sensitive portal exports and private storage downloads (`/api/portal/documents/[id]/download`, audit/time/invoice/report CSV exports, and DSAR JSON export).

### File Upload Validation & Private Storage
- Bucket `client-documents` is strictly private with no public URL access; all downloads issue 60-second signed URLs (`download_token_issued` logged) and require `scan_status !== 'quarantined'`.
- Server-side uploads validate size (`<= 25 MiB`), declared MIME type, AND binary magic bytes (`%PDF-`, PNG, JPEG, WEBP RIFF+WEBP, OOXML/ZIP header, and NUL/control-byte inspection for CSV/TXT) to block renamed executables or script payloads.
- Optional antivirus webhook hook (`MALWARE_SCAN_WEBHOOK_URL`) allows asynchronous scanning (`pending_scan` -> `clean` / `quarantined`) without blocking MVP deployment.

## 2. Backup & Restore Procedures (Supabase Managed Postgres & Storage)

- **Automated Backups:** Supabase provides automated daily Postgres snapshots (and Point-in-Time Recovery on eligible Pro+ plans).
- **Logical Export Snapshot:** Before major migrations or release cuts, capture schema + table backups using `pg_dump --schema=public --schema=auth` (or targeted SQL exports) into encrypted offline storage retained for at least 30 days.
- **Storage Continuity:** Objects inside `client-documents` mirror metadata (`storage_path`, `byte_size`, `checksum_sha256`, `version`) inside `public.documents` so restored buckets can be checksum-verified against DB rows.

## 3. Quarterly Restore & Parity Verification Drill Protocol

1. Provision an isolated non-destructive scratch verification target (never overwrite live production tables directly).
2. Snapshot representative production tables (`organisations`, `engagements`, `grants`, `invoices`, `posts`) into the isolated scratch verification target.
3. Verify row counts and relational parity between live tables and restored copies.
4. Cleanly drop the temporary verification schema (`backup_verify_tmp`) and confirm zero leftover objects.

### Recorded Verification Drill Log

- **Drill Timestamp (UTC):** `2026-12-10 20:30:37.562554 UTC` (Supabase project `vothxawjhmzrrneinnde`)
- **Isolated Target:** Non-destructive scratch schema `backup_verify_tmp` (`CREATE SCHEMA`, table snapshot restore, parity check, clean teardown via `DROP SCHEMA backup_verify_tmp CASCADE`).
- **Verified Parity Results:**
  - `public.posts`: `3 / 3` rows restored (`parity_ok = true`, MD5 checksum `id:slug:updated_at` match `true`).
  - `public.organisations`: `0 / 0` (`parity_ok = true`).
  - `public.engagements`: `0 / 0` (`parity_ok = true`).
  - `public.grants`: `0 / 0` (`parity_ok = true`).
  - `public.invoices`: `0 / 0` (`parity_ok = true`).
- **Teardown Verification:** Confirmed `information_schema.schemata` returns `0` leftover rows for `backup_verify_tmp`.
- **Dependency & Bundle Secret Audit:** `npm audit --omit=dev --audit-level=high` reported `0` high/critical production vulnerabilities; source grep confirmed zero client components expose `SUPABASE_SERVICE_ROLE_KEY`.

## 4. Incident & Privacy Response Checklist

1. **Account Compromise Suspected:** Admin signs in -> `/portal/settings` -> **Deactivate** affected user immediately (bans Auth user, clears sessions, sets `is_active = false`, suspends org memberships/assignments). Audit trail retains `portal_user_deactivated`.
2. **Suspicious File Upload:** Open `/portal/documents` (or Governance) -> set `scan_status = 'quarantined'` -> blocked immediately from all signed URL generation; investigate uploader via `audit_log`.
3. **DSAR Access or Erasure Request:** Admin signs in -> `/portal/governance` -> execute **Download DSAR Bundle** or **Public Submission PII Erasure** (`lead` / `contractor_application`) within statutory timelines (Kenya DPA 2019 / PIPEDA), confirming immutable `subject_data_exported` / `subject_data_erased` log entries.
4. **Secret Rotation:** Rotate `SUPABASE_SERVICE_ROLE_KEY`, `FORM_SIGNING_SECRET`, or `RESEND_API_KEY` in Vercel Production & Preview and redeploy immediately if leakage is suspected.
