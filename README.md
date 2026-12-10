# Tolione GS — Public Website & Management Portal

> **Build status:** Complete Platform (Phases 1–6: Public Marketing Site, Role-Gated Portal Auth/MFA, CRM & Directory, Engagements/Tasks/Document Vault, Grants/Time/Invoicing/Reports, Settings/Security Hardening & Launch Readiness)

## Tech Stack

- **Framework:** Next.js 16.5 (App Router, `cacheComponents: true`, `partialPrefetching: true`, TypeScript, React 19)
- **Styling & UI:** Tailwind CSS v4 + accessible UI primitives
- **Validation & Forms:** Zod + React Hook Form + signed form timing tokens + honeypot + durable Postgres rate limiting
- **Database, Auth & Storage:** Supabase Postgres (`supabase/migrations/0001`–`0010`), RLS + `private.*` helpers, TOTP MFA (AAL2 for `admin`, `staff`, `contractor`), and private `client-documents` Storage bucket (SHA-256 checksums + magic-byte checks + 60s signed URLs)
- **Email & Observability:** Resend + `@vercel/analytics`
- **Testing:** Vitest + Testing Library + Playwright + `@axe-core/playwright`

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env.local` and configure Supabase, Resend, signing secret, and optional upload scan variables:

```bash
cp .env.example .env.local
```

3. Apply all SQL migrations in numerical order (`0001` through `0010`) from `supabase/migrations/` to your Supabase Postgres project, then optionally apply `supabase/seed.sql` in non-production environments to load strictly fictional sample data.

4. Start the development server:

```bash
npm run dev
```

## Portal Workspaces & Access Model

- **`admin` (TOTP AAL2 required):** Full access across Leads CRM, Clients, Contractors, Engagements & Tasks, Document Vault, Grants, Time Review & Payouts, Invoicing & Remittance Notes, Reports, Internal Governance (audit trail + DSAR Privacy Export/Erasure), and Settings & Resources CMS (`/portal/settings`).
- **`staff` (TOTP AAL2 required):** Operational visibility across Leads, Clients, Contractors, assigned Engagements & Tasks, Document Vault, Grants, Time Review, Invoicing, and Reports; blocked from Admin-only Governance and Settings.
- **`contractor` (TOTP AAL2 required):** Scoped to assigned Engagements & Tasks, approved shared Documents, Time Logging (`/portal/time`), Payout history, and Profile.
- **`client` (AAL1 email/password, optional TOTP MFA):** Strict client-organisation isolation across Overview, shared Tasks, Documents & Upload fulfillment, Grants summary, Invoices, and Reports (`internal`-visibility tasks, contractor time/payout rates, and internal admin notes remain hidden).

## Verification Commands

- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Unit & API integration tests: `npm test`
- Production build: `npm run build`
- End-to-end, responsive (`375px`, `768px`, `1440px`), and WCAG 2.2 AA accessibility tests: `npm run test:e2e`

## Documentation & Launch Runbooks

- [Deployment Guide](docs/deployment-guide.md)
- [Admin User Guide](docs/admin-user-guide.md)
- [Security & Backup Runbook](docs/security-and-backup-runbook.md)

## Pending Owner Assets & Legal Sign-Offs

- Official SVG logo files, white-on-dark logo variant, and standalone icon mark for favicon/app icon (`public/brand/` currently holds the supplied navy-on-white horizontal asset).
- Confirmed production domain, public contact email, phone, office/mailing address, team bios/photos, and written client display approvals (controlled by `NEXT_PUBLIC_SHOW_PLACEHOLDERS`).
- Independent legal counsel review of draft Privacy Policy (`/privacy`), Terms of Use (`/terms`), and downloadable PDF guides attached to `/resources`.
