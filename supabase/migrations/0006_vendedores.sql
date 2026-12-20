-- Bodega Collective · vendedores con su propia cuenta Wompi y comisiones
--
-- Cómo funciona:
-- - Cada producto puede tener un vendedor (campo "seller" del producto en shop_docs).
--   Sin vendedor, el producto es de Bodega y se cobra con la cuenta Wompi de Bodega.
-- - Un vendedor tiene sus propias llaves de Wompi: la venta de sus productos le
--   llega directo a su cuenta. Un pedido tiene productos de un solo vendedor; si el
--   carrito mezcla vendedores, la web crea un pedido por vendedor.
-- - La comisión de Bodega (porcentaje del vendedor sobre el subtotal, sin envío)
--   queda anotada en cada pago aprobado. Bodega la factura al vendedor y la marca
--   como facturada y pagada desde el panel (cuenta → Vendedores y comisiones).
-- - Las membresías siguen entrando a la cuenta Wompi de Bodega (pay_settings).
-- Los secretos de los vendedores nunca salen de la base.

-- ── Vendedores ─────────────────────────────────────────────────────────
create table if not exists public.sellers (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name text not null check (length(trim(name)) between 1 and 80),
  email text check (email is null or email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  legal_id text check (legal_id is null or length(legal_id) <= 40),
  commission_pct numeric(5,2) not null default 0 check (commission_pct >= 0 and commission_pct <= 100),
  public_key text,
  integrity_secret text,
  events_secret text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sellers enable row level security;
-- Sin reglas: nadie la lee directo. Solo las funciones de abajo.

-- ── Pagos: vendedor, comisión y fecha de aprobación ────────────────────
alter table public.payments add column if not exists seller_id text;
alter table public.payments add column if not exists subtotal_cents bigint;
alter table public.payments add column if not exists shipping_cents bigint;
alter table public.payments add column if not exists commission_pct numeric(5,2);
alter table public.payments add column if not exists commission_cents bigint not null default 0;
alter table public.payments add column if not exists commission_status text not null default 'none';
alter table public.payments add column if not exists commission_updated_at timestamptz;
alter table public.payments add column if not exists approved_at timestamptz;
alter table public.payments drop constraint if exists payments_commission_status_check;
alter table public.payments add constraint payments_commission_status_check
  check (commission_status in ('none','pending','invoiced','paid'));
create index if not exists payments_seller on public.payments(seller_id, approved_at) where seller_id is not null;

-- ── Llaves de Wompi: mismas reglas para Bodega y para los vendedores ───
create or replace function public.pay_check_keys(pk text, isec text, esec text, cur_pk text, cur_isec text, cur_esec text)
returns void language plpgsql immutable set search_path = public as $$
declare envk text;
begin
  if pk is not null and pk !~ '^pub_(test|prod)_[A-Za-z0-9_-]+$' then raise exception 'bad_public_key'; end if;
  if isec is not null and isec !~ '^(test|prod)_integrity_[A-Za-z0-9_-]+$' then raise exception 'bad_integrity_secret'; end if;
  if esec is not null and esec !~ '^(test|prod)_events_[A-Za-z0-9_-]+$' then raise exception 'bad_events_secret'; end if;
  envk := substring(coalesce(pk, cur_pk, '') from '^pub_(test|prod)_');
  if envk is not null and (coalesce(isec, cur_isec, envk) !~ ('^' || envk) or coalesce(esec, cur_esec, envk) !~ ('^' || envk)) then
    raise exception 'keys_mixed_environments';
  end if;
end $$;
revoke all on function public.pay_check_keys(text, text, text, text, text, text) from public, anon, authenticated;

-- Datos para abrir el checkout de Wompi con las llaves de quien cobra.
create or replace function public.pay_checkout_with(ref text, cents bigint, pk text, isec text)
returns json language sql stable set search_path = public as $$
  select json_build_object('reference', ref, 'amount_cents', cents, 'currency', 'COP',
                           'public_key', pk, 'signature', public.pay_sign(ref, cents, isec));
$$;
revoke all on function public.pay_checkout_with(text, bigint, text, text) from public, anon, authenticated;

-- ── Lista pública de vendedores (solo nombre y si ya puede cobrar) ─────
create or replace function public.shop_sellers_public()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', s.id, 'name', s.name,
           'ready', s.active and s.public_key is not null and s.integrity_secret is not null and s.events_secret is not null,
           'test', coalesce(s.public_key like 'pub_test_%', false)) order by s.name), '[]'::json)
  from public.sellers s;
$$;

-- ── Empezar el pago de un pedido: con las llaves del vendedor o las de Bodega ──
create or replace function public.pay_order_start(oid text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare s public.pay_settings; v public.sellers; o jsonb; l jsonb; p jsonb; q int; sub bigint := 0; ship bigint;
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
  if sid is null then
    if s.public_key is null or s.integrity_secret is null or s.events_secret is null then raise exception 'payments_not_configured'; end if;
    pk := s.public_key; isec := s.integrity_secret;
  else
    select * into v from public.sellers where id = sid;
    if not found or not v.active or v.public_key is null or v.integrity_secret is null or v.events_secret is null then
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

-- ── Aviso de Wompi: se verifica con el secreto de quien cobró ──────────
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
  else select events_secret into sec from public.sellers where id = pay.seller_id; end if;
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
    -- Pagado → "paid". Rechazado → "cancelled" (libera el inventario), salvo que otro pago del pedido ya esté aprobado.
    if newst = 'APPROVED' or not exists (select 1 from public.payments where order_id = pay.order_id and user_id = pay.user_id and status = 'APPROVED') then
      insert into public.shop_docs (coll, id, data, updated_at)
        values ('orderstatus', pay.order_id, jsonb_build_object('status', case when newst = 'APPROVED' then 'paid' else 'cancelled' end,
                'at', floor(extract(epoch from now()) * 1000), 'by', 'wompi', 'reference', pay.reference), now())
      on conflict (coll, id) do update set data = excluded.data, updated_at = now();
    end if;
  end if;
  return json_build_object('ok', true, 'status', newst);
end $$;

-- Ajustes de Bodega: mismas validaciones de llaves (ahora con pay_check_keys).
create or replace function public.admin_pay_settings_set(public_key text default null, integrity_secret text default null,
  events_secret text default null, membership_price int default null, shipping int default null, free_shipping_from int default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare pk text := nullif(trim(public_key), ''); isec text := nullif(trim(integrity_secret), ''); esec text := nullif(trim(events_secret), '');
        cur public.pay_settings;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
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

-- ── Panel admin: vendedores (los secretos nunca se devuelven) ──────────
create or replace function public.admin_sellers_list()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(json_agg(json_build_object('id', s.id, 'name', s.name, 'email', s.email, 'legal_id', s.legal_id,
      'commission_pct', s.commission_pct, 'public_key', s.public_key, 'has_integrity', s.integrity_secret is not null,
      'has_events', s.events_secret is not null, 'active', s.active,
      'ready', s.active and s.public_key is not null and s.integrity_secret is not null and s.events_secret is not null,
      'products', (select count(*) from public.shop_docs d where d.coll = 'products' and d.data ->> 'seller' = s.id))
    order by s.name), '[]'::json) from public.sellers s);
end $$;

-- Crea o actualiza. Campos de llaves vacíos o null = no cambiar.
create or replace function public.admin_seller_set(seller_id text, name text, email text default null, legal_id text default null,
  commission_pct numeric default null, public_key text default null, integrity_secret text default null, events_secret text default null,
  active boolean default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare sid text := lower(trim(seller_id)); pk text := nullif(trim(public_key), ''); isec text := nullif(trim(integrity_secret), '');
        esec text := nullif(trim(events_secret), ''); cur public.sellers;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if sid !~ '^[a-z0-9][a-z0-9-]{1,39}$' then raise exception 'bad_seller_id'; end if;
  if admin_seller_set.commission_pct is not null and (admin_seller_set.commission_pct < 0 or admin_seller_set.commission_pct > 100) then
    raise exception 'bad_commission';
  end if;
  select * into cur from public.sellers where id = sid;
  perform public.pay_check_keys(pk, isec, esec, cur.public_key, cur.integrity_secret, cur.events_secret);
  insert into public.sellers as v (id, name, email, legal_id, commission_pct, public_key, integrity_secret, events_secret, active)
    values (sid, trim(admin_seller_set.name), nullif(trim(admin_seller_set.email), ''), nullif(trim(admin_seller_set.legal_id), ''),
            coalesce(admin_seller_set.commission_pct, 0), pk, isec, esec, coalesce(admin_seller_set.active, true))
  on conflict (id) do update set name = excluded.name, email = excluded.email, legal_id = excluded.legal_id,
    commission_pct = coalesce(admin_seller_set.commission_pct, v.commission_pct),
    public_key = coalesce(pk, v.public_key), integrity_secret = coalesce(isec, v.integrity_secret), events_secret = coalesce(esec, v.events_secret),
    active = coalesce(admin_seller_set.active, v.active), updated_at = now();
  return public.admin_sellers_list();
end $$;

-- Solo se borra si no tiene productos. Sus pagos y comisiones quedan en el historial.
create or replace function public.admin_seller_delete(seller_id text)
returns json language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if exists (select 1 from public.shop_docs d where d.coll = 'products' and d.data ->> 'seller' = admin_seller_delete.seller_id) then
    raise exception 'seller_has_products';
  end if;
  delete from public.sellers where id = admin_seller_delete.seller_id;
  return public.admin_sellers_list();
end $$;

-- ── Panel admin: comisiones por mes (hora de Colombia) ─────────────────
create or replace function public.admin_commissions(month date)
returns json language plpgsql stable security definer set search_path = public as $$
declare a timestamptz := (date_trunc('month', month)::timestamp at time zone 'America/Bogota');
        b timestamptz := ((date_trunc('month', month) + interval '1 month')::timestamp at time zone 'America/Bogota');
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(json_agg(r order by r.name), '[]'::json) from (
    select p.seller_id as id, coalesce(s.name, p.seller_id) as name, s.email, s.legal_id,
           count(*) as orders, (sum(p.subtotal_cents) / 100)::bigint as sales, (sum(p.commission_cents) / 100)::bigint as commission,
           (sum(case when p.commission_status = 'pending' then p.commission_cents else 0 end) / 100)::bigint as pending,
           (sum(case when p.commission_status = 'invoiced' then p.commission_cents else 0 end) / 100)::bigint as invoiced,
           (sum(case when p.commission_status = 'paid' then p.commission_cents else 0 end) / 100)::bigint as paid,
           json_agg(json_build_object('order', p.order_id, 'at', p.approved_at, 'sales', p.subtotal_cents / 100,
             'pct', p.commission_pct, 'commission', p.commission_cents / 100, 'status', p.commission_status) order by p.approved_at) as detail
      from public.payments p left join public.sellers s on s.id = p.seller_id
     where p.kind = 'order' and p.status = 'APPROVED' and p.seller_id is not null and p.approved_at >= a and p.approved_at < b
     group by p.seller_id, s.name, s.email, s.legal_id) r);
end $$;

-- Marca las comisiones de un vendedor en un mes: pending → invoiced → paid (o volver a pending).
create or replace function public.admin_commissions_mark(seller_id text, month date, status text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare a timestamptz := (date_trunc('month', month)::timestamp at time zone 'America/Bogota');
        b timestamptz := ((date_trunc('month', month) + interval '1 month')::timestamp at time zone 'America/Bogota');
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if admin_commissions_mark.status not in ('pending','invoiced','paid') then raise exception 'bad_status'; end if;
  update public.payments p set commission_status = admin_commissions_mark.status, commission_updated_at = now()
   where p.seller_id = admin_commissions_mark.seller_id and p.kind = 'order' and p.status = 'APPROVED'
     and p.commission_cents > 0 and p.approved_at >= a and p.approved_at < b;
  return public.admin_commissions(month);
end $$;

-- ── Permisos ───────────────────────────────────────────────────────────
revoke all on function public.shop_sellers_public() from public;
revoke all on function public.admin_sellers_list() from public, anon;
revoke all on function public.admin_seller_set(text, text, text, text, numeric, text, text, text, boolean) from public, anon;
revoke all on function public.admin_seller_delete(text) from public, anon;
revoke all on function public.admin_commissions(date) from public, anon;
revoke all on function public.admin_commissions_mark(text, date, text) from public, anon;
grant execute on function public.shop_sellers_public() to anon, authenticated;
grant execute on function public.admin_sellers_list() to authenticated;
grant execute on function public.admin_seller_set(text, text, text, text, numeric, text, text, text, boolean) to authenticated;
grant execute on function public.admin_seller_delete(text) to authenticated;
grant execute on function public.admin_commissions(date) to authenticated;
grant execute on function public.admin_commissions_mark(text, date, text) to authenticated;
-- pay_order_start y pay_webhook conservan sus permisos (create or replace no los cambia).

-- Quien compra ve el estado de su pago, pero no la comisión ni los datos internos.
revoke select on public.payments from anon, authenticated;
grant select (reference, kind, user_id, order_id, amount_cents, status, created_at, updated_at) on public.payments to authenticated;
