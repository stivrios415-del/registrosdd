-- =====================================================================
-- Danilo · Registro de Negocio — Esquema de base de datos
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → Run
-- Cada fila pertenece a un usuario (user_id) y está protegida con RLS:
-- solo el dueño de la sesión puede ver o modificar sus datos.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Construcciones ----------
create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre        text not null,
  cliente       text default '',
  ubicacion     text default '',
  valor         numeric(14,2) not null default 0 check (valor >= 0),
  estado        text not null default 'En curso' check (estado in ('En curso','Pausada','Terminada')),
  fecha_inicio  date,
  notas         text default '',
  created_at    timestamptz not null default now()
);

-- ---------- Trabajadores ----------
create table if not exists public.workers (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre         text not null,
  cargo          text default '',
  documento      text default '',
  telefono       text default '',
  salario        numeric(14,2) not null default 0 check (salario >= 0),
  fecha_ingreso  date,
  project_id     uuid references public.projects (id) on delete set null,
  activo         boolean not null default true,
  notas          text default '',
  created_at     timestamptz not null default now()
);

-- ---------- Movimientos (ingresos = ganancias, gastos = pérdidas) ----------
create table if not exists public.movements (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo         text not null check (tipo in ('ingreso','gasto')),
  monto        numeric(14,2) not null check (monto >= 0),
  concepto     text not null,
  categoria    text not null default '',
  project_id   uuid references public.projects (id) on delete set null,
  worker_id    uuid references public.workers (id) on delete set null,
  nomina_mes   text,            -- 'YYYY-MM' cuando es un pago de nómina
  fecha        date not null default current_date,
  notas        text default '',
  created_at   timestamptz not null default now()
);

-- ---------- Ajustes del negocio ----------
create table if not exists public.settings (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  moneda      text not null default 'USD',
  empresa     text not null default 'Danilo Construcciones',
  updated_at  timestamptz not null default now()
);

-- Índices
create index if not exists projects_user_idx  on public.projects (user_id);
create index if not exists workers_user_idx   on public.workers (user_id);
create index if not exists movements_user_idx on public.movements (user_id, fecha desc);
create index if not exists movements_proj_idx on public.movements (project_id);
-- Evita registrar dos veces la nómina de un trabajador en el mismo mes
create unique index if not exists movements_nomina_unica
  on public.movements (worker_id, nomina_mes) where worker_id is not null and nomina_mes is not null;

-- ---------- Seguridad (Row Level Security) ----------
alter table public.projects  enable row level security;
alter table public.workers   enable row level security;
alter table public.movements enable row level security;
alter table public.settings  enable row level security;

do $$
declare t text;
begin
  foreach t in array array['projects','workers','movements','settings'] loop
    execute format('drop policy if exists "dueno_select" on public.%I', t);
    execute format('drop policy if exists "dueno_insert" on public.%I', t);
    execute format('drop policy if exists "dueno_update" on public.%I', t);
    execute format('drop policy if exists "dueno_delete" on public.%I', t);
    execute format('create policy "dueno_select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dueno_insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dueno_update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dueno_delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Permisos de tabla para usuarios con sesión (los anónimos no tienen acceso)
revoke all on public.projects, public.workers, public.movements, public.settings from anon;
grant select, insert, update, delete on public.projects, public.workers, public.movements, public.settings to authenticated;
