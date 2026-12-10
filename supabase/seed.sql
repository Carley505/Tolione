-- Tolione GS Fictional Portal Seed Script (Phases 2–6)
-- Uses strictly fictional organisations, contacts, grants, tasks, and sample records.
-- Auth accounts must be invited through Supabase Auth (never hardcoded credentials)
-- before attaching profiles, memberships, contractors, assignments, time_entries, or payouts.

insert into public.organisations (
  id, name, country, timezone, fiscal_year_end, services, status
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'Fictional Riverfront Youth Commons',
    'Canada',
    'America/Toronto',
    'March 31',
    array['books', 'grants'],
    'active'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'Fictional Acacia Community Health Alliance',
    'Kenya',
    'Africa/Nairobi',
    'December 31',
    array['grants', 'management'],
    'onboarding'
  )
on conflict (id) do nothing;

insert into public.organisation_admin_notes (organisation_id, internal_notes)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'Fictional internal delivery note: Monthly close checklist runs on business day 5.'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'Fictional internal delivery note: Collecting registration certificate and board charter.'
  )
on conflict (organisation_id) do nothing;

insert into public.contacts (
  id, organisation_id, full_name, email, title, is_primary
)
values
  (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Jordan Sample-Director',
    'jordan@riverfront-example.invalid',
    'Executive Director',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'Amina Sample-Coordinator',
    'amina@acacia-example.invalid',
    'Finance & Grants Lead',
    true
  )
on conflict (id) do nothing;

insert into public.engagements (
  id, organisation_id, title, service_pillar, engagement_model, status
)
values
  (
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Monthly Nonprofit Bookkeeping & Reconciliation',
    'books',
    'retainer',
    'active'
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'East Africa Health Equity Grant Pipeline',
    'grants',
    'project',
    'active'
  )
on conflict (id) do nothing;

insert into public.tasks (
  id, engagement_id, organisation_id, title, description, status, visibility
)
values
  (
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Upload Q1 Operating Bank Statements',
    'Fictional client-shared task for monthly bank reconciliation.',
    'in_progress',
    'client_shared'
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Internal Trial Balance QA Check',
    'Fictional internal-only review task hidden from client view.',
    'todo',
    'internal'
  )
on conflict (id) do nothing;

insert into public.grants (
  id, organisation_id, funder_name, opportunity_title, amount_minor, currency_code, stage
)
values
  (
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Fictional Northern Civic Foundation',
    'Youth After-School Capacity Grant',
    7500000,
    'CAD',
    'drafting'
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'Fictional Global Rural Health Fund',
    'Community Outreach Clinic Strengthening Grant',
    12000000,
    'USD',
    'eligibility'
  )
on conflict (id) do nothing;

insert into public.invoices (
  id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status
)
values
  (
    '60000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'TGS-FICTIONAL-0001',
    'CAD',
    150000,
    150000,
    'sent'
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'TGS-FICTIONAL-DRAFT-0002',
    'CAD',
    95000,
    95000,
    'draft'
  )
on conflict (id) do nothing;

insert into public.invoice_items (
  id, invoice_id, description, quantity_hundredths, unit_amount_minor, line_total_minor
)
values
  (
    '61000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    'Fictional Monthly Bookkeeping Retainer',
    100,
    150000,
    150000
  ),
  (
    '61000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000002',
    'Fictional Draft Readiness Assessment',
    100,
    95000,
    95000
  )
on conflict (id) do nothing;

-- Phase 4: Fictional Client Document Requests
insert into public.document_requests (
  id, organisation_id, title, instructions, status
)
values
  (
    '80000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Upload Signed Annual Board Financial Policy',
    'Fictional onboarding request: upload PDF signed by the Board Treasurer.',
    'open'
  ),
  (
    '80000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'Upload Q4 Donor Program Attendance Summary',
    'Fictional grant-readiness evidence request for East Africa Health Equity proposal.',
    'open'
  )
on conflict (id) do nothing;

-- Phase 5: Fictional Grant Claim & Source Evidence
insert into public.grant_evidence (
  id, grant_id, organisation_id, claim_text, source_reference
)
values
  (
    '90000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Fictional sample claim: Youth hub served 140 after-school participants across 2025.',
    'FY2025 Program Register Table B (Fictional)'
  )
on conflict (id) do nothing;

-- Phase 6: Fictional Draft CMS Resource Post (remains unpublished draft on /portal/settings)
insert into public.posts (
  id,
  slug,
  title,
  summary,
  category,
  kind,
  reading_time,
  guide_document_note,
  body_markdown,
  published
)
values
  (
    '70000000-0000-4000-8000-000000000099',
    'fictional-audit-prep-binder-draft',
    'Draft Template: Annual Audit Preparation Checklist',
    'Unpublished sample draft showing how Tolione GS staff prepare audit-ready nonprofit folders in the Resources CMS.',
    'Governance',
    'Guide',
    '5 min read',
    '[ADD DOWNLOADABLE GUIDE PDF: AUDIT PREP CHECKLIST]',
    E'## Pre-audit binder structure\n\nThis draft template demonstrates editing and publishing workflow inside /portal/settings without exposing unfinished copy on the public /resources page.',
    false
  )
on conflict (slug) do nothing;
