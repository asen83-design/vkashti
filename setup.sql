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
