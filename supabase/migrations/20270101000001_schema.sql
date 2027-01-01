-- ONE47 Client Portal: tables, links between them, and derived views.
create schema if not exists private;

create type public.member_role as enum ('super_admin','team','client');
create type public.task_status as enum ('not_started','upcoming','in_progress','under_review','awaiting_approval','revision_required','completed','on_hold');
create type public.task_priority as enum ('low','medium','high','urgent');
create type public.project_status as enum ('planning','active','on_hold','completed');
create type public.review_decision as enum ('approved','revision','feedback');
create type public.file_approval as enum ('not_needed','pending','approved','revision');

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  website text, email text, logo_path text,
  timezone text not null default 'Asia/Kolkata',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- A person in a workspace. user_id stays empty until they accept their invite,
-- so team members can be given work before they first sign in.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid,
  role public.member_role not null,
  full_name text not null check (length(full_name) between 1 and 120),
  email text not null,
  title text,
  active boolean not null default true,
  is_current boolean not null default true,
  muted text[] not null default '{}',
  created_at timestamptz not null default now(),
  check ((role = 'client') = (client_id is not null))
);
create unique index profiles_one_current on public.profiles(user_id) where is_current and user_id is not null;
create unique index profiles_email_per_space on public.profiles(agency_id, lower(email), coalesce(client_id, '00000000-0000-0000-0000-000000000000'));
create index on public.profiles(agency_id);
create index on public.profiles(client_id);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  company text not null check (length(company) between 1 and 120),
  contact_name text not null,
  contact_email text not null,
  logo_path text,
  manager_id uuid references public.profiles(id) on delete set null,
  portal_active boolean not null default true,
  can_approve boolean not null default true,
  can_comment boolean not null default true,
  can_download boolean not null default true,
  can_see_reports boolean not null default true,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.clients(agency_id);
alter table public.profiles add constraint profiles_client_fk foreign key (client_id) references public.clients(id) on delete cascade;

-- Only the SHA-256 of an invite token is stored; the link itself is shown once.
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz, revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.invites(profile_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (length(name) between 1 and 160),
  description text, category text,
  status public.project_status not null default 'active',
  start_date date not null, due_date date not null,
  manager_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, client_id), check (due_date >= start_date)
);
create index on public.projects(client_id);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null, project_id uuid not null,
  title text not null check (length(title) between 1 and 160),
  due_date date not null,
  completed_on date,
  position int not null default 0,
  foreign key (project_id, client_id) references public.projects(id, client_id) on delete cascade,
  unique (id, client_id)
);
create index on public.milestones(project_id);
create index on public.milestones(client_id, due_date);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null, project_id uuid not null, milestone_id uuid,
  title text not null check (length(title) between 1 and 200),
  description text, category text,
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'not_started',
  start_date date, due_date date,
  assignee_id uuid references public.profiles(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, client_id) references public.projects(id, client_id) on delete cascade,
  foreign key (milestone_id, client_id) references public.milestones(id, client_id) on delete set null (milestone_id),
  unique (id, client_id),
  check (due_date is null or start_date is null or due_date >= start_date)
);
create index on public.tasks(client_id, status);
create index on public.tasks(project_id);
create index on public.tasks(assignee_id);
create index on public.tasks(due_date);

create table public.updates (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid,
  kind text not null default 'completed' check (kind in ('completed','current','development','blocker','upcoming','announcement')),
  title text not null check (length(title) between 1 and 200),
  body text not null,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (project_id, client_id) references public.projects(id, client_id) on delete set null (project_id),
  unique (id, client_id)
);
create index on public.updates(client_id, created_at desc);

create table public.update_reads (
  update_id uuid not null, client_id uuid not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (update_id, profile_id),
  foreign key (update_id, client_id) references public.updates(id, client_id) on delete cascade
);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid, task_id uuid, update_id uuid,
  name text not null check (length(name) between 1 and 255),
  description text,
  category text not null default 'Documents',
  mime text, size bigint,
  storage_path text, external_url text check (external_url ~* '^https?://'),
  approval public.file_approval not null default 'not_needed',
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (project_id, client_id) references public.projects(id, client_id) on delete set null (project_id),
  foreign key (task_id, client_id) references public.tasks(id, client_id) on delete set null (task_id),
  foreign key (update_id, client_id) references public.updates(id, client_id) on delete set null (update_id),
  unique (id, client_id),
  check ((storage_path is null) <> (external_url is null)),
  -- a file can only ever point inside its own client's storage folder
  check (storage_path is null or split_part(storage_path, '/', 1) = client_id::text)
);
create index on public.files(client_id, created_at desc);
create index on public.files(task_id);

-- task_id / update_id / file_id empty = a message in the general conversation.
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  task_id uuid, update_id uuid, file_id uuid,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (task_id, client_id) references public.tasks(id, client_id) on delete cascade,
  foreign key (update_id, client_id) references public.updates(id, client_id) on delete cascade,
  foreign key (file_id, client_id) references public.files(id, client_id) on delete cascade,
  check (num_nonnulls(task_id, update_id, file_id) <= 1)
);
create index on public.comments(client_id, created_at desc);
create index on public.comments(task_id);

-- Permanent history of client decisions. Nobody can edit or delete these rows.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  task_id uuid, file_id uuid,
  subject text not null,
  decision public.review_decision not null,
  note text,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (task_id, client_id) references public.tasks(id, client_id) on delete set null (task_id),
  foreign key (file_id, client_id) references public.files(id, client_id) on delete set null (file_id)
);
create index on public.reviews(client_id, created_at desc);

-- Team-only. Kept in its own table so no client query can ever reach it.
create table public.internal_notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  task_id uuid,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (task_id, client_id) references public.tasks(id, client_id) on delete cascade
);
create index on public.internal_notes(client_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid,
  title text not null check (length(title) between 1 and 200),
  kind text not null default 'meeting' check (kind in ('meeting','launch','delivery','deadline','activity')),
  starts_at timestamptz not null,
  link text check (link is null or link ~* '^https?://'),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (project_id, client_id) references public.projects(id, client_id) on delete set null (project_id)
);
create index on public.events(client_id, starts_at);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null, summary text not null, path text,
  created_at timestamptz not null default now()
);
create index on public.activity(client_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  kind text not null, title text not null, body text, link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications(profile_id, created_at desc);

-- Always calculated from live tasks, in the agency's own time zone. Runs with the
-- caller's permissions, so a client's numbers only ever count their own work.
create view public.task_rows with (security_invoker = on) as
select t.*,
  (t.due_date < (now() at time zone a.timezone)::date and t.status <> 'completed') as overdue,
  (t.status not in ('completed','on_hold','awaiting_approval','under_review','in_progress','revision_required')) as is_upcoming,
  (t.status in ('in_progress','under_review','revision_required')) as is_ongoing
from public.tasks t join public.clients c on c.id = t.client_id join public.agencies a on a.id = c.agency_id;

create view public.project_stats with (security_invoker = on) as
select p.id as project_id, p.client_id, p.status,
  count(t.id)::int as total,
  count(t.id) filter (where t.status = 'completed')::int as completed,
  count(t.id) filter (where t.is_ongoing)::int as ongoing,
  count(t.id) filter (where t.is_upcoming)::int as upcoming,
  count(t.id) filter (where t.status = 'awaiting_approval')::int as awaiting,
  count(t.id) filter (where t.overdue)::int as overdue,
  coalesce(round(100.0 * count(t.id) filter (where t.status = 'completed') / nullif(count(t.id), 0)), 0)::int as progress
from public.projects p left join public.task_rows t on t.project_id = p.id
group by p.id;

create view public.monthly_completions with (security_invoker = on) as
select t.client_id, to_char(t.completed_at at time zone a.timezone, 'YYYY-MM') as month, count(*)::int as completed
from public.tasks t join public.clients c on c.id = t.client_id join public.agencies a on a.id = c.agency_id
where t.status = 'completed' and t.completed_at is not null
group by 1, 2;
