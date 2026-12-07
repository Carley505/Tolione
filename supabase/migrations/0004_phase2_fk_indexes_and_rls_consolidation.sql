-- Phase 2: Covering Foreign-Key Indexes & Consolidated Permissive RLS Policies
-- Resolves all 18 unindexed_foreign_keys findings and consolidates multi-role permissive policies
-- to a single policy per (role, command) while preserving exact Phase 2 access semantics.

-- ============================================================================
-- 1. Covering Indexes for Foreign Keys
-- ============================================================================

create index if not exists assignments_organisation_id_idx
  on public.assignments (organisation_id)
  where is_active = true and deleted_at is null;

create index if not exists audit_log_actor_id_idx
  on public.audit_log (actor_id);

create index if not exists comments_author_id_idx
  on public.comments (author_id)
  where deleted_at is null;

create index if not exists document_requests_assigned_to_idx
  on public.document_requests (assigned_to)
  where deleted_at is null;

create index if not exists document_requests_fulfilled_document_id_idx
  on public.document_requests (fulfilled_document_id)
  where deleted_at is null;

create index if not exists document_requests_requested_by_idx
  on public.document_requests (requested_by)
  where deleted_at is null;

create index if not exists documents_uploaded_by_idx
  on public.documents (uploaded_by)
  where deleted_at is null;

create index if not exists grant_evidence_document_id_idx
  on public.grant_evidence (document_id)
  where deleted_at is null;

create index if not exists grant_evidence_organisation_id_idx
  on public.grant_evidence (organisation_id)
  where deleted_at is null;

create index if not exists memberships_organisation_id_idx
  on public.memberships (organisation_id)
  where is_active = true and deleted_at is null;

create index if not exists posts_author_profile_id_idx
  on public.posts (author_profile_id)
  where deleted_at is null;

create index if not exists tasks_assignee_id_idx
  on public.tasks (assignee_id)
  where deleted_at is null;

create index if not exists tasks_backup_assignee_id_idx
  on public.tasks (backup_assignee_id)
  where deleted_at is null;

create index if not exists tasks_engagement_id_idx
  on public.tasks (engagement_id)
  where deleted_at is null;

create index if not exists tasks_reviewer_id_idx
  on public.tasks (reviewer_id)
  where deleted_at is null;

create index if not exists time_entries_organisation_id_idx
  on public.time_entries (organisation_id)
  where deleted_at is null;

create index if not exists time_entries_reviewed_by_idx
  on public.time_entries (reviewed_by)
  where deleted_at is null;

create index if not exists time_entries_task_id_idx
  on public.time_entries (task_id)
  where deleted_at is null;

-- ============================================================================
-- 2. Consolidate Permissive RLS Policies (One Permissive Policy per Action)
-- ============================================================================

-- profiles
drop policy if exists "Admin manages all profiles" on public.profiles;
drop policy if exists "Users view own active profile" on public.profiles;
drop policy if exists "Users update own profile safe fields" on public.profiles;

create policy "Profiles select policy"
  on public.profiles for select to authenticated
  using (
    (select private.is_admin())
    or (id = (select auth.uid()) and deleted_at is null)
  );

create policy "Profiles insert policy"
  on public.profiles for insert to authenticated
  with check ((select private.is_admin()));

create policy "Profiles update policy"
  on public.profiles for update to authenticated
  using (
    (select private.is_admin())
    or (id = (select auth.uid()) and deleted_at is null)
  )
  with check (
    (select private.is_admin())
    or (
      id = (select auth.uid())
      and role = (select private.current_active_role())
      and is_active = true
      and offboarded_at is null
    )
  );

create policy "Profiles delete policy"
  on public.profiles for delete to authenticated
  using ((select private.is_admin()));

-- organisations
drop policy if exists "Admin manages organisations" on public.organisations;
drop policy if exists "Staff views assigned organisations" on public.organisations;
drop policy if exists "Client views own organisation" on public.organisations;
drop policy if exists "Contractor views assigned organisations" on public.organisations;

create policy "Organisations select policy"
  on public.organisations for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(id))
        or (select private.has_org_membership(id))
        or (select private.is_contractor_for_org(id))
      )
    )
  );

create policy "Organisations insert policy"
  on public.organisations for insert to authenticated
  with check ((select private.is_admin()));

create policy "Organisations update policy"
  on public.organisations for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Organisations delete policy"
  on public.organisations for delete to authenticated
  using ((select private.is_admin()));

-- contacts
drop policy if exists "Admin manages contacts" on public.contacts;
drop policy if exists "Staff views assigned org contacts" on public.contacts;
drop policy if exists "Client views own org contacts" on public.contacts;

create policy "Contacts select policy"
  on public.contacts for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.has_org_membership(organisation_id))
      )
    )
  );

create policy "Contacts insert policy"
  on public.contacts for insert to authenticated
  with check ((select private.is_admin()));

create policy "Contacts update policy"
  on public.contacts for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Contacts delete policy"
  on public.contacts for delete to authenticated
  using ((select private.is_admin()));

-- memberships
drop policy if exists "Admin manages memberships" on public.memberships;
drop policy if exists "Users view own memberships" on public.memberships;

create policy "Memberships select policy"
  on public.memberships for select to authenticated
  using (
    (select private.is_admin())
    or (profile_id = (select auth.uid()) and is_active = true and deleted_at is null)
  );

create policy "Memberships insert policy"
  on public.memberships for insert to authenticated
  with check ((select private.is_admin()));

create policy "Memberships update policy"
  on public.memberships for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Memberships delete policy"
  on public.memberships for delete to authenticated
  using ((select private.is_admin()));

-- contractors
drop policy if exists "Admin manages contractors" on public.contractors;
drop policy if exists "Contractor views own contractor profile" on public.contractors;
drop policy if exists "Staff views contractors assigned to shared orgs" on public.contractors;

create policy "Contractors select policy"
  on public.contractors for select to authenticated
  using (
    (select private.is_admin())
    or (profile_id = (select auth.uid()) and status <> 'offboarded' and deleted_at is null)
    or (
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
    )
  );

create policy "Contractors insert policy"
  on public.contractors for insert to authenticated
  with check ((select private.is_admin()));

create policy "Contractors update policy"
  on public.contractors for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Contractors delete policy"
  on public.contractors for delete to authenticated
  using ((select private.is_admin()));

-- assignments
drop policy if exists "Admin manages assignments" on public.assignments;
drop policy if exists "Users view own active assignments" on public.assignments;

create policy "Assignments select policy"
  on public.assignments for select to authenticated
  using (
    (select private.is_admin())
    or (profile_id = (select auth.uid()) and is_active = true and deleted_at is null)
  );

create policy "Assignments insert policy"
  on public.assignments for insert to authenticated
  with check ((select private.is_admin()));

create policy "Assignments update policy"
  on public.assignments for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Assignments delete policy"
  on public.assignments for delete to authenticated
  using ((select private.is_admin()));

-- engagements
drop policy if exists "Admin manages engagements" on public.engagements;
drop policy if exists "Staff manages assigned org engagements" on public.engagements;
drop policy if exists "Client views own org engagements" on public.engagements;
drop policy if exists "Contractor views assigned org engagements" on public.engagements;

create policy "Engagements select policy"
  on public.engagements for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.has_org_membership(organisation_id))
        or (select private.is_contractor_for_org(organisation_id))
      )
    )
  );

create policy "Engagements insert policy"
  on public.engagements for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Engagements update policy"
  on public.engagements for update to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Engagements delete policy"
  on public.engagements for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  );

-- tasks
drop policy if exists "Admin manages tasks" on public.tasks;
drop policy if exists "Staff manages assigned org tasks" on public.tasks;
drop policy if exists "Contractor views assigned tasks" on public.tasks;
drop policy if exists "Contractor updates assigned task status" on public.tasks;
drop policy if exists "Client views shared org tasks" on public.tasks;

create policy "Tasks select policy"
  on public.tasks for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.is_task_participant(id))
        or (visibility = 'client_shared' and (select private.has_org_membership(organisation_id)))
      )
    )
  );

create policy "Tasks insert policy"
  on public.tasks for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Tasks update policy"
  on public.tasks for update to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.is_task_participant(id))
      )
    )
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
    or (deleted_at is null and (select private.is_task_participant(id)))
  );

create policy "Tasks delete policy"
  on public.tasks for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  );

-- documents
drop policy if exists "Admin manages documents" on public.documents;
drop policy if exists "Staff manages non-admin documents on assigned orgs" on public.documents;
drop policy if exists "Contractor views shared/assigned documents on assigned orgs" on public.documents;
drop policy if exists "Client views client-shared org documents" on public.documents;
drop policy if exists "Client uploads client-shared documents to own org" on public.documents;

create policy "Documents select policy"
  on public.documents for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (visibility <> 'admin_only' and (select private.is_staff_for_org(organisation_id)))
        or (visibility in ('staff_and_assigned', 'client_shared') and (select private.is_contractor_for_org(organisation_id)))
        or (visibility = 'client_shared' and (select private.has_org_membership(organisation_id)))
      )
    )
  );

create policy "Documents insert policy"
  on public.documents for insert to authenticated
  with check (
    (select private.is_admin())
    or (visibility <> 'admin_only' and (select private.is_staff_for_org(organisation_id)))
    or (visibility = 'client_shared' and uploaded_by = (select auth.uid()) and (select private.has_org_membership(organisation_id)))
  );

create policy "Documents update policy"
  on public.documents for update to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and visibility <> 'admin_only' and (select private.is_staff_for_org(organisation_id)))
  )
  with check (
    (select private.is_admin())
    or (visibility <> 'admin_only' and (select private.is_staff_for_org(organisation_id)))
  );

create policy "Documents delete policy"
  on public.documents for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and visibility <> 'admin_only' and (select private.is_staff_for_org(organisation_id)))
  );

-- document_requests
drop policy if exists "Admin manages document requests" on public.document_requests;
drop policy if exists "Staff manages assigned org document requests" on public.document_requests;
drop policy if exists "Client views and fulfills own org document requests" on public.document_requests;
drop policy if exists "Client updates own org document requests" on public.document_requests;

create policy "Document requests select policy"
  on public.document_requests for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.has_org_membership(organisation_id))
      )
    )
  );

create policy "Document requests insert policy"
  on public.document_requests for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Document requests update policy"
  on public.document_requests for update to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.has_org_membership(organisation_id))
      )
    )
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
    or (select private.has_org_membership(organisation_id))
  );

create policy "Document requests delete policy"
  on public.document_requests for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  );

-- grants
drop policy if exists "Admin manages grants" on public.grants;
drop policy if exists "Staff manages assigned org grants" on public.grants;
drop policy if exists "Contractor views assigned org grants" on public.grants;
drop policy if exists "Client views own org grants" on public.grants;

create policy "Grants select policy"
  on public.grants for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.is_contractor_for_org(organisation_id))
        or (select private.has_org_membership(organisation_id))
      )
    )
  );

create policy "Grants insert policy"
  on public.grants for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Grants update policy"
  on public.grants for update to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Grants delete policy"
  on public.grants for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  );

-- grant_evidence
drop policy if exists "Admin manages grant evidence" on public.grant_evidence;
drop policy if exists "Staff manages assigned org grant evidence" on public.grant_evidence;
drop policy if exists "Contractor views assigned org grant evidence" on public.grant_evidence;
drop policy if exists "Client views own org grant evidence" on public.grant_evidence;

create policy "Grant evidence select policy"
  on public.grant_evidence for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.is_contractor_for_org(organisation_id))
        or (select private.has_org_membership(organisation_id))
      )
    )
  );

create policy "Grant evidence insert policy"
  on public.grant_evidence for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Grant evidence update policy"
  on public.grant_evidence for update to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Grant evidence delete policy"
  on public.grant_evidence for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  );

-- time_entries
drop policy if exists "Admin manages time entries" on public.time_entries;
drop policy if exists "Staff reviews assigned org time entries" on public.time_entries;
drop policy if exists "Staff approves or rejects assigned org time entries" on public.time_entries;
drop policy if exists "Contractor manages own time entries" on public.time_entries;
drop policy if exists "Contractor inserts own time entries on assigned org" on public.time_entries;
drop policy if exists "Contractor updates own unapproved time entries" on public.time_entries;

create policy "Time entries select policy"
  on public.time_entries for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (contractor_profile_id = (select auth.uid()) and (select private.current_active_role()) = 'contractor')
      )
    )
  );

create policy "Time entries insert policy"
  on public.time_entries for insert to authenticated
  with check (
    (select private.is_admin())
    or (
      contractor_profile_id = (select auth.uid())
      and (select private.is_contractor_for_org(organisation_id))
      and status in ('draft', 'submitted')
    )
  );

create policy "Time entries update policy"
  on public.time_entries for update to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (contractor_profile_id = (select auth.uid()) and status in ('draft', 'rejected'))
      )
    )
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
    or (
      contractor_profile_id = (select auth.uid())
      and (select private.is_contractor_for_org(organisation_id))
      and status in ('draft', 'submitted')
    )
  );

create policy "Time entries delete policy"
  on public.time_entries for delete to authenticated
  using ((select private.is_admin()));

-- invoices
drop policy if exists "Admin manages invoices" on public.invoices;
drop policy if exists "Client views own org sent or paid invoices" on public.invoices;

create policy "Invoices select policy"
  on public.invoices for select to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and status <> 'draft' and (select private.has_org_membership(organisation_id)))
  );

create policy "Invoices insert policy"
  on public.invoices for insert to authenticated
  with check ((select private.is_admin()));

create policy "Invoices update policy"
  on public.invoices for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Invoices delete policy"
  on public.invoices for delete to authenticated
  using ((select private.is_admin()));

-- invoice_items
drop policy if exists "Admin manages invoice items" on public.invoice_items;
drop policy if exists "Client views own org invoice items" on public.invoice_items;

create policy "Invoice items select policy"
  on public.invoice_items for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and exists (
        select 1
        from public.invoices inv
        where inv.id = invoice_items.invoice_id
          and inv.deleted_at is null
          and inv.status <> 'draft'
          and (select private.has_org_membership(inv.organisation_id))
      )
    )
  );

create policy "Invoice items insert policy"
  on public.invoice_items for insert to authenticated
  with check ((select private.is_admin()));

create policy "Invoice items update policy"
  on public.invoice_items for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Invoice items delete policy"
  on public.invoice_items for delete to authenticated
  using ((select private.is_admin()));

-- payouts
drop policy if exists "Admin manages payouts" on public.payouts;
drop policy if exists "Contractor views own payout status" on public.payouts;

create policy "Payouts select policy"
  on public.payouts for select to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and contractor_profile_id = (select auth.uid()) and (select private.current_active_role()) = 'contractor')
  );

create policy "Payouts insert policy"
  on public.payouts for insert to authenticated
  with check ((select private.is_admin()));

create policy "Payouts update policy"
  on public.payouts for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Payouts delete policy"
  on public.payouts for delete to authenticated
  using ((select private.is_admin()));

-- comments
drop policy if exists "Admin manages comments" on public.comments;
drop policy if exists "Staff manages assigned org comments" on public.comments;
drop policy if exists "Contractor reads and adds internal or shared comments on assigned orgs" on public.comments;
drop policy if exists "Contractor posts comments on assigned orgs" on public.comments;
drop policy if exists "Client reads shared comments on own org" on public.comments;
drop policy if exists "Client posts shared comments on own org" on public.comments;

create policy "Comments select policy"
  on public.comments for select to authenticated
  using (
    (select private.is_admin())
    or (
      deleted_at is null
      and (
        (select private.is_staff_for_org(organisation_id))
        or (select private.is_contractor_for_org(organisation_id))
        or (visibility = 'client_shared' and (select private.has_org_membership(organisation_id)))
      )
    )
  );

create policy "Comments insert policy"
  on public.comments for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
    or (author_id = (select auth.uid()) and (select private.is_contractor_for_org(organisation_id)))
    or (author_id = (select auth.uid()) and visibility = 'client_shared' and (select private.has_org_membership(organisation_id)))
  );

create policy "Comments update policy"
  on public.comments for update to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  )
  with check (
    (select private.is_admin())
    or (select private.is_staff_for_org(organisation_id))
  );

create policy "Comments delete policy"
  on public.comments for delete to authenticated
  using (
    (select private.is_admin())
    or (deleted_at is null and (select private.is_staff_for_org(organisation_id)))
  );

-- notifications
drop policy if exists "Users manage own notifications" on public.notifications;
drop policy if exists "Users mark own notifications read" on public.notifications;
drop policy if exists "Admin manages all notifications" on public.notifications;

create policy "Notifications select policy"
  on public.notifications for select to authenticated
  using (
    (select private.is_admin())
    or (recipient_id = (select auth.uid()) and deleted_at is null)
  );

create policy "Notifications insert policy"
  on public.notifications for insert to authenticated
  with check ((select private.is_admin()));

create policy "Notifications update policy"
  on public.notifications for update to authenticated
  using (
    (select private.is_admin())
    or (recipient_id = (select auth.uid()) and deleted_at is null)
  )
  with check (
    (select private.is_admin())
    or (recipient_id = (select auth.uid()))
  );

create policy "Notifications delete policy"
  on public.notifications for delete to authenticated
  using ((select private.is_admin()));

-- posts
drop policy if exists "Public reads published posts" on public.posts;
drop policy if exists "Admin manages all posts" on public.posts;

create policy "Anon reads published posts"
  on public.posts for select to anon
  using (published = true and deleted_at is null);

create policy "Posts select policy"
  on public.posts for select to authenticated
  using (
    (published = true and deleted_at is null)
    or (select private.is_admin())
  );

create policy "Posts insert policy"
  on public.posts for insert to authenticated
  with check ((select private.is_admin()));

create policy "Posts update policy"
  on public.posts for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "Posts delete policy"
  on public.posts for delete to authenticated
  using ((select private.is_admin()));
