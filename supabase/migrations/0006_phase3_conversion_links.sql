-- Phase 3: Lead-to-Client & Contractor Application Conversion Links + Staff Checklist Updates
-- Adds traceable conversion foreign keys (with covering indexes) and lets assigned staff (aal2)
-- update non-deleted assigned organisations (e.g. onboarding checklist) without soft-delete rights.

alter table public.leads
  add column if not exists converted_organisation_id uuid references public.organisations(id) on delete set null,
  add column if not exists converted_at timestamptz;

create index if not exists leads_converted_organisation_id_idx
  on public.leads (converted_organisation_id)
  where deleted_at is null;

alter table public.contractor_applications
  add column if not exists converted_contractor_id uuid references public.contractors(id) on delete set null,
  add column if not exists converted_at timestamptz;

create index if not exists contractor_applications_converted_contractor_id_idx
  on public.contractor_applications (converted_contractor_id)
  where deleted_at is null;

drop policy if exists "Organisations update policy" on public.organisations;
create policy "Organisations update policy"
  on public.organisations for update to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(id)))
  )
  with check (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(id)))
  );
