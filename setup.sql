-- Вкъщи: таблици за Supabase. Пусни веднъж в SQL Editor на проекта.
-- Достъпът е само с правилния семеен код (заглавка x-family), проверяван от Row Level Security.

create table if not exists public.stores (
  id text primary key,
  family text not null,
  name text not null,
  domain text,
  color text,
  grp text default 'other',
  ord int default 100,
  hidden boolean default false,
  updated_at timestamptz default now()
);

create table if not exists public.items (
  id text primary key,
  family text not null,
  name text not null,
  qty text default '',
  note text default '',
  store_id text,
  added_by text,
  created_at timestamptz default now(),
  done boolean default false,
  done_by text,
  done_at timestamptz,
  updated_at timestamptz default now()
);

create index if not exists items_family on public.items(family);
create index if not exists stores_family on public.stores(family);

create or replace function public.req_family() returns text
language sql stable as $$
  select coalesce(current_setting('request.headers', true)::json ->> 'x-family', '')
$$;

alter table public.stores enable row level security;
alter table public.items  enable row level security;

drop policy if exists family_stores on public.stores;
create policy family_stores on public.stores for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());

drop policy if exists family_items on public.items;
create policy family_items on public.items for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());

-- Data API access for the app (the project was created with "grant API access automatically" off)
grant usage on schema public to anon;
grant select, insert, update, delete on public.stores, public.items to anon;
grant execute on function public.req_family() to anon;

-- ===== Задачи (v2) =====
create table if not exists public.tasks (
  id text primary key,
  family text not null,
  title text not null,
  assignee text default 'all',
  created_by text,
  created_at timestamptz default now(),
  due_date date,
  due_time time,
  remind boolean default true,
  repeat text default 'none',
  next_id text,
  done boolean default false,
  done_by text,
  done_at timestamptz,
  updated_at timestamptz default now()
);
create index if not exists tasks_family on public.tasks(family);
alter table public.tasks enable row level security;
drop policy if exists family_tasks on public.tasks;
create policy family_tasks on public.tasks for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());
grant select, insert, update, delete on public.tasks to anon;
-- ===== v2.1: ключ (family, id), за да има повече от едно семейство =====
-- Връщане: alter table public.X drop constraint X_pkey, add primary key (id);
delete from public.stores where family like 'test%';
delete from public.items  where family like 'test%';
delete from public.tasks  where family like 'test%';
alter table public.stores drop constraint if exists stores_pkey, add primary key (family, id);
alter table public.items  drop constraint if exists items_pkey,  add primary key (family, id);
alter table public.tasks  drop constraint if exists tasks_pkey,  add primary key (family, id);
-- ===== Известия (v3) =====
alter table public.tasks add column if not exists reminded_for text;
create table if not exists public.push_subs (
  endpoint text primary key,
  family text not null,
  person text not null,
  sub jsonb not null,
  created_at timestamptz default now()
);
alter table public.push_subs enable row level security;
drop policy if exists family_push on public.push_subs;
create policy family_push on public.push_subs for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());
grant select, insert, update, delete on public.push_subs to anon;
-- ключовете за известията: само за сървърната функция
create table if not exists public.push_config (id int primary key, public_key text not null, private_key text not null);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
-- проверка на задачите всяка минута
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('vk-remind') where exists (select 1 from cron.job where jobname = 'vk-remind');
select cron.schedule('vk-remind', '* * * * *', $$
  select net.http_post(url := 'https://ohsqdqcqhzhuvsebdzof.supabase.co/functions/v1/push',
    body := '{"action":"due"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)
$$);

-- сървърната функция (service_role) има нужда от достъп
grant usage on schema public to service_role;
grant select, insert, update, delete on public.tasks, public.push_subs, public.push_config to service_role;
-- ===== Календар (v4) =====
create table if not exists public.events (
  id text not null,
  family text not null,
  title text not null,
  person text default 'all',
  date date not null,
  all_day boolean default false,
  start_time time,
  end_time time,
  remind_min int,
  repeat text default 'none',
  created_by text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  reminded_for text,
  primary key (family, id)
);
create index if not exists events_family on public.events (family);
alter table public.events enable row level security;
drop policy if exists family_events on public.events;
create policy family_events on public.events for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());
grant select, insert, update, delete on public.events to anon;
grant select, insert, update, delete on public.events to service_role;
select 'ok' as done;
-- ===== Агенти (v5) =====
create table if not exists public.agent_keys (
  id text primary key default gen_random_uuid()::text,
  family text not null,
  name text not null,
  scope text not null check (scope in ('read', 'write')),
  key_hash text not null unique,
  key_hint text,
  created_by text,
  created_at timestamptz default now(),
  last_used timestamptz,
  revoked boolean default false
);
alter table public.agent_keys enable row level security;
drop policy if exists family_agent_keys on public.agent_keys;
create policy family_agent_keys on public.agent_keys for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());
grant select, insert, update, delete on public.agent_keys to anon;
grant select, insert, update, delete on public.agent_keys, public.items, public.stores to service_role;
select 'ok' as done;
-- ===== Бележки (v6) =====
create table if not exists public.notes (
  id text not null,
  family text not null,
  title text default '',
  body text default '',
  color text default 'yellow',
  pinned boolean default false,
  created_by text,
  created_at timestamptz default now(),
  updated_by text,
  updated_at timestamptz default now(),
  primary key (family, id)
);
alter table public.notes enable row level security;
drop policy if exists family_notes on public.notes;
create policy family_notes on public.notes for all
  using (length(family) >= 20 and family = public.req_family())
  with check (length(family) >= 20 and family = public.req_family());
grant select, insert, update, delete on public.notes to anon, service_role;
select 'ok' as done;
