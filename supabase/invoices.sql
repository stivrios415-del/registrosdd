-- =====================================================================
-- Recibos / Invoices — ejecutar UNA vez en Supabase → SQL Editor → Run
-- (después de schema.sql)
-- =====================================================================

create table if not exists public.invoices (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  numero        integer not null,
  fecha         date not null default current_date,
  empresa       text not null default 'GHC DRYWALL LLC',
  empresa_dir   text default '',
  bill_to       text default '',
  ship_to       text default '',
  po_number     text default '',
  terms         text default '',
  rep           text default '',
  ship          text default '',
  via           text default '',
  fob           text default '',
  proyecto      text default '',
  items         jsonb not null default '[]'::jsonb,  -- [{qty, code, desc, price}]
  total         numeric(14,2) not null default 0,
  project_id    uuid references public.projects (id) on delete set null,
  movement_id   uuid references public.movements (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (user_id, numero)
);

create index if not exists invoices_user_idx on public.invoices (user_id, numero desc);

alter table public.invoices enable row level security;

drop policy if exists "dueno_select" on public.invoices;
drop policy if exists "dueno_insert" on public.invoices;
drop policy if exists "dueno_update" on public.invoices;
drop policy if exists "dueno_delete" on public.invoices;
create policy "dueno_select" on public.invoices for select to authenticated using ((select auth.uid()) = user_id);
create policy "dueno_insert" on public.invoices for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dueno_update" on public.invoices for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dueno_delete" on public.invoices for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.invoices from anon;
grant select, insert, update, delete on public.invoices to authenticated;
