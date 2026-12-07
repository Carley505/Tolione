-- Phase 2: Private Storage Bucket & Append-Only Audit Protection
-- Brief §7.7, §9: Private storage with visibility controls, file size/MIME limits,
-- and strictly append-only audit_log.

-- 1. Enforce append-only immutability on public.audit_log
create or replace function private.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only and cannot be updated or deleted';
end;
$$;

drop trigger if exists prevent_audit_log_update on public.audit_log;
create trigger prevent_audit_log_update
  before update on public.audit_log
  for each row execute function private.prevent_audit_log_mutation();

drop trigger if exists prevent_audit_log_delete on public.audit_log;
create trigger prevent_audit_log_delete
  before delete on public.audit_log
  for each row execute function private.prevent_audit_log_mutation();

-- 2. Private storage bucket for client documents (25 MiB limit, allowlisted MIME types)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-documents',
  'client-documents',
  false,
  26214400,
  array[
    'application/pdf',
    'text/csv',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Helper checking if an authenticated caller can read/write a storage object path
-- Objects are keyed as "<organisation_uuid>/<document_or_filename>".
create or replace function private.can_read_storage_object(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  first_segment text;
  org_uuid uuid;
  user_role text;
begin
  user_role := private.current_active_role();
  if user_role is null or not private.mfa_satisfied() then
    return false;
  end if;

  if user_role = 'admin' then
    return true;
  end if;

  first_segment := split_part(object_name, '/', 1);
  if first_segment !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  org_uuid := first_segment::uuid;

  return exists (
    select 1
    from public.documents d
    where d.organisation_id = org_uuid
      and d.storage_path = object_name
      and d.deleted_at is null
      and (
        (user_role = 'staff' and d.visibility <> 'admin_only' and private.is_staff_for_org(org_uuid))
        or (user_role = 'contractor' and d.visibility in ('staff_and_assigned', 'client_shared') and private.is_contractor_for_org(org_uuid))
        or (user_role = 'client' and d.visibility = 'client_shared' and private.has_org_membership(org_uuid))
      )
  );
end;
$$;

create or replace function private.can_upload_storage_object(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  first_segment text;
  org_uuid uuid;
  user_role text;
begin
  user_role := private.current_active_role();
  if user_role is null or not private.mfa_satisfied() then
    return false;
  end if;

  if user_role = 'admin' then
    return true;
  end if;

  first_segment := split_part(object_name, '/', 1);
  if first_segment !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  org_uuid := first_segment::uuid;

  return (
    (user_role = 'staff' and private.is_staff_for_org(org_uuid))
    or (user_role = 'client' and private.has_org_membership(org_uuid))
  );
end;
$$;

grant execute on function
  private.can_read_storage_object(text),
  private.can_upload_storage_object(text)
to authenticated;

-- RLS policies on storage.objects for client-documents bucket
drop policy if exists "Authenticated portal users read allowed client documents" on storage.objects;
create policy "Authenticated portal users read allowed client documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'client-documents'
    and (select private.can_read_storage_object(name))
  );

drop policy if exists "Authorized portal users upload client documents" on storage.objects;
create policy "Authorized portal users upload client documents"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'client-documents'
    and (select private.can_upload_storage_object(name))
  );

drop policy if exists "Admin updates client documents" on storage.objects;
create policy "Admin updates client documents"
  on storage.objects for update to authenticated
  using (bucket_id = 'client-documents' and (select private.is_admin()))
  with check (bucket_id = 'client-documents' and (select private.is_admin()));

drop policy if exists "Admin deletes client documents" on storage.objects;
create policy "Admin deletes client documents"
  on storage.objects for delete to authenticated
  using (bucket_id = 'client-documents' and (select private.is_admin()));
