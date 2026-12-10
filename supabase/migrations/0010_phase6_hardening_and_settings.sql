-- Phase 6: Durable Rate Limiting, Resources CMS Columns/Seed, and Privacy Erasure Columns

create table if not exists public.api_rate_limits (
  bucket_key text primary key,
  hit_timestamps bigint[] not null default '{}',
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.api_rate_limits enable row level security;

revoke all on table public.api_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.api_rate_limits to service_role;

drop policy if exists "Deny direct public rate limit access" on public.api_rate_limits;
create policy "Deny direct public rate limit access"
  on public.api_rate_limits for all to anon, authenticated
  using (false)
  with check (false);

drop trigger if exists set_updated_at on public.api_rate_limits;
create trigger set_updated_at
  before update on public.api_rate_limits
  for each row execute function private.set_updated_at();

alter table public.posts
  add column if not exists reading_time text not null default '4 min read',
  add column if not exists guide_document_note text not null default '';

alter table public.leads
  add column if not exists anonymized_at timestamptz;

alter table public.contractor_applications
  add column if not exists anonymized_at timestamptz;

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
  published,
  published_at
)
values
  (
    '70000000-0000-4000-8000-000000000001',
    'grant-readiness-before-you-write',
    'Grant Readiness: Five Operational Checks Before You Draft',
    'Why strong proposals start with aligned budgets, current registrations, and clear source documentation rather than rushing a deadline.',
    'Grants',
    'Article',
    '4 min read',
    '',
    E'## Start with eligibility and evidence, not prose\n\nMany community organisations spend days drafting a compelling narrative only to discover an eligibility mismatch or a gap between their program budget and their accounting records.\n\nBefore drafting any letter of inquiry or full proposal, verify that your mission alignment, geographic scope, registrations, and financial statements support every claim you plan to make.\n\n- Confirm funder geographic, entity-type, and budget-size eligibility rules.\n- Check active registration status (such as federal, state, provincial, or chapter registrations).\n- Ensure program cost estimates match current chart-of-accounts categories.\n- Gather verifiable program records for every outcome or reach statement.\n\n## Keep books and proposals connected\n\nWhen grant writers and bookkeepers work in separate silos, restricted grant tracking and post-award reporting become stressful. Keeping budgets, indirect cost allocations, and accounting codes aligned from day one protects both credibility and compliance.',
    true,
    '2026-12-01T00:00:00.000Z'
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    'restricted-fund-tracking-basics',
    'Restricted Fund Tracking Basics for Small Nonprofits',
    'Practical habits for separating restricted grant dollars from unrestricted operating funds so board and funder reports always reconcile.',
    'Bookkeeping',
    'Guide',
    '5 min read',
    '[ADD DOWNLOADABLE GUIDE PDF: RESTRICTED FUND TRACKING]',
    E'## Why commingled cash creates confusion\n\nA healthy overall bank balance can hide a tight unrestricted cash position when restricted grant funds are mixed into general reporting. Funders expect accurate tracking of how restricted awards are spent against approved budget lines.\n\n## Core structure in cloud bookkeeping\n\nUsing classes, projects, or dedicated tracking tags inside your accounting system lets you produce fund-level profit-and-loss statements alongside your organisation-wide reports.\n\n- Record each restricted award against a distinct fund or project tag.\n- Tie every expense back to an approved source receipt or payroll allocation.\n- Reconcile bank accounts monthly and review unspent restricted balances.\n- Maintain an organised audit-preparation folder throughout the year.',
    true,
    '2026-12-01T00:00:00.000Z'
  ),
  (
    '70000000-0000-4000-8000-000000000003',
    'calm-month-end-and-board-reporting',
    'Building a Calm Month-End Close and Board Reporting Cycle',
    'A repeatable monthly checklist that brings together bank reconciliations, grant deadlines, and clear board financial updates.',
    'Governance',
    'Guide',
    '4 min read',
    '[ADD DOWNLOADABLE GUIDE PDF: MONTH-END CHECKLIST]',
    E'## Replace deadline heroics with a shared calendar\n\nBoard meetings, funder reports, and monthly closes rarely arrive as surprises—yet without a unified calendar, teams end up scrambling every month.\n\nCombining finance close milestones and grant reporting dates into one predictable cycle keeps leadership informed and flags risks early.\n\n- Week 1: Gather bank statements, receipts, and payroll summaries.\n- Week 2: Complete reconciliations and restricted fund allocations.\n- Week 3: Review grant submission and post-award reporting calendar.\n- Week 4: Deliver plain-language financial and pipeline updates to leadership.',
    true,
    '2026-12-01T00:00:00.000Z'
  )
on conflict (slug) do nothing;
