-- The database behind the public version, as applied to Supabase.
-- After running it, add yourself as the owner:
--   insert into public.invites (email, is_owner) values ('you@example.com', true);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Who may sign up. The owner manages this list from inside the app.
create table public.invites (
  email text primary key check (email = lower(btrim(email)) and email like '%_@_%' and length(email) <= 254),
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (length(btrim(text)) between 1 and 500),
  day date not null,
  from_day date,
  done boolean not null default false,
  urgent boolean not null default false,
  created_at timestamptz not null default now()
);
create index tasks_user_day on public.tasks (user_id, day);

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.invites i on i.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null and i.is_owner)
$$;
revoke all on function private.is_owner() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_owner() to authenticated;

-- Refuses new accounts whose email has not been invited.
create function private.require_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or not exists (select 1 from public.invites i where i.email = lower(new.email)) then
    raise exception 'This email has not been invited' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.require_invite() from public, anon, authenticated;
create trigger require_invite before insert on auth.users
  for each row execute function private.require_invite();

alter table public.invites enable row level security;
alter table public.tasks enable row level security;

create policy "people manage only their own tasks" on public.tasks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner sees all invites, others their own" on public.invites for select to authenticated
  using (email = lower((select auth.jwt()) ->> 'email') or (select private.is_owner()));
create policy "owner adds invites" on public.invites for insert to authenticated
  with check ((select private.is_owner()) and not is_owner);
create policy "owner removes invites" on public.invites for delete to authenticated
  using ((select private.is_owner()) and not is_owner);

revoke all on public.tasks, public.invites from anon, authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, delete on public.invites to authenticated;

-- Customers: each person keeps their own list, and a task can be linked to one.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index customers_user_name on public.customers (user_id, lower(name));

-- A task can only point to a customer of the same person. Removing a customer keeps the task.
alter table public.tasks add column customer_id uuid;
alter table public.tasks add constraint tasks_customer foreign key (customer_id, user_id)
  references public.customers (id, user_id) on delete set null (customer_id);
create index tasks_customer on public.tasks (customer_id, user_id);

alter table public.customers enable row level security;
create policy "people manage only their own customers" on public.customers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.customers from anon, authenticated;
grant select, insert, update, delete on public.customers to authenticated;

-- When a task is due. Separate from "day", the day whose list it is on.
alter table public.tasks add column due date;

-- When a task was ticked off, for the dashboard.
alter table public.tasks add column done_at timestamptz;

-- Each task lists its files: [{path, name, type, size}]. The files themselves are in Storage.
alter table public.tasks add column files jsonb not null default '[]'::jsonb
  check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 10);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 10485760, array[
  'image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf','text/plain','text/csv',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation']);

-- How much the signed-in person has stored, so that one person can't fill the shared space.
create function private.file_bytes() returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint from storage.objects o
  where o.bucket_id = 'files' and (storage.foldername(o.name))[1] = (select auth.uid())::text
$$;
revoke all on function private.file_bytes() from public, anon;
grant execute on function private.file_bytes() to authenticated;

-- Files live in a folder named after their owner's id.
create policy "people read only their own files" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "people add only their own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.file_bytes()) < 200 * 1024 * 1024);
create policy "people delete only their own files" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Being worked on now.
alter table public.tasks add column in_progress boolean not null default false;

-- An account can't be moved to an email that was never invited.
create trigger require_invite_on_email_change before update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function private.require_invite();

-- One person can't fill the shared database.
create function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if tg_table_name = 'tasks' then
    select count(*) into n from public.tasks where user_id = new.user_id;
  else
    select count(*) into n from public.customers where user_id = new.user_id;
  end if;
  if n >= tg_argv[0]::bigint then
    raise exception 'You have reached the limit of % %', tg_argv[0], tg_table_name using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.limit_rows() from public, anon, authenticated;
create trigger limit_tasks before insert on public.tasks for each row execute function private.limit_rows('10000');
create trigger limit_customers before insert on public.customers for each row execute function private.limit_rows('1000');

alter table public.tasks add constraint tasks_files_size check (length(files::text) <= 8000);

create function private.file_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id = 'files' and (storage.foldername(o.name))[1] = (select auth.uid())::text
$$;
revoke all on function private.file_count() from public, anon;
grant execute on function private.file_count() to authenticated;
alter policy "people add only their own files" on storage.objects
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.file_bytes()) < 200 * 1024 * 1024 and (select private.file_count()) < 2000);

-- Which edition a task belongs to: the work app or the personal one. Each app only asks for its own.
alter table public.tasks add column space text not null default 'work' check (space in ('work', 'life'));
