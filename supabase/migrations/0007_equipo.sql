-- Bodega Collective · cuenta maestra y equipo de admins (reemplaza a los "vendedores" de 0006)
--
-- Cómo funciona:
-- - Hay UNA cuenta maestra (admins.is_master). Solo ella crea, pausa y quita admins,
--   da o quita membresías, pone las llaves Wompi de Bodega y el precio, y marca comisiones.
-- - Cada admin usa todas las apps gratis, sube productos y eventos y ve todo el inventario,
--   pero solo edita o borra lo que subió él (campo "owner" del documento, lo pone la base).
-- - Un admin cobra sus productos con SU propia cuenta Wompi (llaves en su fila de admins).
--   Sin Wompi conectado no puede subir productos (error "wompi_required").
-- - El dinero sigue al dueño: productos de la maestra (o sin dueño, los de antes) → Wompi de
--   Bodega; productos de un admin → Wompi del admin, y Bodega le factura su comisión.
-- - Cada admin ve solo los pedidos de sus productos y cambia el estado solo de esos.
-- Los secretos de Wompi nunca salen de la base.

-- ── Admins: datos, comisión y llaves propias ──────────────────────────
alter table public.admins add column if not exists is_master boolean not null default false;
alter table public.admins add column if not exists name text;
alter table public.admins add column if not exists legal_id text;
alter table public.admins add column if not exists phone text;
alter table public.admins add column if not exists commission_pct numeric(5,2) not null default 0;
alter table public.admins add column if not exists public_key text;
alter table public.admins add column if not exists integrity_secret text;
alter table public.admins add column if not exists events_secret text;
alter table public.admins add column if not exists active boolean not null default true;
alter table public.admins add column if not exists added_by uuid references auth.users(id) on delete set null;
alter table public.admins add column if not exists updated_at timestamptz not null default now();
alter table public.admins drop constraint if exists admins_name_check;
alter table public.admins add constraint admins_name_check check (name is null or length(trim(name)) between 1 and 80);
alter table public.admins drop constraint if exists admins_legal_id_check;
alter table public.admins add constraint admins_legal_id_check check (legal_id is null or length(legal_id) <= 40);
alter table public.admins drop constraint if exists admins_phone_check;
alter table public.admins add constraint admins_phone_check check (phone is null or length(phone) <= 40);
alter table public.admins drop constraint if exists admins_commission_check;
alter table public.admins add constraint admins_commission_check check (commission_pct >= 0 and commission_pct <= 100);
create unique index if not exists admins_one_master on public.admins ((true)) where is_master;

-- La cuenta maestra es el admin más antiguo (hoy, el único).
update public.admins set is_master = true, active = true
 where user_id = (select user_id from public.admins order by created_at, user_id limit 1)
   and not exists (select 1 from public.admins where is_master);

-- Nadie lee los secretos: solo columnas sin llaves, y solo la propia fila o la maestra.
revoke select on public.admins from anon, authenticated;
grant select (user_id, created_at, is_master, name, commission_pct, active) on public.admins to authenticated;

-- ── Permisos ──────────────────────────────────────────────────────────
-- Admin = fila activa (o la maestra). Un admin en pausa pierde todo, también las apps gratis.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and (active or is_master));
$$;
create or replace function public.is_master()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and is_master);
$$;
-- ¿Puede vender? La maestra siempre (cobra con Bodega); un admin, si está activo y tiene sus 3 llaves.
create or replace function public.staff_ready(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.user_id = u and (a.is_master or
    (a.active and a.public_key is not null and a.integrity_secret is not null and a.events_secret is not null)));
$$;
revoke all on function public.staff_ready(uuid) from public, anon, authenticated;
grant execute on function public.is_master() to authenticated;

drop policy if exists "admins: ver propio o admin" on public.admins;
create policy "admins: ver propio o maestra" on public.admins
  for select to authenticated using (user_id = auth.uid() or public.is_master());
drop policy if exists "memberships: ver propia o admin" on public.memberships;
create policy "memberships: ver propia o maestra" on public.memberships
  for select to authenticated using (user_id = auth.uid() or public.is_master());
drop policy if exists "payments: ver propios o admin" on public.payments;
create policy "payments: ver propios o maestra" on public.payments
  for select to authenticated using (user_id = auth.uid() or public.is_master());

create or replace function public.my_access()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'signed_in', auth.uid() is not null,
    'is_admin', public.is_admin(),
    'is_master', public.is_master(),
    'ready', public.staff_ready(auth.uid()),
    'active', public.has_active_membership(),
    'period_end', (select current_period_end from public.memberships where user_id = auth.uid()),
    'status', (select status from public.memberships where user_id = auth.uid())
  );
$$;

-- ── Tienda: cada producto y evento tiene dueño ─────────────────────────
-- Pedido o: ¿todos sus productos son del vendedor u? (seller = uid del admin; "" = Bodega)
create or replace function public.order_owned(o jsonb, u text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(bool_and(coalesce(p.data ->> 'seller', o ->> 'seller', '') = u), false)
    from jsonb_array_elements(case when jsonb_typeof(o -> 'lines') = 'array' then o -> 'lines' else '[]'::jsonb end) l
    left join public.shop_docs p on p.coll = 'products' and p.id = l ->> 'id';
$$;
create or replace function public.staff_owns_order(oid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_docs d where d.coll = 'orders' and d.data -> 'list' ? oid
                  and public.order_owned(d.data -> 'list' -> oid, auth.uid()::text));
$$;
revoke all on function public.order_owned(jsonb, text) from public, anon, authenticated;
revoke all on function public.staff_owns_order(text) from public, anon, authenticated;

create or replace function public.shop_can_read(c text, i text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when c in ('products','events','sales','orderstatus') then true
    when c = 'orders' then (auth.uid() is not null and i = auth.uid()::text) or public.is_master()
    else public.is_master() end;
$$;
-- d = datos de la fila: la que ya existe (update/delete) o la nueva, ya con su dueño (insert).
create or replace function public.shop_can_write(c text, i text, d jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when c in ('products','events') then public.is_master()
      or (public.is_admin() and coalesce(d ->> 'owner', '') = coalesce(auth.uid()::text, '-'))
    when c in ('orders','sales') then (auth.uid() is not null and i = auth.uid()::text) or public.is_master()
    when c = 'orderstatus' then public.is_master() or (public.is_admin() and public.staff_owns_order(i))
    else public.is_master() end;
$$;
create or replace function public.shop_can_delete(c text, d jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select case when c in ('products','events') then public.shop_can_write(c, null, d) else public.is_master() end;
$$;

drop policy if exists shop_docs_select on public.shop_docs;
drop policy if exists shop_docs_insert on public.shop_docs;
drop policy if exists shop_docs_update on public.shop_docs;
drop policy if exists shop_docs_delete on public.shop_docs;
create policy shop_docs_select on public.shop_docs for select using (public.shop_can_read(coll, id));
create policy shop_docs_insert on public.shop_docs for insert with check (public.shop_can_write(coll, id, data));
create policy shop_docs_update on public.shop_docs for update using (public.shop_can_write(coll, id, data)) with check (public.shop_can_write(coll, id, data));
create policy shop_docs_delete on public.shop_docs for delete using (public.shop_can_delete(coll, data));
drop function if exists public.shop_can_write(text, text);

-- El dueño lo pone la base: quien sube es el dueño, y nunca cambia al editar.
-- En productos, "seller" = dueño si es un admin ("" si es la maestra): con eso se cobra.
create or replace function public.shop_docs_owner()
returns trigger language plpgsql security definer set search_path = public as $$
declare u text := auth.uid()::text; m boolean;
begin
  if new.coll not in ('products','events') then return new; end if;
  if tg_op = 'UPDATE' then
    -- Cambios hechos desde la base (SQL) o al quitar un admin: se respeta el dueño que traen.
    if u is null or current_setting('bdga.owner_move', true) = '1' then return new; end if;
    new.data := new.data - 'owner' - 'seller';
    if old.data ? 'owner' then new.data := new.data || jsonb_build_object('owner', old.data -> 'owner'); end if;
    if new.coll = 'products' then new.data := new.data || jsonb_build_object('seller', coalesce(old.data ->> 'seller', '')); end if;
    return new;
  end if;
  if u is null then return new; end if;
  m := public.is_master();
  if new.coll = 'products' and not m and public.is_admin() and not public.staff_ready(auth.uid())
     and not exists (select 1 from public.shop_docs x where x.coll = new.coll and x.id = new.id) then
    raise exception 'wompi_required' using errcode = '42501';
  end if;
  new.data := coalesce(new.data, '{}'::jsonb) - 'owner' - 'seller' || jsonb_build_object('owner', u);
  if new.coll = 'products' then new.data := new.data || jsonb_build_object('seller', case when m then '' else u end); end if;
  return new;
end $$;
drop trigger if exists shop_docs_owner on public.shop_docs;
create trigger shop_docs_owner before insert or update on public.shop_docs
  for each row execute function public.shop_docs_owner();

-- Fotos de la tienda: cualquier admin sube; cambia o borra solo las suyas (la maestra, todas).
drop policy if exists shop_img_update on storage.objects;
drop policy if exists shop_img_delete on storage.objects;
create policy shop_img_update on storage.objects for update to authenticated
  using (bucket_id = 'shop' and (public.is_master() or (public.is_admin() and owner = auth.uid())));
create policy shop_img_delete on storage.objects for delete to authenticated
  using (bucket_id = 'shop' and (public.is_master() or (public.is_admin() and owner = auth.uid())));

-- Pedidos que ve cada admin: solo los de sus productos (la maestra, todos).
create or replace function public.staff_orders()
returns json language plpgsql stable security definer set search_path = public as $$
declare m boolean := public.is_master(); u text := auth.uid()::text;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(json_agg(x order by (x ->> 'createdAt')::numeric desc nulls last), '[]'::json) from (
    select l.value || jsonb_build_object('id', l.key) as x
      from public.shop_docs d, jsonb_each(case when jsonb_typeof(d.data -> 'list') = 'object' then d.data -> 'list' else '{}'::jsonb end) l
     where d.coll = 'orders' and (m or public.order_owned(l.value, u))) q);
end $$;
revoke all on function public.staff_orders() from public, anon;
grant execute on function public.staff_orders() to authenticated;

-- ── Lista pública de quién vende (nombre y si ya puede cobrar) ─────────
create or replace function public.shop_sellers_public()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', a.user_id::text,
           'name', coalesce(a.name, 'Bodega Collective'),
           'ready', public.staff_ready(a.user_id),
           'test', coalesce(a.public_key like 'pub_test_%', false)) order by a.name), '[]'::json)
  from public.admins a where not a.is_master;
$$;

-- ── Pagos: el dinero sigue al dueño del producto ───────────────────────
create or replace function public.pay_order_start(oid text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare s public.pay_settings; v public.admins; o jsonb; l jsonb; p jsonb; q int; sub bigint := 0; ship bigint;
        ref text; cents bigint; st text; sid text; first boolean := true; pk text; isec text; pct numeric := 0; comm bigint := 0;
begin
  if auth.uid() is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  select * into s from public.pay_settings where id = 1;
  select d.data -> 'list' -> oid into o from public.shop_docs d where d.coll = 'orders' and d.id = auth.uid()::text;
  if o is null then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  select d.data ->> 'status' into st from public.shop_docs d where d.coll = 'orderstatus' and d.id = oid;
  if st in ('paid','shipped','delivered') then raise exception 'order_already_paid'; end if;
  if st = 'cancelled' then raise exception 'order_cancelled'; end if;
  for l in select * from jsonb_array_elements(coalesce(o -> 'lines', '[]'::jsonb)) loop
    q := floor(coalesce((l ->> 'qty')::numeric, 0));
    if q <= 0 then continue; end if;
    select d.data into p from public.shop_docs d where d.coll = 'products' and d.id = l ->> 'id';
    if p is null or coalesce((p ->> 'price')::numeric, 0) <= 0 then raise exception 'product_unavailable: %', l ->> 'id'; end if;
    if first then sid := nullif(p ->> 'seller', ''); first := false;
    elsif sid is distinct from nullif(p ->> 'seller', '') then raise exception 'mixed_sellers'; end if;
    sub := sub + round((p ->> 'price')::numeric) * q;
  end loop;
  if sub <= 0 then raise exception 'order_empty'; end if;
  if sid is not null then
    select * into v from public.admins where user_id::text = sid;
    if found and v.is_master then sid := null; end if;
  end if;
  if sid is null then
    if s.public_key is null or s.integrity_secret is null or s.events_secret is null then raise exception 'payments_not_configured'; end if;
    pk := s.public_key; isec := s.integrity_secret;
  else
    if v.user_id is null or not v.active or v.public_key is null or v.integrity_secret is null or v.events_secret is null then
      raise exception 'seller_not_ready';
    end if;
    pk := v.public_key; isec := v.integrity_secret; pct := v.commission_pct;
    comm := round(sub * pct / 100.0) * 100;
  end if;
  ship := case when sub >= s.free_shipping_from_cop then 0 else s.shipping_cop end;
  cents := (sub + ship) * 100;
  ref := 'bc-o-' || left(regexp_replace(oid, '[^A-Za-z0-9-]', '', 'g'), 40) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 8);
  insert into public.payments (reference, kind, user_id, order_id, amount_cents, seller_id, subtotal_cents, shipping_cents, commission_pct, commission_cents)
    values (ref, 'order', auth.uid(), oid, cents, sid, sub * 100, ship * 100, case when sid is null then null else pct end, comm);
  return public.pay_checkout_with(ref, cents, pk, isec);
end $$;

create or replace function public.pay_webhook(body jsonb)
returns json language plpgsql volatile security definer set search_path = public, extensions as $$
declare sec text; tx jsonb; props text := ''; prop text; sum text; pay public.payments;
        newst text; base timestamptz; was text;
begin
  if body ->> 'event' is distinct from 'transaction.updated' then return json_build_object('ok', true, 'ignored', body ->> 'event'); end if;
  tx := body -> 'data' -> 'transaction';
  select * into pay from public.payments where reference = tx ->> 'reference' for update;
  if not found then return json_build_object('ok', true, 'ignored', 'unknown_reference'); end if;
  if pay.seller_id is null then select events_secret into sec from public.pay_settings where id = 1;
  else select events_secret into sec from public.admins where user_id::text = pay.seller_id; end if;
  if sec is null then return json_build_object('ok', false, 'error', 'not_configured'); end if;
  for prop in select jsonb_array_elements_text(coalesce(body -> 'signature' -> 'properties', '[]'::jsonb)) loop
    props := props || coalesce((body -> 'data') #>> string_to_array(prop, '.'), '');
  end loop;
  sum := encode(extensions.digest(props || coalesce(body ->> 'timestamp', '') || sec, 'sha256'), 'hex');
  if props = '' or lower(coalesce(body -> 'signature' ->> 'checksum', '')) <> sum then
    return json_build_object('ok', false, 'error', 'bad_signature');
  end if;
  was := pay.status;
  newst := upper(coalesce(tx ->> 'status', ''));
  if newst not in ('PENDING','APPROVED','DECLINED','VOIDED','ERROR') then newst := 'ERROR'; end if;
  if newst = 'APPROVED' and ((tx ->> 'amount_in_cents')::bigint is distinct from pay.amount_cents or coalesce(tx ->> 'currency', 'COP') <> 'COP') then
    update public.payments set status = 'ERROR', detail = 'amount_mismatch: ' || coalesce(tx ->> 'amount_in_cents', '?'),
           wompi_id = tx ->> 'id', environment = body ->> 'environment', updated_at = now() where reference = pay.reference;
    return json_build_object('ok', false, 'error', 'amount_mismatch');
  end if;
  if was = 'APPROVED' then return json_build_object('ok', true, 'already', true); end if;
  update public.payments set status = newst, wompi_id = tx ->> 'id', environment = body ->> 'environment',
         detail = left(coalesce(tx ->> 'payment_method_type', '') || ' ' || coalesce(tx ->> 'status_message', ''), 300), updated_at = now(),
         approved_at = case when newst = 'APPROVED' then now() else approved_at end,
         commission_status = case when newst = 'APPROVED' and commission_cents > 0 then 'pending' else commission_status end,
         commission_updated_at = case when newst = 'APPROVED' and commission_cents > 0 then now() else commission_updated_at end
   where reference = pay.reference;

  if newst = 'APPROVED' and pay.kind = 'membership' then
    select greatest(now(), current_period_end) into base from public.memberships where user_id = pay.user_id and status = 'active';
    insert into public.memberships as m (user_id, plan, status, current_period_end, note, updated_at, updated_by)
      values (pay.user_id, 'full', 'active', coalesce(base, now()) + interval '1 month', 'Wompi ' || pay.reference, now(), null)
    on conflict (user_id) do update set status = 'active', current_period_end = coalesce(base, now()) + interval '1 month',
      note = 'Wompi ' || pay.reference, updated_at = now(), updated_by = null;
  elsif pay.kind = 'order' and newst in ('APPROVED','DECLINED','VOIDED','ERROR') then
    if newst = 'APPROVED' or not exists (select 1 from public.payments where order_id = pay.order_id and user_id = pay.user_id and status = 'APPROVED') then
      insert into public.shop_docs (coll, id, data, updated_at)
        values ('orderstatus', pay.order_id, jsonb_build_object('status', case when newst = 'APPROVED' then 'paid' else 'cancelled' end,
                'at', floor(extract(epoch from now()) * 1000), 'by', 'wompi', 'reference', pay.reference), now())
      on conflict (coll, id) do update set data = excluded.data, updated_at = now();
    end if;
  end if;
  return json_build_object('ok', true, 'status', newst);
end $$;

-- ── Solo la maestra: ajustes de pago de Bodega ─────────────────────────
create or replace function public.admin_pay_settings_get()
returns json language plpgsql stable security definer set search_path = public as $$
declare s public.pay_settings;
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  select * into s from public.pay_settings where id = 1;
  return json_build_object('public_key', s.public_key, 'has_integrity', s.integrity_secret is not null,
    'has_events', s.events_secret is not null, 'membership_price', s.membership_price_cop,
    'shipping', s.shipping_cop, 'free_shipping_from', s.free_shipping_from_cop, 'updated_at', s.updated_at);
end $$;

create or replace function public.admin_pay_settings_set(public_key text default null, integrity_secret text default null,
  events_secret text default null, membership_price int default null, shipping int default null, free_shipping_from int default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare pk text := nullif(trim(public_key), ''); isec text := nullif(trim(integrity_secret), ''); esec text := nullif(trim(events_secret), '');
        cur public.pay_settings;
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  select * into cur from public.pay_settings where id = 1;
  perform public.pay_check_keys(pk, isec, esec, cur.public_key, cur.integrity_secret, cur.events_secret);
  update public.pay_settings ps set
    public_key = coalesce(pk, ps.public_key), integrity_secret = coalesce(isec, ps.integrity_secret), events_secret = coalesce(esec, ps.events_secret),
    membership_price_cop = coalesce(admin_pay_settings_set.membership_price, ps.membership_price_cop),
    shipping_cop = coalesce(admin_pay_settings_set.shipping, ps.shipping_cop),
    free_shipping_from_cop = coalesce(admin_pay_settings_set.free_shipping_from, ps.free_shipping_from_cop), updated_at = now()
   where ps.id = 1;
  return public.admin_pay_settings_get();
end $$;

-- ── Solo la maestra: membresías ────────────────────────────────────────
create or replace function public.admin_grant_membership(target uuid, months int default 1, note text default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare base timestamptz; new_end timestamptz;
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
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
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  update public.memberships set status = 'canceled', current_period_end = now(),
         updated_at = now(), updated_by = auth.uid()
   where user_id = target;
end $$;

drop function if exists public.admin_list_members(text);

-- Todas las cuentas con su estado: maestra, admin, admin en pausa, miembro o gratis.
create or replace function public.master_accounts(q text default '')
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  return (select json_build_object(
    'total', (select count(*) from auth.users),
    'members', (select count(*) from public.memberships m where m.status = 'active' and m.current_period_end > now()),
    'admins', (select count(*) from public.admins),
    'rows', coalesce(json_agg(r order by r.created_at desc), '[]'::json))
  from (select u.id, u.email::text as email, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as confirmed,
               case when a.is_master then 'master' when a.user_id is not null and a.active then 'admin'
                    when a.user_id is not null then 'paused'
                    when m.status = 'active' and m.current_period_end > now() then 'member' else 'free' end as role,
               m.status, m.current_period_end, coalesce(m.status = 'active' and m.current_period_end > now(), false) as active,
               m.note, a.name
          from auth.users u
          left join public.memberships m on m.user_id = u.id
          left join public.admins a on a.user_id = u.id
         where coalesce(q, '') = '' or u.email ilike '%' || q || '%' or a.name ilike '%' || q || '%'
         order by u.created_at desc limit 500) r);
end $$;

-- ── Solo la maestra: el equipo ─────────────────────────────────────────
create or replace function public.master_team()
returns json language plpgsql stable security definer set search_path = public as $$
declare a0 timestamptz := (date_trunc('month', now() at time zone 'America/Bogota') at time zone 'America/Bogota');
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  return (select coalesce(json_agg(json_build_object(
      'id', a.user_id, 'email', u.email, 'name', a.name, 'legal_id', a.legal_id, 'phone', a.phone,
      'commission_pct', a.commission_pct, 'is_master', a.is_master, 'active', a.active,
      'public_key', a.public_key, 'has_integrity', a.integrity_secret is not null, 'has_events', a.events_secret is not null,
      'ready', public.staff_ready(a.user_id), 'created_at', a.created_at, 'last_sign_in', u.last_sign_in_at,
      'products', (select count(*) from public.shop_docs d where d.coll = 'products'
                    and (d.data ->> 'owner' = a.user_id::text or (a.is_master and coalesce(d.data ->> 'owner', '') = ''))),
      'events', (select count(*) from public.shop_docs d where d.coll = 'events'
                    and (d.data ->> 'owner' = a.user_id::text or (a.is_master and coalesce(d.data ->> 'owner', '') = ''))),
      'month_sales', (select (coalesce(sum(p.subtotal_cents), 0) / 100)::bigint from public.payments p where p.kind = 'order' and p.status = 'APPROVED'
                    and p.approved_at >= a0 and (p.seller_id = a.user_id::text or (a.is_master and p.seller_id is null))),
      'month_commission', (select (coalesce(sum(p.commission_cents), 0) / 100)::bigint from public.payments p where p.kind = 'order' and p.status = 'APPROVED'
                    and p.approved_at >= a0 and p.seller_id = a.user_id::text),
      'owed', (select (coalesce(sum(p.commission_cents), 0) / 100)::bigint from public.payments p where p.kind = 'order' and p.status = 'APPROVED'
                    and p.seller_id = a.user_id::text and p.commission_status in ('pending','invoiced')))
    order by a.is_master desc, a.created_at), '[]'::json)
    from public.admins a join auth.users u on u.id = a.user_id);
end $$;

-- Volver admin una cuenta que ya existe (la persona primero crea su cuenta gratis).
create or replace function public.master_team_add(email text, commission_pct numeric default 0, name text default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare t uuid;
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  select u.id into t from auth.users u where lower(u.email) = lower(trim(master_team_add.email));
  if t is null then raise exception 'account_not_found'; end if;
  if exists (select 1 from public.admins where user_id = t) then raise exception 'already_admin'; end if;
  if coalesce(master_team_add.commission_pct, 0) < 0 or coalesce(master_team_add.commission_pct, 0) > 100 then raise exception 'bad_commission'; end if;
  insert into public.admins (user_id, name, commission_pct, added_by)
    values (t, nullif(trim(master_team_add.name), ''), coalesce(master_team_add.commission_pct, 0), auth.uid());
  return public.master_team();
end $$;

-- Cambia datos, comisión o pausa. null = no cambiar. La maestra no se pausa.
create or replace function public.master_team_set(target uuid, name text default null, legal_id text default null,
  phone text default null, commission_pct numeric default null, active boolean default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare cur public.admins;
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  select * into cur from public.admins where user_id = target;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if master_team_set.commission_pct is not null and (master_team_set.commission_pct < 0 or master_team_set.commission_pct > 100) then raise exception 'bad_commission'; end if;
  update public.admins a set
    name = case when master_team_set.name is null then a.name else nullif(trim(master_team_set.name), '') end,
    legal_id = case when master_team_set.legal_id is null then a.legal_id else nullif(trim(master_team_set.legal_id), '') end,
    phone = case when master_team_set.phone is null then a.phone else nullif(trim(master_team_set.phone), '') end,
    commission_pct = case when a.is_master then 0 else coalesce(master_team_set.commission_pct, a.commission_pct) end,
    active = case when a.is_master then true else coalesce(master_team_set.active, a.active) end,
    updated_at = now()
   where a.user_id = target;
  return public.master_team();
end $$;

-- Quitar un admin: solo si ya no tiene productos (si tiene, se pone en pausa). Sus eventos pasan a la maestra.
create or replace function public.master_team_remove(target uuid)
returns json language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  if exists (select 1 from public.admins where user_id = target and is_master) then raise exception 'cannot_remove_master'; end if;
  if exists (select 1 from public.shop_docs d where d.coll = 'products' and d.data ->> 'owner' = target::text) then
    raise exception 'admin_has_products';
  end if;
  perform set_config('bdga.owner_move', '1', true);
  update public.shop_docs d set data = d.data || jsonb_build_object('owner', auth.uid()::text), updated_at = now()
   where d.coll = 'events' and d.data ->> 'owner' = target::text;
  perform set_config('bdga.owner_move', '', true);
  delete from public.admins where user_id = target;
  return public.master_team();
end $$;

-- ── Cada admin: su perfil, su Wompi y sus ventas ──────────────────────
create or replace function public.my_team()
returns json language plpgsql stable security definer set search_path = public as $$
declare a public.admins;
begin
  select * into a from public.admins where user_id = auth.uid();
  if not found or not (a.active or a.is_master) then raise exception 'not_admin' using errcode = '42501'; end if;
  return json_build_object('id', a.user_id, 'name', a.name, 'legal_id', a.legal_id, 'phone', a.phone,
    'commission_pct', a.commission_pct, 'is_master', a.is_master, 'public_key', a.public_key,
    'has_integrity', a.integrity_secret is not null, 'has_events', a.events_secret is not null,
    'ready', public.staff_ready(a.user_id));
end $$;

-- Campos vacíos o null = no cambiar. La maestra cobra con las llaves de Bodega (Pagos), no aquí.
create or replace function public.my_team_set(name text default null, legal_id text default null, phone text default null,
  public_key text default null, integrity_secret text default null, events_secret text default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare pk text := nullif(trim(public_key), ''); isec text := nullif(trim(integrity_secret), ''); esec text := nullif(trim(events_secret), '');
        cur public.admins;
begin
  select * into cur from public.admins where user_id = auth.uid();
  if not found or not (cur.active or cur.is_master) then raise exception 'not_admin' using errcode = '42501'; end if;
  if cur.is_master and (pk is not null or isec is not null or esec is not null) then raise exception 'master_uses_pay_settings'; end if;
  perform public.pay_check_keys(pk, isec, esec, cur.public_key, cur.integrity_secret, cur.events_secret);
  update public.admins a set
    name = coalesce(nullif(trim(my_team_set.name), ''), a.name),
    legal_id = coalesce(nullif(trim(my_team_set.legal_id), ''), a.legal_id),
    phone = coalesce(nullif(trim(my_team_set.phone), ''), a.phone),
    public_key = coalesce(pk, a.public_key), integrity_secret = coalesce(isec, a.integrity_secret), events_secret = coalesce(esec, a.events_secret),
    updated_at = now()
   where a.user_id = auth.uid();
  return public.my_team();
end $$;

-- ── Comisiones por mes (hora de Colombia) ──────────────────────────────
-- who = null → todos (solo la maestra); si no, las del admin indicado.
create or replace function public.team_commissions(month date, who uuid)
returns json language sql stable security definer set search_path = public as $$
  with b as (select (date_trunc('month', month)::timestamp at time zone 'America/Bogota') as a,
                    ((date_trunc('month', month) + interval '1 month')::timestamp at time zone 'America/Bogota') as z)
  select coalesce(json_agg(r order by r.name), '[]'::json) from (
    select p.seller_id as id, coalesce(ad.name, u.email::text, p.seller_id) as name, u.email::text as email, ad.legal_id,
           count(*) as orders, (sum(p.subtotal_cents) / 100)::bigint as sales, (sum(p.commission_cents) / 100)::bigint as commission,
           (sum(case when p.commission_status = 'pending' then p.commission_cents else 0 end) / 100)::bigint as pending,
           (sum(case when p.commission_status = 'invoiced' then p.commission_cents else 0 end) / 100)::bigint as invoiced,
           (sum(case when p.commission_status = 'paid' then p.commission_cents else 0 end) / 100)::bigint as paid,
           json_agg(json_build_object('order', p.order_id, 'at', p.approved_at, 'sales', p.subtotal_cents / 100,
             'pct', p.commission_pct, 'commission', p.commission_cents / 100, 'status', p.commission_status) order by p.approved_at) as detail
      from public.payments p cross join b
      left join public.admins ad on ad.user_id::text = p.seller_id
      left join auth.users u on u.id::text = p.seller_id
     where p.kind = 'order' and p.status = 'APPROVED' and p.seller_id is not null and p.approved_at >= b.a and p.approved_at < b.z
       and (who is null or p.seller_id = who::text)
     group by p.seller_id, ad.name, u.email, ad.legal_id) r;
$$;
revoke all on function public.team_commissions(date, uuid) from public, anon, authenticated;

drop function if exists public.admin_commissions(date);
drop function if exists public.admin_commissions_mark(text, date, text);
create or replace function public.master_commissions(month date)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  return public.team_commissions(month, null);
end $$;
create or replace function public.master_commissions_mark(seller_id text, month date, status text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare a timestamptz := (date_trunc('month', month)::timestamp at time zone 'America/Bogota');
        b timestamptz := ((date_trunc('month', month) + interval '1 month')::timestamp at time zone 'America/Bogota');
begin
  if not public.is_master() then raise exception 'not_master' using errcode = '42501'; end if;
  if master_commissions_mark.status not in ('pending','invoiced','paid') then raise exception 'bad_status'; end if;
  update public.payments p set commission_status = master_commissions_mark.status, commission_updated_at = now()
   where p.seller_id = master_commissions_mark.seller_id and p.kind = 'order' and p.status = 'APPROVED'
     and p.commission_cents > 0 and p.approved_at >= a and p.approved_at < b;
  return public.team_commissions(month, null);
end $$;
-- Un admin ve sus propias ventas y la comisión que le factura Bodega.
create or replace function public.my_sales(month date)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return public.team_commissions(month, auth.uid());
end $$;

-- ── Fuera los "vendedores" de 0006 (no tenían filas): ahora son los admins ──
drop function if exists public.admin_sellers_list();
drop function if exists public.admin_seller_set(text, text, text, text, numeric, text, text, text, boolean);
drop function if exists public.admin_seller_delete(text);
drop table if exists public.sellers;

-- ── Permisos de las funciones nuevas ───────────────────────────────────
revoke all on function public.master_accounts(text) from public, anon;
revoke all on function public.master_team() from public, anon;
revoke all on function public.master_team_add(text, numeric, text) from public, anon;
revoke all on function public.master_team_set(uuid, text, text, text, numeric, boolean) from public, anon;
revoke all on function public.master_team_remove(uuid) from public, anon;
revoke all on function public.my_team() from public, anon;
revoke all on function public.my_team_set(text, text, text, text, text, text) from public, anon;
revoke all on function public.master_commissions(date) from public, anon;
revoke all on function public.master_commissions_mark(text, date, text) from public, anon;
revoke all on function public.my_sales(date) from public, anon;
grant execute on function public.master_accounts(text) to authenticated;
grant execute on function public.master_team() to authenticated;
grant execute on function public.master_team_add(text, numeric, text) to authenticated;
grant execute on function public.master_team_set(uuid, text, text, text, numeric, boolean) to authenticated;
grant execute on function public.master_team_remove(uuid) to authenticated;
grant execute on function public.my_team() to authenticated;
grant execute on function public.my_team_set(text, text, text, text, text, text) to authenticated;
grant execute on function public.master_commissions(date) to authenticated;
grant execute on function public.master_commissions_mark(text, date, text) to authenticated;
grant execute on function public.my_sales(date) to authenticated;
