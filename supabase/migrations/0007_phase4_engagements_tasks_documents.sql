-- Phase 4: Engagements, Templates, Recurring Tasks, Versioned Documents, and Safe Participant Labels

create table if not exists public.engagement_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  service_pillar text not null check (service_pillar in ('books', 'grants', 'management')),
  default_model text not null check (default_model in ('retainer', 'project', 'hourly')),
  description text not null default '',
  task_blueprints jsonb not null default '[]'::jsonb,
  is_system boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists engagement_templates_created_by_idx
  on public.engagement_templates (created_by)
  where created_by is not null;

drop trigger if exists set_updated_at on public.engagement_templates;
create trigger set_updated_at
  before update on public.engagement_templates
  for each row execute function private.set_updated_at();

alter table public.engagement_templates enable row level security;

drop policy if exists "Require active profile and admin/staff MFA" on public.engagement_templates;
create policy "Require active profile and admin/staff MFA"
  on public.engagement_templates as restrictive to authenticated
  using ((select private.mfa_satisfied()));

drop policy if exists "Engagement templates select policy" on public.engagement_templates;
create policy "Engagement templates select policy"
  on public.engagement_templates for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (select private.current_active_role()) = 'staff'
      and (select private.mfa_satisfied())
    )
  );

drop policy if exists "Engagement templates insert policy" on public.engagement_templates;
create policy "Engagement templates insert policy"
  on public.engagement_templates for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "Engagement templates update policy" on public.engagement_templates;
create policy "Engagement templates update policy"
  on public.engagement_templates for update to authenticated
  using ((select private.is_admin()) and is_system = false)
  with check ((select private.is_admin()) and is_system = false);

drop policy if exists "Engagement templates delete policy" on public.engagement_templates;
create policy "Engagement templates delete policy"
  on public.engagement_templates for delete to authenticated
  using ((select private.is_admin()) and is_system = false);

insert into public.engagement_templates (
  id,
  name,
  service_pillar,
  default_model,
  description,
  task_blueprints,
  is_system
)
values
  (
    '00000000-0000-4000-8000-000000000401',
    'Monthly Close',
    'books',
    'retainer',
    'Standard monthly bookkeeping, bank reconciliation, restricted fund tracking, and client reporting cycle.',
    '[
      {"title": "Collect bank & card statements", "description": "Verify statement PDFs and merchant exports are uploaded to the client vault.", "offsetDays": 3, "recurrenceRule": "monthly", "visibility": "client_shared"},
      {"title": "Code transactions & restricted funds", "description": "Categorize expenses/income by fund and verify source receipts.", "offsetDays": 6, "recurrenceRule": "monthly", "visibility": "internal"},
      {"title": "Complete bank reconciliations & lead review", "description": "Reconcile all cash accounts and submit for reviewer sign-off.", "offsetDays": 9, "recurrenceRule": "monthly", "visibility": "internal"},
      {"title": "Publish monthly financial report pack", "description": "Share reconciled trial balance, income statement, and fund summary with client.", "offsetDays": 12, "recurrenceRule": "monthly", "visibility": "client_shared"}
    ]'::jsonb,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000402',
    'Grant Application',
    'grants',
    'project',
    'End-to-end grant prospecting, eligibility verification, narrative/budget drafting, peer review, and submission.',
    '[
      {"title": "Verify funder eligibility & compliance checklist", "description": "Check registration status, match rules, and flag any eligibility risks early.", "offsetDays": 3, "recurrenceRule": null, "visibility": "internal"},
      {"title": "Gather supporting governing & financial documents", "description": "Confirm board list, financial statements, and registration docs in vault.", "offsetDays": 6, "recurrenceRule": null, "visibility": "client_shared"},
      {"title": "Draft grant narrative & program budget", "description": "Align narrative claims to verified data and build line-item budget.", "offsetDays": 12, "recurrenceRule": null, "visibility": "internal"},
      {"title": "Peer review & submit application packet", "description": "Complete reviewer sign-off and archive final submitted PDF with confirmation receipt.", "offsetDays": 16, "recurrenceRule": null, "visibility": "client_shared"}
    ]'::jsonb,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000403',
    'Audit Preparation',
    'management',
    'project',
    'Pre-audit schedule assembly, governance document readiness, and auditor response tracking.',
    '[
      {"title": "Confirm fiscal year-end binder & governance minutes", "description": "Collect signed board minutes, policies, and governing bylaws from client.", "offsetDays": 5, "recurrenceRule": null, "visibility": "client_shared"},
      {"title": "Prepare restricted fund & grant reconciliation schedules", "description": "Tie net assets and deferred/restricted revenue balances to source letters.", "offsetDays": 10, "recurrenceRule": null, "visibility": "internal"},
      {"title": "Compile auditor sample support & confirmations", "description": "Package invoice/payroll sample packets into shared audit folder.", "offsetDays": 15, "recurrenceRule": null, "visibility": "client_shared"},
      {"title": "Deliver closeout summary & management recommendations", "description": "Share post-audit process updates with leadership and board.", "offsetDays": 21, "recurrenceRule": null, "visibility": "client_shared"}
    ]'::jsonb,
    true
  )
on conflict (id) do update
set name = excluded.name,
    service_pillar = excluded.service_pillar,
    default_model = excluded.default_model,
    description = excluded.description,
    task_blueprints = excluded.task_blueprints,
    is_system = excluded.is_system;

alter table public.engagements
  add column if not exists template_id uuid references public.engagement_templates(id) on delete set null,
  add column if not exists notes text not null default '';

create index if not exists engagements_template_id_idx
  on public.engagements (template_id)
  where template_id is not null;

alter table public.tasks
  add column if not exists parent_task_id uuid references public.tasks(id) on delete set null,
  add column if not exists completed_at timestamptz;

alter table public.tasks
  drop constraint if exists tasks_recurrence_rule_check;

alter table public.tasks
  add constraint tasks_recurrence_rule_check
  check (recurrence_rule is null or recurrence_rule in ('weekly', 'monthly', 'quarterly'));

create index if not exists tasks_parent_task_id_idx
  on public.tasks (parent_task_id)
  where parent_task_id is not null;

create unique index if not exists tasks_parent_task_unique_idx
  on public.tasks (parent_task_id)
  where parent_task_id is not null and deleted_at is null;

alter table public.documents
  add column if not exists document_group_id uuid not null default gen_random_uuid(),
  add column if not exists version_notes text not null default '',
  add column if not exists checksum_sha256 text,
  add column if not exists scan_status text not null default 'clean'
    check (scan_status in ('pending_scan', 'clean', 'blocked'));

create index if not exists documents_group_version_idx
  on public.documents (organisation_id, document_group_id, version desc)
  where deleted_at is null;

create index if not exists audit_log_action_created_idx
  on public.audit_log (action, created_at desc);

create or replace function public.list_org_participant_labels(target_org_id uuid)
returns table (
  profile_id uuid,
  full_name text,
  participant_role text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.mfa_satisfied()) then
    return;
  end if;

  if not (
    (select private.is_admin())
    or (select private.is_staff_for_org(target_org_id))
    or (select private.is_contractor_for_org(target_org_id))
    or (select private.has_org_membership(target_org_id))
  ) then
    return;
  end if;

  return query
  select
    p.id as profile_id,
    p.full_name,
    p.role as participant_role
  from public.profiles p
  where p.is_active = true
    and p.offboarded_at is null
    and p.deleted_at is null
    and (
      p.role = 'admin'
      or exists (
        select 1
        from public.assignments a
        where a.profile_id = p.id
          and a.organisation_id = target_org_id
          and a.is_active = true
          and a.deleted_at is null
      )
      or exists (
        select 1
        from public.memberships m
        where m.profile_id = p.id
          and m.organisation_id = target_org_id
          and m.is_active = true
          and m.deleted_at is null
      )
    )
  order by p.full_name asc;
end;
$$;

revoke all on function public.list_org_participant_labels(uuid) from public;
revoke all on function public.list_org_participant_labels(uuid) from anon;
grant execute on function public.list_org_participant_labels(uuid) to authenticated;
