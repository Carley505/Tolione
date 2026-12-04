# Tolione GS — Public Website & Management Portal

> **Build status:** Phase 1 (Design System & Public Site)

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, React 19)
- **Styling & UI:** Tailwind CSS v4 + accessible UI primitives
- **Validation & Forms:** Zod + React Hook Form
- **Database & RLS:** Supabase Postgres (`supabase/migrations/`)
- **Email:** Resend
- **Testing:** Vitest + Testing Library + Playwright + axe-core

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env.local` and supply your Supabase, Resend, and signing credentials:

```bash
cp .env.example .env.local
```

3. Apply database migration `supabase/migrations/0001_phase1_public_forms.sql` to your Supabase Postgres database.

4. Start the development server:

```bash
npm run dev
```

## Verification Commands

- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Unit & API tests: `npm test`
- Production build: `npm run build`
- End-to-end, responsive (`375px`, `768px`, `1440px`), and WCAG 2.2 AA accessibility tests: `npm run test:e2e`

## Pending Owner Assets & Confirmations (Phase 1)

- Official SVG logo files, white-on-dark logo variant, and standalone icon mark for favicon/app icon (`public/brand/` currently holds the supplied navy-on-white horizontal JPEG).
- Confirmed domain, public contact email, phone, office/mailing address, team bios/photos, and written client display approvals.
- Legal counsel review of draft Privacy Policy (`/privacy`) and Terms of Use (`/terms`).
