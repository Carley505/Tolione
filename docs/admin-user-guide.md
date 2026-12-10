# Tolione GS Portal Admin User Guide

## 1. Signing In & MFA Requirements

- **Portal URL:** `/portal/login` (also linked cleanly in the public footer under **Connect & Legal → Portal sign in**).
- **Mandatory TOTP MFA (AAL2):** `admin`, `staff`, and `contractor` accounts cannot access any portal module until a TOTP authenticator app is enrolled and verified at `/portal/mfa-setup`.
- **Inactivity Timeout:** Active sessions automatically sign out after `NEXT_PUBLIC_PORTAL_IDLE_TIMEOUT_MINUTES` (default 30 minutes) of browser inactivity.

## 2. Managing Team Accounts & Resources CMS (`/portal/settings`)

The Settings workspace is restricted to MFA-verified `admin` users and contains two tabs:

### Users & Roles
- **Invite Staff or Admin:** Complete Full Name, Work Email, Role (`Staff` or `Admin`), and Display Timezone, then submit.
  - When Resend email delivery is active, an onboarding invite email is sent automatically.
  - If email sending is paused or unconfigured, a one-click copyable secure setup link (`inviteUrl`) is displayed immediately so you can share it directly.
- **Role Updates & Offboarding:**
  - Promote `staff` <-> `admin` or deactivate departing users cleanly from the directory table.
  - Deactivating a user disables their `profiles.is_active` flag, suspends active client memberships and engagement assignments, bans their Supabase Auth record, and revokes active sessions.
  - Self-deactivation and removing the last remaining active Admin are blocked automatically to prevent platform lockouts.

### Resources & Blog CMS
- Create, edit, publish, unpublish, or archive articles and checklists backed by `public.posts`.
- Start lines with `## Heading` for section breaks and `- Bullet item` for checkable bullet blocks; plain text Markdown is parsed safely without raw HTML injection.
- Publishing immediately updates `/resources`, `/resources/[slug]`, and `/sitemap.xml` (no redeploy needed).

## 3. Operations Workflow Across Modules

- **Leads (`/portal/leads`):** Filter incoming discovery enquiries and contractor applications, update pipeline stages, and use one-click **Convert to Client Organisation** (creates organisation, primary contact, initial engagement, or promotes approved applicants into Contractors).
- **Clients (`/portal/clients`) & Contractors (`/portal/contractors`):** Manage org profiles, client contacts, contractor profiles, NDAs/agreements, and issue scoped Client/Contractor portal invitations.
- **Engagements & Tasks (`/portal/engagements`, `/portal/tasks`):** Launch engagements from reusable checklists/templates, manage team assignments, toggle `client_shared` vs `internal` task visibility, and configure recurring cadence.
- **Document Vault (`/portal/documents`):** Organize files by folder path, upload versioned files (up to 25 MiB across PDF, Office, CSV, text, PNG/JPEG/WEBP with binary magic-byte inspection), fulfill/review client Document Requests, toggle `clean` vs `quarantined` scan status, and download via 60-second signed URLs.
- **Grants (`/portal/grants`), Time (`/portal/time`), Billing (`/portal/billing`), Reports (`/portal/reports`):**
  - Track multi-stage grant applications, checklist readiness, and claim source evidence.
  - Contractors submit weekly time entries; Staff/Admin approve/reject and batch approved entries into traceable contractor payouts.
  - Create draft invoices, issue invoices, record payment receipts/references, and export clean client print/CSV bundles.

## 4. Internal Governance & Data Subject Privacy Requests (`/portal/governance`)

Restricted strictly to `admin`:
- **Immutable Audit Trail:** Inspect every login, role change, document upload/download, invoice state change, post publish, and privacy action; filter by action/entity and export CSV.
- **DSAR Access Export:** Enter a person's email address and/or select a Client Organisation under **Data Subject Privacy Requests** to download a structured JSON portability bundle (`subject_data_exported` logged).
- **Public Submission PII Erasure:** Select a discovery lead enquiry or contractor application, supply an audit justification, and execute the two-step **Confirm Permanent Redaction** flow to scrub name, email, phone, and message fields cleanly without breaking operational engagement referential integrity (`subject_data_erased` logged).
