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

-- The recipe app. People share a home ("kitchen"); everyone in it sees and edits its recipes.
create table public.kitchens (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and length(name) between 1 and 60),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.kitchen_members (
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (kitchen_id, user_id)
);
create index kitchen_members_user on public.kitchen_members (user_id);
-- Only a fingerprint of the invite code is kept, so the code can't be read back from here.
create table public.kitchen_invites (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email like '%_@_%' and length(email) <= 254),
  code_hash text not null unique,
  created_by uuid references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  unique (kitchen_id, email)
);
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 150),
  cuisine text not null default '' check (length(cuisine) <= 30),
  serves smallint check (serves between 1 and 99),
  ingredients text not null default '' check (length(ingredients) <= 10000),
  -- [{text, method, minutes}]
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 60 and length(steps::text) <= 40000),
  notes text not null default '' check (length(notes) <= 5000),
  source text not null default '' check (source = '' or (source ~* '^https?://' and length(source) <= 1000)),
  -- File names in Storage, the first one is the cover
  photos jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 10 and length(photos::text) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipes_kitchen on public.recipes (kitchen_id, created_at desc);

create function private.in_kitchen(k uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kitchen_members m where m.kitchen_id = k and m.user_id = (select auth.uid()))
$$;
create function private.made_kitchen(k uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kitchens x where x.id = k and x.created_by = (select auth.uid()))
$$;
revoke all on function private.in_kitchen(uuid), private.made_kitchen(uuid) from public, anon;
grant execute on function private.in_kitchen(uuid), private.made_kitchen(uuid) to authenticated;

alter table public.kitchens enable row level security;
alter table public.kitchen_members enable row level security;
alter table public.kitchen_invites enable row level security;
alter table public.recipes enable row level security;
revoke all on public.kitchens, public.kitchen_members, public.kitchen_invites, public.recipes from anon, authenticated;

create policy "members see their homes" on public.kitchens for select to authenticated using (private.in_kitchen(id));
create policy "members rename their homes" on public.kitchens for update to authenticated using (private.in_kitchen(id)) with check (private.in_kitchen(id));
grant select, update (name) on public.kitchens to authenticated;

create policy "members see each other" on public.kitchen_members for select to authenticated using (private.in_kitchen(kitchen_id));
create policy "people change their own name" on public.kitchen_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "people leave, and the maker removes others" on public.kitchen_members for delete to authenticated
  using ((user_id = (select auth.uid())) <> private.made_kitchen(kitchen_id));
grant select, delete, update (name) on public.kitchen_members to authenticated;

create policy "members see invites" on public.kitchen_invites for select to authenticated using (private.in_kitchen(kitchen_id));
create policy "members cancel invites" on public.kitchen_invites for delete to authenticated using (private.in_kitchen(kitchen_id));
grant select (id, kitchen_id, email, expires_at), delete on public.kitchen_invites to authenticated;

create policy "members share recipes" on public.recipes for all to authenticated
  using (private.in_kitchen(kitchen_id)) with check (private.in_kitchen(kitchen_id));
grant select, delete on public.recipes to authenticated;
grant insert (id, kitchen_id, title, cuisine, serves, ingredients, steps, notes, source, photos) on public.recipes to authenticated;
grant update (title, cuisine, serves, ingredients, steps, notes, source, photos) on public.recipes to authenticated;

create function private.touch_recipe() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch_recipe before update on public.recipes for each row execute function private.touch_recipe();
create function private.limit_recipes() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.recipes where kitchen_id = new.kitchen_id) >= 1000 then
    raise exception 'This home has reached the limit of 1000 recipes' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.touch_recipe(), private.limit_recipes() from public, anon, authenticated;
create trigger limit_recipes before insert on public.recipes for each row execute function private.limit_recipes();

-- Start a home
create function public.create_kitchen(home text, me text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k uuid; u uuid := auth.uid();
begin
  if u is null then raise exception 'Sign in first' using errcode = 'P0001'; end if;
  if (select count(*) from public.kitchen_members where user_id = u) >= 5 then raise exception 'You can be in 5 homes at most' using errcode = 'P0001'; end if;
  insert into public.kitchens (name, created_by) values (btrim(home), u) returning id into k;
  insert into public.kitchen_members (kitchen_id, user_id, name) values (k, u, btrim(me));
  return k;
end $$;
-- Invite someone by email. Returns a code for the link, shown once. When the owner of the apps
-- invites, that email may also create an account.
create function public.invite_to_kitchen(home uuid, address text) returns text
language plpgsql security definer set search_path = '' as $$
declare code text := encode(extensions.gen_random_bytes(20), 'hex'); e text := lower(btrim(address)); u uuid := auth.uid();
begin
  if u is null or not private.in_kitchen(home) then raise exception 'This is not your home' using errcode = 'P0001'; end if;
  if (select count(*) from public.kitchen_invites where kitchen_id = home) >= 20 then raise exception 'Too many open invites' using errcode = 'P0001'; end if;
  if exists (select 1 from public.kitchen_members m join auth.users x on x.id = m.user_id where m.kitchen_id = home and lower(x.email) = e) then
    raise exception 'This person is already here' using errcode = 'P0001';
  end if;
  insert into public.kitchen_invites (kitchen_id, email, code_hash, created_by) values (home, e, encode(extensions.digest(code, 'sha256'), 'hex'), u)
    on conflict (kitchen_id, email) do update set code_hash = excluded.code_hash, created_by = excluded.created_by, expires_at = now() + interval '7 days';
  if private.is_owner() then insert into public.invites (email) values (e) on conflict do nothing; end if;
  return code;
end $$;
-- Join with the code, from the account the invite was made for
create function private.join_kitchen(who uuid, code text, me text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.kitchen_invites; k uuid;
begin
  select * into i from public.kitchen_invites where code_hash = encode(extensions.digest(code, 'sha256'), 'hex') and expires_at > now() for update;
  if i.id is null then raise exception 'This invite has expired or was already used' using errcode = 'P0001'; end if;
  if not exists (select 1 from auth.users where id = who and lower(email) = i.email and email_confirmed_at is not null) then
    raise exception 'This invite is for another email address' using errcode = 'P0001'; end if;
  if (select count(*) from public.kitchen_members where kitchen_id = i.kitchen_id) >= 12 then raise exception 'This home is full' using errcode = 'P0001'; end if;
  insert into public.kitchen_members (kitchen_id, user_id, name) values (i.kitchen_id, who, btrim(me)) on conflict do nothing;
  delete from public.kitchen_invites where id = i.id;
  return i.kitchen_id;
end $$;
create function public.accept_invite(code text, me text) returns uuid
language sql security definer set search_path = '' as $$ select private.join_kitchen(auth.uid(), code, me) $$;
revoke all on function private.join_kitchen(uuid, text, text) from public, anon, authenticated;
revoke all on function public.create_kitchen(text, text), public.invite_to_kitchen(uuid, text), public.accept_invite(text, text) from public, anon;
grant execute on function public.create_kitchen(text, text), public.invite_to_kitchen(uuid, text), public.accept_invite(text, text) to authenticated;

-- Photos: a private area with one folder per home
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('recipes', 'recipes', false, 3145728, array['image/jpeg']);
create function private.photo_room(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kitchen_members m where m.user_id = (select auth.uid()) and m.kitchen_id::text = folder)
$$;
create function private.photo_space(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 300 * 1024 * 1024 and count(*) < 4000
  from storage.objects o where o.bucket_id = 'recipes' and (storage.foldername(o.name))[1] = folder
$$;
revoke all on function private.photo_room(text), private.photo_space(text) from public, anon;
grant execute on function private.photo_room(text), private.photo_space(text) to authenticated;
create policy "homes see their photos" on storage.objects for select to authenticated using (bucket_id = 'recipes' and private.photo_room((storage.foldername(name))[1]));
create policy "homes add photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipes' and private.photo_room((storage.foldername(name))[1]) and private.photo_space((storage.foldername(name))[1]));
create policy "homes delete their photos" on storage.objects for delete to authenticated using (bucket_id = 'recipes' and private.photo_room((storage.foldername(name))[1]));

-- Messages from the contact form on zhar.work, kept for 90 days. Only the server can read them.
create table private.messages (
  id bigint generated always as identity primary key,
  name text not null, email text not null, message text not null,
  sender text not null, -- a fingerprint of the internet address, to stop floods
  sent boolean not null default false,
  tries smallint not null default 0,
  created_at timestamptz not null default now()
);
create index messages_recent on private.messages (created_at);
alter table private.messages enable row level security;
revoke all on private.messages from public, anon, authenticated;
create function private.take_message(n text, e text, m text, ip text) returns setof private.messages
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  select encode(extensions.digest(ip || cron_secret, 'sha256'), 'hex') into s from private.push_config;
  if (select count(*) from private.messages where sender = s and created_at > now() - interval '1 hour') >= 5
    or (select count(*) from private.messages where created_at > now() - interval '1 day') >= 60 then return; end if;
  return query insert into private.messages (name, email, message, sender) values (n, e, m, s) returning *;
end $$;
revoke all on function private.take_message(text, text, text, text) from public, anon, authenticated;
select cron.schedule('contact-messages', '20 */6 * * *', $$
  delete from private.messages where created_at < now() - interval '90 days';
  select net.http_post(
    url := 'https://tmrgqcvvxwqockxzgfmy.supabase.co/functions/v1/contact',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select cron_secret from private.push_config)),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from private.messages where not sent and tries < 8)
$$);

-- The game (trivia/): rooms hold the whole game, answers included, so only the "trivia" function can read them.
create table private.trivia_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{4}$'),
  maker text not null,
  v integer not null default 1,
  g jsonb not null,
  created_at timestamptz not null default now(),
  touched_at timestamptz not null default now()
);
create index trivia_rooms_made on private.trivia_rooms (created_at);
alter table private.trivia_rooms enable row level security;
revoke all on private.trivia_rooms from public, anon, authenticated;
select cron.schedule('trivia-rooms', '40 * * * *', $$delete from private.trivia_rooms where touched_at < now() - interval '12 hours'$$);

-- The game's scoreboard: one row for each nickname and day (Singapore time). Only the "trivia" function reads or writes it.
create table private.trivia_scores (
  key text not null,
  day date not null,
  name text not null,
  points integer not null default 0,
  wins integer not null default 0,
  games integer not null default 0,
  solved integer not null default 0,
  correct integer not null default 0,
  primary key (key, day)
);
alter table private.trivia_scores enable row level security;
revoke all on private.trivia_scores from public, anon, authenticated;

-- Phrases that a weekly task adds to the game. The phrases in content.js and more.js are listed too, not active, so that none is added twice.
create table private.trivia_phrases (
  id integer generated always as identity primary key,
  phrase text not null unique check (phrase ~ '^[A-Z]{1,11}( [A-Z]{1,11})*$' and length(phrase) between 5 and 32),
  category text not null check (category in ('Food', 'Places', 'History', 'Singlish', 'Everyday life', 'Nature')),
  clue text not null check (length(clue) between 6 and 100),
  fact text not null check (length(fact) between 10 and 130),
  source text,
  active boolean not null default true,
  added_at timestamptz not null default now()
);
alter table private.trivia_phrases enable row level security;
revoke all on private.trivia_phrases from public, anon, authenticated;

-- Towkay (towkay/): one row for each room. Only the "towkay" function can read it, because it holds the bids and the card deck.
create table private.towkay_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{4}$'),
  maker text not null,
  v integer not null default 1,
  g jsonb not null,
  created_at timestamptz not null default now(),
  touched_at timestamptz not null default now()
);
create index towkay_rooms_made on private.towkay_rooms (created_at);
alter table private.towkay_rooms enable row level security;
revoke all on private.towkay_rooms from public, anon, authenticated;
select cron.schedule('towkay-rooms', '45 * * * *', $$delete from private.towkay_rooms where touched_at < now() - interval '12 hours'$$);

-- Shophouse (shophouse/): one row for each company. Its save code is the only key to it, so only the "shophouse" function can read this table.
create table private.shophouse_saves (
  code text primary key check (code ~ '^[A-Z0-9]{12}$'),
  maker text not null,
  name text not null,
  v integer not null default 1,
  s jsonb not null,
  day integer not null default 1,
  worth bigint,
  d30 bigint,
  d100 bigint,
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  touched_at timestamptz not null default now()
);
create index shophouse_saves_made on private.shophouse_saves (created_at);
create index shophouse_saves_worth on private.shophouse_saves (worth desc);
alter table private.shophouse_saves enable row level security;
revoke all on private.shophouse_saves from public, anon, authenticated;
select cron.schedule('shophouse-saves', '50 3 * * *', $$delete from private.shophouse_saves where touched_at < now() - interval '90 days' or (day < 3 and touched_at < now() - interval '7 days')$$);

-- Shophouse for two: a room holds the city that two companies share. The invite code opens it for the second player only once.
create table private.shophouse_rooms (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  world jsonb not null,
  gone jsonb not null default '[]',
  mail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  touched_at timestamptz not null default now()
);
alter table private.shophouse_rooms enable row level security;
revoke all on private.shophouse_rooms from public, anon, authenticated;
alter table private.shophouse_saves add column room text references private.shophouse_rooms (code);
create index shophouse_saves_room on private.shophouse_saves (room);
select cron.schedule('shophouse-rooms', '55 3 * * *', $$delete from private.shophouse_rooms r where not exists (select 1 from private.shophouse_saves s where s.room = r.code)$$);
