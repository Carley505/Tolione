-- Keep public schema free of executable SECURITY DEFINER RPCs; participant display labels are
-- resolved strictly server-side after caller org access is verified under RLS.
drop function if exists public.list_org_participant_labels(uuid);
