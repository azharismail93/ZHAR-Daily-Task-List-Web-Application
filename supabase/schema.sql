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

-- Hourly reminders: each device that turned them on, and when it wants them.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  space text not null check (space in ('work', 'life')),
  -- Only the real push services, so that the sender can't be pointed anywhere else
  endpoint text not null unique check (length(endpoint) <= 1000 and endpoint ~
    '^https://(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  tz text not null,
  from_hour smallint not null check (from_hour between 0 and 23),
  to_hour smallint not null check (to_hour between 0 and 23 and to_hour >= from_hour),
  every_hours smallint not null default 1 check (every_hours between 1 and 6),
  last_sent timestamptz,
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
alter table public.push_devices enable row level security;
create policy "people manage only their own devices" on public.push_devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_devices from anon, authenticated;
grant select, delete on public.push_devices to authenticated;
grant insert (space, endpoint, p256dh, auth, tz, from_hour, to_hour, every_hours) on public.push_devices to authenticated;
grant update (tz, from_hour, to_hour, every_hours) on public.push_devices to authenticated;

create function private.check_device() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.tz) then
    raise exception 'Unknown time zone' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.push_devices where user_id = new.user_id) >= 20 then
    raise exception 'Too many devices' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.check_device() from public, anon, authenticated;
create trigger check_device before insert or update of tz on public.push_devices
  for each row execute function private.check_device();

-- The schedule's secret and the sender's keys. Made inside the database; nobody can read them through the app.
create table private.push_config (
  one boolean primary key default true check (one),
  cron_secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  keys jsonb
);
alter table private.push_config enable row level security;
revoke all on private.push_config from public, anon, authenticated;
insert into private.push_config default values;

-- A person's unfinished tasks up to a day, as shown in the notification. Null when there are none.
create function private.open_tasks(who uuid, which text, today date) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_agg(jsonb_build_object('text', t.text, 'urgent', t.urgent, 'in_progress', t.in_progress, 'customer', c.name,
      'due', case when t.due < today then 'overdue' when t.due = today then 'due today' when t.due = today + 1 then 'due tomorrow'
        when t.due is not null then 'due ' || to_char(t.due, 'FMDD Mon') end)
    order by t.urgent desc, t.in_progress desc, t.due nulls last, t.created_at)
  from public.tasks t left join public.customers c on c.id = t.customer_id
  where t.user_id = who and t.space = which and not t.done and t.day <= today
$$;

-- Devices whose turn it is now. The work app keeps to Monday to Friday.
create function private.reminders_due() returns table (id uuid, space text, endpoint text, p256dh text, auth text, tasks jsonb)
language sql volatile set search_path = '' as $$
  with turn as (
    select d.id, private.open_tasks(d.user_id, d.space, (now() at time zone d.tz)::date) as tasks
    from public.push_devices d, lateral (select extract(hour from now() at time zone d.tz)::int as h, extract(isodow from now() at time zone d.tz)::int as dow) n
    where n.h between d.from_hour and d.to_hour and (n.h - d.from_hour) % d.every_hours = 0
      and (d.space <> 'work' or n.dow <= 5) and (d.last_sent is null or d.last_sent < now() - interval '30 minutes'))
  update public.push_devices d set last_sent = now() from turn
  where d.id = turn.id and turn.tasks is not null
  returning d.id, d.space, d.endpoint, d.p256dh, d.auth, turn.tasks
$$;

-- The same for one device right away, when its owner asks for a test
create function private.reminders_test(who uuid, device text) returns table (id uuid, space text, endpoint text, p256dh text, auth text, tasks jsonb)
language sql stable set search_path = '' as $$
  select d.id, d.space, d.endpoint, d.p256dh, d.auth, private.open_tasks(d.user_id, d.space, (now() at time zone d.tz)::date)
  from public.push_devices d where d.user_id = who and d.endpoint = device
$$;
revoke all on function private.open_tasks(uuid, text, date), private.reminders_due(), private.reminders_test(uuid, text) from public, anon, authenticated;

-- On the hour, every hour
select cron.schedule('hourly-reminders', '0 * * * *', $$
  select net.http_post(
    url := 'https://tmrgqcvvxwqockxzgfmy.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select cron_secret from private.push_config)),
    body := '{}'::jsonb, timeout_milliseconds := 30000)
$$);
