# Tolione GS Deployment Guide (Vercel + Supabase + Resend)

## 1. Prerequisites

- Node.js 20+ (LTS) and npm
- A Supabase Postgres project (`us-east` / primary region) with Auth & Storage enabled
- A Vercel project connected to the Git repository
- A Resend account with a verified sending domain for transactional emails and portal invites

## 2. Environment Variables

Configure all keys from `.env.example` in **both** Vercel Production/Preview environments and local `.env.local`:

### Public / Client-Safe
- `NEXT_PUBLIC_SITE_URL`: Canonical HTTPS origin (e.g. `https://tolione.vercel.app`) used in sitemap, canonical metadata, and invite redirects.
- `NEXT_PUBLIC_SHOW_PLACEHOLDERS`: Set to `"false"` once final owner brand assets, contact phone/address, and approved testimonials replace `[ADD ...]` notices.
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase Project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase browser publishable (`anon`) key.
- `NEXT_PUBLIC_PORTAL_IDLE_TIMEOUT_MINUTES`: Client portal inactivity sign-out timer (default `30`).

### Server-Only Secrets (Never prefix with `NEXT_PUBLIC_`)
- `SUPABASE_URL`: Same Supabase Project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role secret used strictly in server modules (`server-only`) for public form persistence, durable rate limiting, immutable audit logging, and Auth Admin invites/provisioning.
- `FORM_SIGNING_SECRET`: Random 32+ byte secret for HMAC-signed form timing tokens.
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `LEADS_NOTIFICATION_EMAIL`: Email dispatch for discovery leads, contractor applications, invoice reminders, and user invites.
- `MALWARE_SCAN_DEFAULT_STATUS`: `"clean"` (built-in magic-byte + MIME validation) or `"pending_scan"` when delegating async antivirus verdicts via `MALWARE_SCAN_WEBHOOK_URL` + `MALWARE_SCAN_WEBHOOK_TOKEN`.

## 3. Supabase Database & Storage Setup

1. Apply all migrations inside `supabase/migrations/` sequentially (`0001` through `0010`):
   - `0001_phase1_public_forms.sql`
   - `0002_phase2_core_schema_and_rls.sql`
   - `0003_phase2_storage_and_audit.sql`
   - `0004_phase2_fk_indexes_and_rls_consolidation.sql`
   - `0005_phase2_audit_log_actor_immutable.sql`
   - `0006_phase3_conversion_links.sql`
   - `0007_phase4_engagements_tasks_documents.sql`
   - `0008_phase4_drop_public_rpc.sql`
   - `0009_phase5_grants_time_billing.sql`
   - `0010_phase6_hardening_and_settings.sql`
2. Verify Supabase Dashboard **Auth Settings**:
   - Under **Authentication → Providers / MFA**, ensure TOTP MFA is enabled.
   - Under **Authentication → URL Configuration**, set Site URL to `https://<your-domain>` and add redirect URLs `https://<your-domain>/auth/callback` and `https://<your-domain>/auth/update-password`.
   - Enable **Leaked Password Protection** (HaveIBeenPwned check) under Auth Security settings when available on your plan.
3. Run the Supabase Security and Performance Advisors after migrations to confirm zero RLS or index warnings.

## 4. Bootstrapping the First Administrator Account

Never create admin credentials in SQL seeds. Instead:
1. Create the founder/admin user in **Supabase Dashboard → Authentication → Users** (invite or add user with real email).
2. Insert the corresponding `profiles` row (`id` matching `auth.users.id`, `role = 'admin'`, `is_active = true`).
3. Visit `https://<your-domain>/portal/login`, sign in, complete **TOTP MFA enrollment** (`/portal/mfa-setup`), and access `/portal/settings` to invite additional Staff and Admin team members through the UI.

## 5. Production Build & Deploy Verification

Before deploying, confirm all automated gates pass locally or in CI:

```bash
npm run typecheck
npm run lint
npm run build
npm test
npm run test:e2e
```

After deploying via Git push to `main` (or `vercel --prod`):
- Verify `curl -I https://<your-domain>/` confirms `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, and `Content-Security-Policy`.
- Verify `/robots.txt` blocks `/api/`, `/portal/`, and `/auth/`.
- Verify unauthenticated `/portal` and `/portal/settings` redirect cleanly to `/portal/login`.
- Submit a test discovery form and contractor application in staging, confirm database writes + rate limits, then purge test rows before launch.
