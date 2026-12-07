-- Phase 5: Grants Ownership/Tracking, Time Review & Payout Links, and Invoice Remittance Notes

alter table public.grants
  add column if not exists lead_writer_id uuid references public.profiles(id) on delete set null,
  add column if not exists program_notes text not null default '',
  add column if not exists submission_reference text not null default '',
  add column if not exists submitted_at timestamptz,
  add column if not exists decision_at timestamptz;

create index if not exists grants_lead_writer_id_idx
  on public.grants (lead_writer_id);

create index if not exists grants_next_report_idx
  on public.grants (organisation_id, next_report_at)
  where deleted_at is null and next_report_at is not null;

alter table public.time_entries
  add column if not exists review_notes text not null default '',
  add column if not exists submitted_at timestamptz,
  add column if not exists payout_id uuid references public.payouts(id) on delete set null;

create index if not exists time_entries_payout_id_idx
  on public.time_entries (payout_id);

create index if not exists time_entries_status_idx
  on public.time_entries (status, organisation_id, work_date desc)
  where deleted_at is null;

alter table public.invoices
  add column if not exists notes text not null default '',
  add column if not exists payment_reference text not null default '';

create index if not exists invoices_due_status_idx
  on public.invoices (organisation_id, status, due_at)
  where deleted_at is null;
