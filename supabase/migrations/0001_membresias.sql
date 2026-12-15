-- Bodega Collective · membresías y acceso a apps
-- Plan único: "full" (30.000 COP / mes) abre todas las apps.
-- BDGA Sampler: gratis, pero solo con cuenta.
-- El código de cada app vive en el bucket privado "apps" como <app>.html.

-- ── Tablas ──────────────────────────────────────────────────────────────
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'full' check (plan in ('full')),
  status text not null default 'active' check (status in ('active','canceled')),
  current_period_end timestamptz not null,
  note text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.admins enable row level security;
alter table public.memberships enable row level security;

-- ── Funciones de permiso ───────────────────────────────────────────────
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.has_active_membership()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and status = 'active' and current_period_end > now()
  );
$$;

-- ¿Puede la persona actual abrir esta app? (app = id sin extensión)
create or replace function public.can_open_app(app text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then false
    when app = 'sampler' then true
    else public.has_active_membership() or public.is_admin()
  end;
$$;

-- ── Reglas (RLS) ───────────────────────────────────────────────────────
drop policy if exists "admins: ver propio o admin" on public.admins;
create policy "admins: ver propio o admin" on public.admins
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "memberships: ver propia o admin" on public.memberships;
create policy "memberships: ver propia o admin" on public.memberships
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
-- Nadie escribe directo en memberships: solo las funciones admin_* de abajo
-- (y, más adelante, el webhook de la pasarela de pago con la llave secreta).

-- ── Estado de la persona actual ────────────────────────────────────────
create or replace function public.my_access()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'signed_in', auth.uid() is not null,
    'is_admin', public.is_admin(),
    'active', public.has_active_membership(),
    'period_end', (select current_period_end from public.memberships where user_id = auth.uid()),
    'status', (select status from public.memberships where user_id = auth.uid())
  );
$$;

-- ── Panel admin ────────────────────────────────────────────────────────
create or replace function public.admin_list_members(q text default '')
returns table (user_id uuid, email text, created_at timestamptz, status text,
               current_period_end timestamptz, active boolean, is_admin boolean, note text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text, u.created_at, m.status, m.current_period_end,
           coalesce(m.status = 'active' and m.current_period_end > now(), false),
           exists (select 1 from public.admins a where a.user_id = u.id),
           m.note
    from auth.users u
    left join public.memberships m on m.user_id = u.id
    where coalesce(q, '') = '' or u.email ilike '%' || q || '%'
    order by u.created_at desc
    limit 200;
end $$;

-- Activa o extiende la membresía N meses desde hoy (o desde su vencimiento si sigue activa).
create or replace function public.admin_grant_membership(target uuid, months int default 1, note text default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare base timestamptz; new_end timestamptz;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if months < 1 or months > 24 then raise exception 'months_out_of_range'; end if;
  select greatest(now(), coalesce(current_period_end, now())) into base
    from public.memberships where user_id = target and status = 'active';
  new_end := coalesce(base, now()) + make_interval(months => months);
  insert into public.memberships as m (user_id, plan, status, current_period_end, note, updated_at, updated_by)
    values (target, 'full', 'active', new_end, note, now(), auth.uid())
  on conflict (user_id) do update
    set status = 'active', current_period_end = new_end,
        note = coalesce(excluded.note, m.note), updated_at = now(), updated_by = auth.uid();
  return new_end;
end $$;

create or replace function public.admin_revoke_membership(target uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.memberships set status = 'canceled', current_period_end = now(),
         updated_at = now(), updated_by = auth.uid()
   where user_id = target;
end $$;

revoke all on function public.admin_list_members(text) from public, anon;
revoke all on function public.admin_grant_membership(uuid, int, text) from public, anon;
revoke all on function public.admin_revoke_membership(uuid) from public, anon;
grant execute on function public.admin_list_members(text) to authenticated;
grant execute on function public.admin_grant_membership(uuid, int, text) to authenticated;
grant execute on function public.admin_revoke_membership(uuid) to authenticated;
grant execute on function public.my_access() to authenticated;

-- ── Almacenamiento privado de las apps ─────────────────────────────────
insert into storage.buckets (id, name, public)
values ('apps', 'apps', false)
on conflict (id) do update set public = false;

drop policy if exists "apps: leer si puede abrir" on storage.objects;
create policy "apps: leer si puede abrir" on storage.objects
  for select to authenticated
  using (bucket_id = 'apps' and public.can_open_app(split_part(name, '.', 1)));
-- Sin políticas de insert/update/delete: solo se sube con la llave secreta.
