-- Automatic behaviour: authorship, completion dates, activity feed, notifications, reviews.

create function private.silent() returns boolean language sql stable set search_path = '' as
$$ select coalesce(current_setting('app.silent', true), '') = 'on' $$;

create function private.log(cid uuid, k text, s text, p text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.silent() then return; end if;
  insert into public.activity(client_id, actor_id, kind, summary, path) values (cid, private.my_profile(), k, s, p);
  update public.clients set last_activity_at = now() where id = cid;
end $$;

-- path is relative ("tasks?task=…"); each person gets a link into their own dashboard.
create function private.notify_client(cid uuid, k text, t text, b text, p text) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(profile_id, client_id, kind, title, body, link)
  select pr.id, cid, k, t, left(b, 280), '/portal/' || c.slug || '/' || p
  from public.profiles pr join public.clients c on c.id = pr.client_id
  where c.id = cid and pr.active and not private.silent() and not (k = any(pr.muted)) and pr.id is distinct from private.my_profile() $$;
-- Owners, the client's account manager, and optionally the person doing the work.
create function private.notify_staff(cid uuid, k text, t text, b text, p text, also uuid default null) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(profile_id, client_id, kind, title, body, link)
  select pr.id, cid, k, t, left(b, 280), '/admin/' || p
  from public.profiles pr join public.clients c on c.agency_id = pr.agency_id
  where c.id = cid and pr.active and pr.role <> 'client' and (pr.role = 'super_admin' or pr.id = c.manager_id or pr.id = also)
    and not private.silent() and not (k = any(pr.muted)) and pr.id is distinct from private.my_profile() $$;
revoke all on function private.log, private.notify_client, private.notify_staff, private.silent from public;

create function private.stamp_author() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.silent() and auth.uid() is not null then
    if tg_table_name = 'files' then new.uploaded_by := private.my_profile(); else new.author_id := private.my_profile(); end if;
    new.created_at := now();
  end if;
  return new;
end $$;
create trigger stamp before insert on public.updates for each row execute function private.stamp_author();
create trigger stamp before insert on public.comments for each row execute function private.stamp_author();
create trigger stamp before insert on public.internal_notes for each row execute function private.stamp_author();
create trigger stamp before insert on public.files for each row execute function private.stamp_author();

-- People can only be assigned inside their own agency, and never a client.
create function private.check_person() returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid; aid uuid;
begin
  if tg_table_name = 'tasks' then pid := new.assignee_id; else pid := new.manager_id; end if;
  if pid is null then return new; end if;
  if tg_table_name = 'clients' then aid := new.agency_id; else select agency_id into aid from public.clients where id = new.client_id; end if;
  if not exists (select 1 from public.profiles where id = pid and agency_id = aid and role <> 'client') then
    raise exception 'That person is not on this team' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger person before insert or update of assignee_id on public.tasks for each row execute function private.check_person();
create trigger person before insert or update of manager_id on public.projects for each row execute function private.check_person();
create trigger person before insert or update of manager_id on public.clients for each row execute function private.check_person();

create function private.task_before() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'completed' then new.completed_at := coalesce(new.completed_at, now()); else new.completed_at := null; end if;
  return new;
end $$;
create trigger before_write before insert or update on public.tasks for each row execute function private.task_before();

create function private.task_after() returns trigger language plpgsql security definer set search_path = '' as $$
declare p text := 'tasks?view=all&task=' || new.id; label text := replace(new.status::text, '_', ' ');
begin
  if private.silent() then return new; end if;
  if tg_op = 'INSERT' then
    perform private.log(new.client_id, 'task', 'Task added: ' || new.title, p);
    if new.status = 'awaiting_approval' then
      perform private.notify_client(new.client_id, 'approval_request', 'Your approval is needed', new.title, 'approvals');
    else perform private.notify_client(new.client_id, 'new_task', 'New task added', new.title, p); end if;
  elsif new.status is distinct from old.status then
    -- a client's own decision is logged by submit_review instead
    if auth.uid() is null or private.is_staff() then perform private.log(new.client_id, 'status', new.title || ' moved to ' || label, p); end if;
    if new.status = 'awaiting_approval' then
      perform private.notify_client(new.client_id, 'approval_request', 'Your approval is needed', new.title, 'approvals');
    else perform private.notify_client(new.client_id, 'task_status', 'Task moved to ' || label, new.title, p); end if;
  end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) and new.assignee_id is distinct from private.my_profile() then
    insert into public.notifications(profile_id, client_id, kind, title, body, link)
    select id, new.client_id, 'assigned', 'A task was assigned to you', new.title, '/admin/' || p from public.profiles where id = new.assignee_id and not ('assigned' = any(muted));
  end if;
  return new;
end $$;
create trigger after_write after insert or update on public.tasks for each row execute function private.task_after();

create function private.file_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.silent() then return new; end if;
  if tg_op = 'INSERT' then
    perform private.log(new.client_id, 'file', 'File shared: ' || new.name, 'files');
    if new.approval = 'pending' then perform private.notify_client(new.client_id, 'approval_request', 'Your approval is needed', new.name, 'approvals');
    else perform private.notify_client(new.client_id, 'new_deliverable', 'New file shared', new.name, 'files'); end if;
  elsif new.approval = 'pending' and old.approval <> 'pending' then
    perform private.notify_client(new.client_id, 'approval_request', 'Your approval is needed', new.name, 'approvals');
  end if;
  return new;
end $$;
create trigger after_write after insert or update of approval on public.files for each row execute function private.file_after();

create function private.update_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.log(new.client_id, 'update', 'Update posted: ' || new.title, 'updates');
  perform private.notify_client(new.client_id, 'new_update', new.title, new.body, 'updates');
  return new;
end $$;
create trigger after_insert after insert on public.updates for each row execute function private.update_after();

create function private.comment_after() returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.member_role; who text; p text; on_what text := ''; worker uuid;
begin
  if private.silent() then return new; end if;
  select role, full_name into r, who from public.profiles where id = new.author_id;
  p := case when new.task_id is not null then 'tasks?view=all&task=' || new.task_id when new.update_id is not null then 'updates' when new.file_id is not null then 'files' else 'messages' end;
  if new.task_id is not null then select ' on ' || title, assignee_id into on_what, worker from public.tasks where id = new.task_id; end if;
  if new.update_id is not null then select ' on ' || title into on_what from public.updates where id = new.update_id; end if;
  if new.file_id is not null then select ' on ' || name into on_what from public.files where id = new.file_id; end if;
  perform private.log(new.client_id, 'comment', case when on_what = '' then 'New message' else 'New comment' || on_what end, p);
  if r = 'client' then
    perform private.notify_staff(new.client_id, 'client_message', who || case when on_what = '' then ' sent a message' else ' commented' || on_what end, new.body,
      case when p = 'messages' then 'messages?client=' || new.client_id else p end, worker);
  else
    perform private.notify_client(new.client_id, 'agency_response', who || case when on_what = '' then ' sent a message' else ' replied' || on_what end, new.body, p);
  end if;
  return new;
end $$;
create trigger after_insert after insert on public.comments for each row execute function private.comment_after();

create function private.milestone_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.completed_on is not null and (tg_op = 'INSERT' or old.completed_on is null) then
    perform private.log(new.client_id, 'milestone', 'Milestone reached: ' || new.title, 'timeline');
  end if;
  return new;
end $$;
create trigger after_write after insert or update on public.milestones for each row execute function private.milestone_after();

-- The only way a client can change anything about a task or file.
create function public.submit_review(p_task uuid, p_file uuid, p_decision public.review_decision, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid := private.my_client(); me uuid := private.my_profile(); subj text; worker uuid; verb text; note text := nullif(trim(p_note), '');
begin
  if cid is null or not private.my_client_can(case when p_decision = 'feedback' then 'comment' else 'approve' end) then
    raise exception 'Your account cannot do this. Ask your account manager for access.' using errcode = '42501';
  end if;
  if num_nonnulls(p_task, p_file) <> 1 then raise exception 'Choose one item to review' using errcode = '22023'; end if;
  if p_decision <> 'approved' and note is null then raise exception 'Add a note so the team knows what to change' using errcode = '22023'; end if;
  if length(note) > 5000 then raise exception 'That note is too long' using errcode = '22023'; end if;
  if p_task is not null then
    select title, assignee_id into subj, worker from public.tasks where id = p_task and client_id = cid and status = 'awaiting_approval' for update;
  else
    select name, uploaded_by into subj, worker from public.files where id = p_file and client_id = cid and approval = 'pending' for update;
  end if;
  if subj is null then raise exception 'This item is no longer waiting for approval' using errcode = '22023'; end if;
  insert into public.reviews(client_id, task_id, file_id, subject, decision, note, author_id) values (cid, p_task, p_file, subj, p_decision, note, me);
  if p_decision <> 'feedback' then
    if p_task is not null then
      update public.tasks set status = case when p_decision = 'approved' then 'completed' else 'revision_required' end::public.task_status where id = p_task;
      update public.files set approval = case when p_decision = 'approved' then 'approved' else 'revision' end::public.file_approval where task_id = p_task and approval = 'pending';
    else
      update public.files set approval = case when p_decision = 'approved' then 'approved' else 'revision' end::public.file_approval where id = p_file;
    end if;
  end if;
  verb := case p_decision when 'approved' then 'approved ' when 'revision' then 'requested changes to ' else 'left feedback on ' end;
  perform private.log(cid, 'review', 'Client ' || verb || subj, 'approvals');
  perform private.notify_staff(cid, 'client_review', (select company from public.clients where id = cid) || ' ' || verb || subj, note, 'approvals', worker);
end $$;

create function public.notify_client(p_client uuid, p_title text, p_body text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_client not in (select private.staff_clients()) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if length(trim(p_title)) not between 1 and 200 then raise exception 'Add a title' using errcode = '22023'; end if;
  perform private.notify_client(p_client, 'announcement', p_title, p_body, '');
end $$;

create function public.set_member(p_id uuid, p_name text, p_title text, p_role public.member_role, p_active boolean) returns void language plpgsql security definer set search_path = '' as $$
declare cur public.profiles;
begin
  if not private.admin_of_profile(p_id) then raise exception 'Only an owner can change access' using errcode = '42501'; end if;
  select * into cur from public.profiles where id = p_id for update;
  if (cur.role = 'client') <> (p_role = 'client') then raise exception 'A client login cannot become a team login' using errcode = '42501'; end if;
  if p_id = private.my_profile() and (p_role <> 'super_admin' or not p_active) then raise exception 'You cannot remove your own owner access' using errcode = '42501'; end if;
  update public.profiles set full_name = p_name, title = p_title, role = p_role, active = p_active where id = p_id;
  if not p_active then update public.invites set revoked_at = now() where profile_id = p_id and accepted_at is null and revoked_at is null; end if;
end $$;

-- Runs once, from the setup page, with the service key.
create function public.bootstrap_agency(p_user uuid, p_email text, p_name text, p_agency text, p_timezone text) returns uuid language plpgsql security definer set search_path = '' as $$
declare aid uuid;
begin
  perform pg_advisory_xact_lock(4747);
  if exists (select 1 from public.agencies where not is_demo) then raise exception 'This portal is already set up' using errcode = '42501'; end if;
  insert into public.agencies(name, email, timezone) values (p_agency, p_email, p_timezone) returning id into aid;
  insert into public.profiles(user_id, agency_id, role, full_name, email, title) values (p_user, aid, 'super_admin', p_name, p_email, 'Owner');
  return aid;
end $$;

-- Moves a login between the live and demo workspaces it belongs to.
create function public.switch_workspace(p_profile uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_profile and user_id = auth.uid() and active) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.profiles set is_current = false where user_id = auth.uid() and is_current;
  update public.profiles set is_current = true where id = p_profile;
end $$;

create function private.deadline_reminders() returns void language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  for t in select k.id, k.title, k.client_id, k.due_date, k.assignee_id from public.tasks k join public.clients c on c.id = k.client_id join public.agencies a on a.id = c.agency_id
    where k.status not in ('completed','on_hold') and k.due_date = (now() at time zone a.timezone)::date + 2 and not a.is_demo loop
    perform private.notify_client(t.client_id, 'deadline', 'Due in 2 days', t.title, 'tasks?view=all&task=' || t.id);
    perform private.notify_staff(t.client_id, 'deadline', 'Due in 2 days', t.title, 'tasks?view=all&task=' || t.id, t.assignee_id);
  end loop;
end $$;
revoke all on function private.deadline_reminders from public;
create extension if not exists pg_cron;
select cron.schedule('deadline-reminders', '30 3 * * *', 'select private.deadline_reminders()');

revoke all on function public.submit_review, public.notify_client, public.set_member, public.bootstrap_agency, public.switch_workspace from public, anon, authenticated;
grant execute on function public.submit_review, public.notify_client, public.set_member, public.switch_workspace to authenticated;
grant execute on function public.bootstrap_agency to service_role;

-- The workspace a logo upload should be filed under.
create function public.my_space() returns uuid language sql stable set search_path = '' as $$ select private.my_agency() $$;
revoke all on function public.my_space from public, anon; grant execute on function public.my_space to authenticated;
