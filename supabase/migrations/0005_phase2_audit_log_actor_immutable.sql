-- Phase 2: Keep audit_log.actor_id immutable across auth user/profile deletion
-- Removing the ON DELETE SET NULL FK avoids cascading UPDATEs into the
-- append-only audit_log triggers when test or offboarded accounts are purged.

alter table public.audit_log
  drop constraint if exists audit_log_actor_id_fkey;
