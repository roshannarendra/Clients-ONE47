-- Who can see and change what. Every table is locked first, then opened per role.

create function private.my_profile() returns uuid language sql stable security definer set search_path = '' as
$$ select id from public.profiles where user_id = auth.uid() and is_current and active $$;
create function private.my_agency() returns uuid language sql stable security definer set search_path = '' as
$$ select agency_id from public.profiles where user_id = auth.uid() and is_current and active $$;
create function private.is_staff() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where user_id = auth.uid() and is_current and active and role <> 'client') $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where user_id = auth.uid() and is_current and active and role = 'super_admin') $$;
-- Clients of the signed-in staff member's agency. Empty for clients.
create function private.staff_clients() returns setof uuid language sql stable security definer set search_path = '' as
$$ select c.id from public.clients c join public.profiles p on p.agency_id = c.agency_id
   where p.user_id = auth.uid() and p.is_current and p.active and p.role <> 'client' $$;
-- The one client a client login belongs to. Empty the moment access is paused or revoked.
create function private.my_client() returns uuid language sql stable security definer set search_path = '' as
$$ select c.id from public.clients c join public.profiles p on p.client_id = c.id
   where p.user_id = auth.uid() and p.is_current and p.active and p.role = 'client' and c.portal_active $$;
create function private.my_client_can(what text) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select case what when 'approve' then can_approve when 'comment' then can_comment else false end
   from public.clients where id = private.my_client()), false) $$;
revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

revoke all on all tables in schema public from anon, authenticated;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  -- Work tables: staff manage their own agency's clients, a client reads only their own rows.
  foreach t in array array['projects','milestones','tasks','updates','files','events'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (client_id in (select private.staff_clients())) with check (client_id in (select private.staff_clients()))', t);
    execute format('create policy client_read on public.%I for select to authenticated using (client_id = (select private.my_client()))', t);
  end loop;
  foreach t in array array['comments','reviews','activity','update_reads'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy staff_read on public.%I for select to authenticated using (client_id in (select private.staff_clients()))', t);
    execute format('create policy client_read on public.%I for select to authenticated using (client_id = (select private.my_client()))', t);
  end loop;
end $$;
grant select on public.task_rows, public.project_stats, public.monthly_completions to authenticated, service_role;

grant select on public.agencies to authenticated;
grant update (name, website, email, logo_path, timezone) on public.agencies to authenticated;
create policy own_read on public.agencies for select to authenticated using (id = (select private.my_agency()));
create policy admin_edit on public.agencies for update to authenticated using (id = (select private.my_agency()) and (select private.is_admin()));

grant select, insert, delete on public.clients to authenticated;
grant update (slug, company, contact_name, contact_email, logo_path, manager_id, portal_active, can_approve, can_comment, can_download, can_see_reports) on public.clients to authenticated;
create policy staff_read on public.clients for select to authenticated using (agency_id = (select private.my_agency()) and (select private.is_staff()));
create policy client_read on public.clients for select to authenticated using (id = (select private.my_client()));
create policy admin_insert on public.clients for insert to authenticated with check (agency_id = (select private.my_agency()) and (select private.is_admin()));
create policy admin_update on public.clients for update to authenticated using (agency_id = (select private.my_agency()) and (select private.is_admin()));
create policy admin_delete on public.clients for delete to authenticated using (agency_id = (select private.my_agency()) and (select private.is_admin()));

-- Roles, active and is_current can only change through the functions below.
grant select, insert, delete on public.profiles to authenticated;
grant update (full_name, title, muted) on public.profiles to authenticated;
create policy self_read on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy staff_read on public.profiles for select to authenticated using (agency_id = (select private.my_agency()) and (select private.is_staff()));
create policy client_read on public.profiles for select to authenticated using (
  (select private.my_client()) is not null and agency_id = (select private.my_agency()) and (role <> 'client' or client_id = (select private.my_client())));
create policy self_edit on public.profiles for update to authenticated using (id = (select private.my_profile())) with check (id = (select private.my_profile()));
create policy admin_add on public.profiles for insert to authenticated with check (
  agency_id = (select private.my_agency()) and (select private.is_admin()) and user_id is null
  and (client_id is null or client_id in (select private.staff_clients())));
create policy admin_remove on public.profiles for delete to authenticated using (
  agency_id = (select private.my_agency()) and (select private.is_admin()) and id <> (select private.my_profile()));

grant select (id, profile_id, expires_at, accepted_at, revoked_at, created_at) on public.invites to authenticated;
grant insert (profile_id, token_hash, expires_at) on public.invites to authenticated;
grant update (revoked_at) on public.invites to authenticated;
create function private.admin_of_profile(pid uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() and exists (select 1 from public.profiles where id = pid and agency_id = private.my_agency()) $$;
revoke all on function private.admin_of_profile from public; grant execute on function private.admin_of_profile to authenticated;
create policy admin_read on public.invites for select to authenticated using (private.admin_of_profile(profile_id));
create policy admin_insert on public.invites for insert to authenticated with check (private.admin_of_profile(profile_id));
create policy admin_update on public.invites for update to authenticated using (private.admin_of_profile(profile_id));

grant insert, delete on public.comments to authenticated;
create policy staff_write on public.comments for insert to authenticated with check (client_id in (select private.staff_clients()));
create policy client_write on public.comments for insert to authenticated with check (client_id = (select private.my_client()) and (select private.my_client_can('comment')));
create policy staff_delete on public.comments for delete to authenticated using (client_id in (select private.staff_clients()));

grant insert on public.update_reads to authenticated;
create policy client_ack on public.update_reads for insert to authenticated with check (client_id = (select private.my_client()) and profile_id = (select private.my_profile()));

grant select, insert, delete on public.internal_notes to authenticated;
create policy staff_only on public.internal_notes for all to authenticated using (client_id in (select private.staff_clients())) with check (client_id in (select private.staff_clients()));

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy own on public.notifications for all to authenticated using (profile_id = (select private.my_profile())) with check (profile_id = (select private.my_profile()));

-- Storage. Client files are private; clients never touch storage directly, they go
-- through /files/[id], which checks the file row and their permissions first.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('client-files','client-files', false, 52428800, null),
  ('brand','brand', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
create function private.can_write_file(path text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.staff_clients() s where s::text = split_part(path, '/', 1)) $$;
revoke all on function private.can_write_file from public; grant execute on function private.can_write_file to authenticated;
create policy staff_files_read on storage.objects for select to authenticated using (bucket_id = 'client-files' and private.can_write_file(name));
create policy staff_files_add on storage.objects for insert to authenticated with check (bucket_id = 'client-files' and private.can_write_file(name));
create policy staff_files_remove on storage.objects for delete to authenticated using (bucket_id = 'client-files' and private.can_write_file(name));
create policy brand_add on storage.objects for insert to authenticated with check (bucket_id = 'brand' and private.is_admin() and split_part(name, '/', 1) = private.my_agency()::text);
