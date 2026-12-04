-- Phase 1: Public Website Lead & Contractor Application Tables
-- Security principle (Brief §9): RLS enabled, deny-all by default for anon/authenticated.
-- Public website forms submit exclusively through server-only Next.js Route Handlers.

create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organisation_name text not null,
  contact_name text not null,
  email text not null,
  phone text,
  country text not null,
  timezone text,
  organisation_type text not null,
  services_interested text[] not null default '{}',
  message text not null,
  stage text not null default 'new' check (stage in ('new', 'contacted', 'proposal', 'won', 'lost')),
  source text not null default 'website_contact',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists leads_stage_created_at_idx
  on public.leads (stage, created_at desc)
  where deleted_at is null;

alter table public.leads enable row level security;

create table if not exists public.contractor_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  country text not null,
  timezone text,
  primary_track text not null check (primary_track in ('grants', 'bookkeeping', 'management', 'multi_discipline')),
  years_experience text,
  skills text[] not null default '{}',
  availability text not null,
  portfolio_url text,
  cover_note text not null,
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'interview', 'accepted', 'declined')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

create index if not exists contractor_applications_status_created_at_idx
  on public.contractor_applications (status, created_at desc)
  where deleted_at is null;

alter table public.contractor_applications enable row level security;
