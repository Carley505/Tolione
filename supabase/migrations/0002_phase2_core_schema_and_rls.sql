-- Phase 2: Core Schema, Role Helpers, Separate Admin Tables & Deny-by-Default RLS
-- Brief §6, §8, §9: UUIDs, UTC timestamps, foreign keys, soft deletion,
-- integer minor units + currency codes, separate admin-only contractor/notes tables,
-- immediate offboarding revocation, and mandatory aal2 MFA for admin/staff.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ============================================================================
-- 1. Core Identity, Organisation & Role Tables
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null check (role in ('admin', 'staff', 'contractor', 'client')),
  timezone text not null default 'UTC',
  is_active boolean not null default true,
  offboarded_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists profiles_role_active_idx
  on public.profiles (role, is_active)
  where deleted_at is null and offboarded_at is null;

create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null,
  timezone text not null default 'UTC',
  fiscal_year_end text,
  services text[] not null default '{}',
  onboarding_checklist jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('onboarding', 'active', 'paused', 'archived')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.organisation_admin_notes (
  organisation_id uuid primary key references public.organisations(id) on delete cascade,
  internal_notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  title text,
  is_primary boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists contacts_organisation_id_idx
  on public.contacts (organisation_id)
  where deleted_at is null;

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  membership_role text not null default 'client_member',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  unique (profile_id, organisation_id)
);

create index if not exists memberships_profile_org_idx
  on public.memberships (profile_id, organisation_id)
  where is_active = true and deleted_at is null;

create table if not exists public.contractors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  primary_track text not null check (primary_track in ('grants', 'bookkeeping', 'management', 'multi_discipline')),
  skills text[] not null default '{}',
  availability text not null default '',
  agreement_signed boolean not null default false,
  confidentiality_signed boolean not null default false,
  status text not null default 'invited' check (status in ('invited', 'onboarding', 'active', 'offboarded')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

-- Separate admin-only table for contractor rates and confidential mentoring/performance notes (Brief §8)
create table if not exists public.contractor_admin_records (
  contractor_id uuid primary key references public.contractors(id) on delete cascade,
  hourly_rate_minor bigint check (hourly_rate_minor is null or hourly_rate_minor >= 0),
  currency_code text check (currency_code is null or currency_code in ('USD', 'CAD', 'KES')),
  internal_notes text not null default '',
  mentoring_notes text not null default '',
  performance_notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  assignment_role text not null check (assignment_role in ('staff', 'contractor', 'reviewer')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  unique (profile_id, organisation_id, assignment_role)
);

create index if not exists assignments_profile_org_idx
  on public.assignments (profile_id, organisation_id)
  where is_active = true and deleted_at is null;

-- ============================================================================
-- 2. Engagements, Tasks, Documents, Grants, Time, Billing, Comms, Audit
-- ============================================================================

create table if not exists public.engagements (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  title text not null,
  service_pillar text not null check (service_pillar in ('books', 'grants', 'management')),
  engagement_model text not null check (engagement_model in ('retainer', 'project', 'hourly')),
  status text not null default 'active' check (status in ('draft', 'active', 'paused', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists engagements_organisation_id_idx
  on public.engagements (organisation_id)
  where deleted_at is null;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid references public.engagements(id) on delete set null,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  title text not null,
  description text not null default '',
  assignee_id uuid references public.profiles(id) on delete set null,
  backup_assignee_id uuid references public.profiles(id) on delete set null,
  reviewer_id uuid references public.profiles(id) on delete set null,
  due_at timestamptz,
  recurrence_rule text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'in_review', 'done', 'blocked')),
  visibility text not null default 'internal' check (visibility in ('internal', 'client_shared')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists tasks_org_assignee_idx
  on public.tasks (organisation_id, assignee_id, due_at)
  where deleted_at is null;

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  folder_path text not null default '/',
  title text not null,
  storage_path text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size >= 0),
  version integer not null default 1 check (version >= 1),
  visibility text not null default 'staff_and_assigned' check (visibility in ('admin_only', 'staff_and_assigned', 'client_shared')),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists documents_org_visibility_idx
  on public.documents (organisation_id, visibility)
  where deleted_at is null;

create table if not exists public.document_requests (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  title text not null,
  instructions text not null default '',
  requested_by uuid references public.profiles(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  due_at timestamptz,
  status text not null default 'open' check (status in ('open', 'submitted', 'approved', 'closed')),
  fulfilled_document_id uuid references public.documents(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists document_requests_org_idx
  on public.document_requests (organisation_id, status)
  where deleted_at is null;

create table if not exists public.grants (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  funder_name text not null,
  opportunity_title text not null,
  amount_minor bigint check (amount_minor is null or amount_minor >= 0),
  currency_code text not null default 'USD' check (currency_code in ('USD', 'CAD', 'KES')),
  deadline_at timestamptz,
  eligibility_checklist jsonb not null default '[]'::jsonb,
  risk_flags jsonb not null default '[]'::jsonb,
  stage text not null default 'research' check (stage in ('research', 'eligibility', 'drafting', 'review', 'submitted', 'awarded', 'declined')),
  next_report_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists grants_org_stage_idx
  on public.grants (organisation_id, stage, deadline_at)
  where deleted_at is null;

create table if not exists public.grant_evidence (
  id uuid primary key default gen_random_uuid(),
  grant_id uuid not null references public.grants(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  claim_text text not null,
  source_reference text not null default '',
  document_id uuid references public.documents(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists grant_evidence_grant_org_idx
  on public.grant_evidence (grant_id, organisation_id)
  where deleted_at is null;

create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  contractor_profile_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  work_date date not null,
  duration_minutes integer not null check (duration_minutes > 0 and duration_minutes <= 1440),
  notes text not null default '',
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists time_entries_contractor_org_idx
  on public.time_entries (contractor_profile_id, organisation_id, work_date desc)
  where deleted_at is null;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  invoice_number text not null unique,
  currency_code text not null check (currency_code in ('USD', 'CAD', 'KES')),
  subtotal_minor bigint not null default 0 check (subtotal_minor >= 0),
  total_minor bigint not null default 0 check (total_minor >= 0),
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'overdue', 'void')),
  issued_at timestamptz,
  due_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists invoices_org_status_idx
  on public.invoices (organisation_id, status)
  where deleted_at is null;

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity_hundredths integer not null default 100 check (quantity_hundredths > 0),
  unit_amount_minor bigint not null check (unit_amount_minor >= 0),
  line_total_minor bigint not null check (line_total_minor >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists invoice_items_invoice_id_idx
  on public.invoice_items (invoice_id)
  where deleted_at is null;

-- No bank account, card, or government ID columns stored in v1 (Brief §9)
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  contractor_profile_id uuid not null references public.profiles(id) on delete cascade,
  currency_code text not null check (currency_code in ('USD', 'CAD', 'KES')),
  amount_minor bigint not null check (amount_minor >= 0),
  period_start date,
  period_end date,
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'cancelled')),
  paid_at timestamptz,
  reference_note text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists payouts_contractor_idx
  on public.payouts (contractor_profile_id, status)
  where deleted_at is null;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  entity_type text not null check (entity_type in ('task', 'grant', 'document_request', 'engagement')),
  entity_id uuid not null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  visibility text not null default 'internal' check (visibility in ('internal', 'client_shared')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists comments_entity_idx
  on public.comments (organisation_id, entity_type, entity_id)
  where deleted_at is null;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  target_path text not null,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists notifications_recipient_idx
  on public.notifications (recipient_id, read_at, created_at desc)
  where deleted_at is null;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  category text not null check (category in ('Grants', 'Bookkeeping', 'Governance')),
  kind text not null check (kind in ('Article', 'Guide')),
  body_markdown text not null,
  published boolean not null default false,
  published_at timestamptz,
  author_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists posts_published_idx
  on public.posts (published, published_at desc)
  where deleted_at is null;

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists audit_log_created_idx
  on public.audit_log (created_at desc);

-- ============================================================================
-- 3. Private Authorization & Timestamp Trigger Helpers
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function private.current_active_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
    and p.offboarded_at is null
    and p.deleted_at is null;
$$;

create or replace function private.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select private.current_active_role()) is null then false
    when (select private.current_active_role()) in ('admin', 'staff')
      then coalesce((select auth.jwt()->>'aal'), 'aal1') = 'aal2'
    else true
  end;
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_active_role()) = 'admin'
     and (select private.mfa_satisfied());
$$;

create or replace function private.has_org_assignment(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.profiles p on p.id = a.profile_id
    where a.profile_id = (select auth.uid())
      and a.organisation_id = target_org_id
      and a.is_active = true
      and a.deleted_at is null
      and p.is_active = true
      and p.offboarded_at is null
      and p.deleted_at is null
  );
$$;

create or replace function private.is_staff_for_org(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_active_role()) = 'staff'
     and (select private.mfa_satisfied())
     and (select private.has_org_assignment(target_org_id));
$$;

create or replace function private.has_org_membership(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_active_role()) = 'client'
     and exists (
       select 1
       from public.memberships m
       where m.profile_id = (select auth.uid())
         and m.organisation_id = target_org_id
         and m.is_active = true
         and m.deleted_at is null
     );
$$;

create or replace function private.is_contractor_for_org(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_active_role()) = 'contractor'
     and exists (
       select 1
       from public.contractors c
       where c.profile_id = (select auth.uid())
         and c.status <> 'offboarded'
         and c.deleted_at is null
     )
     and (
       (select private.has_org_assignment(target_org_id))
       or exists (
         select 1
         from public.tasks t
         where t.organisation_id = target_org_id
           and t.deleted_at is null
           and (
             t.assignee_id = (select auth.uid())
             or t.backup_assignee_id = (select auth.uid())
             or t.reviewer_id = (select auth.uid())
           )
       )
     );
$$;

create or replace function private.is_task_participant(target_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_active_role()) = 'contractor'
     and exists (
       select 1
       from public.tasks t
       where t.id = target_task_id
         and t.deleted_at is null
         and (
           t.assignee_id = (select auth.uid())
           or t.backup_assignee_id = (select auth.uid())
           or t.reviewer_id = (select auth.uid())
         )
     );
$$;

grant execute on function
  private.current_active_role(),
  private.mfa_satisfied(),
  private.is_admin(),
  private.has_org_assignment(uuid),
  private.is_staff_for_org(uuid),
  private.has_org_membership(uuid),
  private.is_contractor_for_org(uuid),
  private.is_task_participant(uuid)
to authenticated;

-- Attach updated_at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'leads', 'contractor_applications', 'profiles', 'organisations',
    'organisation_admin_notes', 'contacts', 'memberships', 'contractors',
    'contractor_admin_records', 'assignments', 'engagements', 'tasks',
    'documents', 'document_requests', 'grants', 'grant_evidence',
    'time_entries', 'invoices', 'invoice_items', 'payouts', 'comments',
    'notifications', 'posts'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I;', tbl);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at();',
      tbl
    );
  end loop;
end $$;

-- ============================================================================
-- 4. Enable RLS & Apply Restrictive Baseline + Role Policies
-- ============================================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'organisations', 'organisation_admin_notes', 'contacts',
    'memberships', 'contractors', 'contractor_admin_records', 'assignments',
    'engagements', 'tasks', 'documents', 'document_requests', 'grants',
    'grant_evidence', 'time_entries', 'invoices', 'invoice_items', 'payouts',
    'comments', 'notifications', 'posts', 'audit_log'
  ]
  loop
    execute format('alter table public.%I enable row level security;', tbl);
  end loop;
end $$;

-- Restrictive guard across portal tables: active non-offboarded user + aal2 MFA for admin/staff
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'leads', 'contractor_applications', 'profiles', 'organisations',
    'organisation_admin_notes', 'contacts', 'memberships', 'contractors',
    'contractor_admin_records', 'assignments', 'engagements', 'tasks',
    'documents', 'document_requests', 'grants', 'grant_evidence',
    'time_entries', 'invoices', 'invoice_items', 'payouts', 'comments',
    'notifications', 'audit_log'
  ]
  loop
    execute format('drop policy if exists "Require active profile and admin/staff MFA" on public.%I;', tbl);
    execute format(
      'create policy "Require active profile and admin/staff MFA" on public.%I as restrictive to authenticated using ((select private.mfa_satisfied()));',
      tbl
    );
  end loop;
end $$;

-- leads & contractor_applications (admin only with aal2)
create policy "Admin manages leads"
  on public.leads for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Admin manages contractor applications"
  on public.contractor_applications for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- profiles
create policy "Admin manages all profiles"
  on public.profiles for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Users view own active profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) and deleted_at is null);

create policy "Users update own profile safe fields"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and deleted_at is null)
  with check (
    id = (select auth.uid())
    and role = (select private.current_active_role())
    and is_active = true
    and offboarded_at is null
  );

-- organisations & organisation_admin_notes
create policy "Admin manages organisations"
  on public.organisations for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff views assigned organisations"
  on public.organisations for select to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(id)));

create policy "Client views own organisation"
  on public.organisations for select to authenticated
  using (deleted_at is null and (select private.has_org_membership(id)));

create policy "Contractor views assigned organisations"
  on public.organisations for select to authenticated
  using (deleted_at is null and (select private.is_contractor_for_org(id)));

create policy "Admin and assigned staff manage organisation admin notes"
  on public.organisation_admin_notes for all to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

-- contacts
create policy "Admin manages contacts"
  on public.contacts for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff views assigned org contacts"
  on public.contacts for select to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)));

create policy "Client views own org contacts"
  on public.contacts for select to authenticated
  using (deleted_at is null and (select private.has_org_membership(organisation_id)));

-- memberships
create policy "Admin manages memberships"
  on public.memberships for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Users view own memberships"
  on public.memberships for select to authenticated
  using (profile_id = (select auth.uid()) and is_active = true and deleted_at is null);

-- contractors & separate contractor_admin_records
create policy "Admin manages contractors"
  on public.contractors for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Contractor views own contractor profile"
  on public.contractors for select to authenticated
  using (profile_id = (select auth.uid()) and status <> 'offboarded' and deleted_at is null);

create policy "Staff views contractors assigned to shared orgs"
  on public.contractors for select to authenticated
  using (
    deleted_at is null
    and (select private.current_active_role()) = 'staff'
    and exists (
      select 1
      from public.assignments staff_a
      join public.assignments ctr_a on ctr_a.organisation_id = staff_a.organisation_id
      where staff_a.profile_id = (select auth.uid())
        and staff_a.is_active = true
        and staff_a.deleted_at is null
        and ctr_a.profile_id = contractors.profile_id
        and ctr_a.is_active = true
        and ctr_a.deleted_at is null
    )
  );

-- Strictly admin-only contractor rates & confidential notes
create policy "Admin only manages contractor admin records"
  on public.contractor_admin_records for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- assignments
create policy "Admin manages assignments"
  on public.assignments for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Users view own active assignments"
  on public.assignments for select to authenticated
  using (profile_id = (select auth.uid()) and is_active = true and deleted_at is null);

-- engagements
create policy "Admin manages engagements"
  on public.engagements for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages assigned org engagements"
  on public.engagements for all to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Client views own org engagements"
  on public.engagements for select to authenticated
  using (deleted_at is null and (select private.has_org_membership(organisation_id)));

create policy "Contractor views assigned org engagements"
  on public.engagements for select to authenticated
  using (deleted_at is null and (select private.is_contractor_for_org(organisation_id)));

-- tasks
create policy "Admin manages tasks"
  on public.tasks for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages assigned org tasks"
  on public.tasks for all to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Contractor views assigned tasks"
  on public.tasks for select to authenticated
  using (deleted_at is null and (select private.is_task_participant(id)));

create policy "Contractor updates assigned task status"
  on public.tasks for update to authenticated
  using (deleted_at is null and (select private.is_task_participant(id)))
  with check (deleted_at is null and (select private.is_task_participant(id)));

create policy "Client views shared org tasks"
  on public.tasks for select to authenticated
  using (
    deleted_at is null
    and visibility = 'client_shared'
    and (select private.has_org_membership(organisation_id))
  );

-- documents
create policy "Admin manages documents"
  on public.documents for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages non-admin documents on assigned orgs"
  on public.documents for all to authenticated
  using (
    deleted_at is null
    and visibility <> 'admin_only'
    and (select private.is_staff_for_org(organisation_id))
  )
  with check (
    visibility <> 'admin_only'
    and (select private.is_staff_for_org(organisation_id))
  );

create policy "Contractor views shared/assigned documents on assigned orgs"
  on public.documents for select to authenticated
  using (
    deleted_at is null
    and visibility in ('staff_and_assigned', 'client_shared')
    and (select private.is_contractor_for_org(organisation_id))
  );

create policy "Client views client-shared org documents"
  on public.documents for select to authenticated
  using (
    deleted_at is null
    and visibility = 'client_shared'
    and (select private.has_org_membership(organisation_id))
  );

create policy "Client uploads client-shared documents to own org"
  on public.documents for insert to authenticated
  with check (
    visibility = 'client_shared'
    and uploaded_by = (select auth.uid())
    and (select private.has_org_membership(organisation_id))
  );

-- document_requests
create policy "Admin manages document requests"
  on public.document_requests for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages assigned org document requests"
  on public.document_requests for all to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Client views and fulfills own org document requests"
  on public.document_requests for select to authenticated
  using (deleted_at is null and (select private.has_org_membership(organisation_id)));

create policy "Client updates own org document requests"
  on public.document_requests for update to authenticated
  using (deleted_at is null and (select private.has_org_membership(organisation_id)))
  with check ((select private.has_org_membership(organisation_id)));

-- grants & grant_evidence
create policy "Admin manages grants"
  on public.grants for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages assigned org grants"
  on public.grants for all to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Contractor views assigned org grants"
  on public.grants for select to authenticated
  using (deleted_at is null and (select private.is_contractor_for_org(organisation_id)));

create policy "Client views own org grants"
  on public.grants for select to authenticated
  using (deleted_at is null and (select private.has_org_membership(organisation_id)));

create policy "Admin manages grant evidence"
  on public.grant_evidence for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages assigned org grant evidence"
  on public.grant_evidence for all to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Contractor views assigned org grant evidence"
  on public.grant_evidence for select to authenticated
  using (deleted_at is null and (select private.is_contractor_for_org(organisation_id)));

create policy "Client views own org grant evidence"
  on public.grant_evidence for select to authenticated
  using (deleted_at is null and (select private.has_org_membership(organisation_id)));

-- time_entries
create policy "Admin manages time entries"
  on public.time_entries for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff reviews assigned org time entries"
  on public.time_entries for select to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)));

create policy "Staff approves or rejects assigned org time entries"
  on public.time_entries for update to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Contractor manages own time entries"
  on public.time_entries for select to authenticated
  using (
    deleted_at is null
    and contractor_profile_id = (select auth.uid())
    and (select private.current_active_role()) = 'contractor'
  );

create policy "Contractor inserts own time entries on assigned org"
  on public.time_entries for insert to authenticated
  with check (
    contractor_profile_id = (select auth.uid())
    and (select private.is_contractor_for_org(organisation_id))
    and status in ('draft', 'submitted')
  );

create policy "Contractor updates own unapproved time entries"
  on public.time_entries for update to authenticated
  using (
    deleted_at is null
    and contractor_profile_id = (select auth.uid())
    and status in ('draft', 'rejected')
  )
  with check (
    contractor_profile_id = (select auth.uid())
    and (select private.is_contractor_for_org(organisation_id))
    and status in ('draft', 'submitted')
  );

-- invoices & invoice_items
create policy "Admin manages invoices"
  on public.invoices for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Client views own org sent or paid invoices"
  on public.invoices for select to authenticated
  using (
    deleted_at is null
    and status <> 'draft'
    and (select private.has_org_membership(organisation_id))
  );

create policy "Admin manages invoice items"
  on public.invoice_items for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Client views own org invoice items"
  on public.invoice_items for select to authenticated
  using (
    deleted_at is null
    and exists (
      select 1
      from public.invoices inv
      where inv.id = invoice_items.invoice_id
        and inv.deleted_at is null
        and inv.status <> 'draft'
        and (select private.has_org_membership(inv.organisation_id))
    )
  );

-- payouts
create policy "Admin manages payouts"
  on public.payouts for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Contractor views own payout status"
  on public.payouts for select to authenticated
  using (
    deleted_at is null
    and contractor_profile_id = (select auth.uid())
    and (select private.current_active_role()) = 'contractor'
  );

-- comments
create policy "Admin manages comments"
  on public.comments for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Staff manages assigned org comments"
  on public.comments for all to authenticated
  using (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  with check ((select private.is_staff_for_org(organisation_id)));

create policy "Contractor reads and adds internal or shared comments on assigned orgs"
  on public.comments for select to authenticated
  using (deleted_at is null and (select private.is_contractor_for_org(organisation_id)));

create policy "Contractor posts comments on assigned orgs"
  on public.comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select private.is_contractor_for_org(organisation_id))
  );

create policy "Client reads shared comments on own org"
  on public.comments for select to authenticated
  using (
    deleted_at is null
    and visibility = 'client_shared'
    and (select private.has_org_membership(organisation_id))
  );

create policy "Client posts shared comments on own org"
  on public.comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and visibility = 'client_shared'
    and (select private.has_org_membership(organisation_id))
  );

-- notifications
create policy "Users manage own notifications"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()) and deleted_at is null);

create policy "Users mark own notifications read"
  on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()) and deleted_at is null)
  with check (recipient_id = (select auth.uid()));

create policy "Admin manages all notifications"
  on public.notifications for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- posts (published readable publicly; draft & writes admin only with aal2)
create policy "Public reads published posts"
  on public.posts for select to anon, authenticated
  using (published = true and deleted_at is null);

create policy "Admin manages all posts"
  on public.posts for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- audit_log (append-only, readable only by admin with aal2)
create policy "Admin reads audit log"
  on public.audit_log for select to authenticated
  using ((select private.is_admin()));

create policy "Authenticated users insert own audit entries"
  on public.audit_log for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and (select private.mfa_satisfied())
  );
