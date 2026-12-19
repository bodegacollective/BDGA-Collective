-- Bodega Collective · pagos con Wompi (tienda y membresía)
--
-- Cómo funciona:
-- 1. La web pide a la base un pago (pay_membership_start / pay_order_start).
--    El valor lo calcula la base (precio guardado aquí y precios de los
--    productos), nunca el navegador. Devuelve la referencia y la firma de
--    integridad para abrir el checkout de Wompi.
-- 2. Wompi avisa el resultado a la función "wompi-webhook" (Edge Function),
--    que llama a pay_webhook. Esa función comprueba la firma del aviso con el
--    secreto de eventos y, si el pago fue aprobado, activa la membresía o marca
--    el pedido como pagado.
-- Las llaves se guardan desde el panel de admin de la web (admin_pay_settings_set).
-- Los secretos nunca salen de la base: ni la web ni el panel los pueden leer.

create extension if not exists pgcrypto with schema extensions;

-- ── Ajustes (una sola fila) ────────────────────────────────────────────
create table if not exists public.pay_settings (
  id int primary key default 1 check (id = 1),
  public_key text,
  integrity_secret text,
  events_secret text,
  membership_price_cop int not null default 30000 check (membership_price_cop >= 1500),
  shipping_cop int not null default 10000 check (shipping_cop >= 0),
  free_shipping_from_cop int not null default 200000 check (free_shipping_from_cop >= 0),
  updated_at timestamptz not null default now()
);
insert into public.pay_settings (id) values (1) on conflict do nothing;
alter table public.pay_settings enable row level security;
-- Sin reglas: nadie la lee directo. Solo las funciones de abajo.

-- ── Pagos ──────────────────────────────────────────────────────────────
create table if not exists public.payments (
  reference text primary key,
  kind text not null check (kind in ('membership','order')),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id text,
  amount_cents bigint not null check (amount_cents > 0),
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','DECLINED','VOIDED','ERROR')),
  wompi_id text,
  environment text,
  detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_user on public.payments(user_id, created_at desc);
alter table public.payments enable row level security;
drop policy if exists "payments: ver propios o admin" on public.payments;
create policy "payments: ver propios o admin" on public.payments
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
-- Nadie escribe directo: solo las funciones pay_*.

-- ── Información pública (precio y si el pago en línea está listo) ──────
create or replace function public.pay_public_info()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'enabled', s.public_key is not null and s.integrity_secret is not null and s.events_secret is not null,
    'test', coalesce(s.public_key like 'pub_test_%', false),
    'membership_price', s.membership_price_cop,
    'shipping', s.shipping_cop,
    'free_shipping_from', s.free_shipping_from_cop
  ) from public.pay_settings s where s.id = 1;
$$;

-- Firma de integridad de Wompi: SHA256(referencia + monto en centavos + moneda + secreto)
create or replace function public.pay_sign(ref text, cents bigint, sec text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(ref || cents::text || 'COP' || sec, 'sha256'), 'hex');
$$;
revoke all on function public.pay_sign(text, bigint, text) from public, anon, authenticated;

create or replace function public.pay_checkout(ref text, cents bigint)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('reference', ref, 'amount_cents', cents, 'currency', 'COP',
                           'public_key', s.public_key, 'signature', public.pay_sign(ref, cents, s.integrity_secret))
  from public.pay_settings s where s.id = 1;
$$;
revoke all on function public.pay_checkout(text, bigint) from public, anon, authenticated;

-- ── Empezar un pago de membresía (1 mes) ───────────────────────────────
create or replace function public.pay_membership_start()
returns json language plpgsql volatile security definer set search_path = public as $$
declare s public.pay_settings; ref text; cents bigint;
begin
  if auth.uid() is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  select * into s from public.pay_settings where id = 1;
  if s.public_key is null or s.integrity_secret is null or s.events_secret is null then raise exception 'payments_not_configured'; end if;
  ref := 'bc-m-' || replace(gen_random_uuid()::text, '-', '');
  cents := s.membership_price_cop::bigint * 100;
  insert into public.payments (reference, kind, user_id, amount_cents) values (ref, 'membership', auth.uid(), cents);
  return public.pay_checkout(ref, cents);
end $$;

-- ── Empezar el pago de un pedido de la tienda ──────────────────────────
-- El pedido ya está guardado en shop_docs (orders/<cuenta>.list.<pedido>).
-- El total se recalcula aquí con los precios actuales de los productos.
create or replace function public.pay_order_start(oid text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare s public.pay_settings; o jsonb; l jsonb; p jsonb; q int; sub bigint := 0; ship bigint; ref text; cents bigint; st text;
begin
  if auth.uid() is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  select * into s from public.pay_settings where id = 1;
  if s.public_key is null or s.integrity_secret is null or s.events_secret is null then raise exception 'payments_not_configured'; end if;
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
    sub := sub + round((p ->> 'price')::numeric) * q;
  end loop;
  if sub <= 0 then raise exception 'order_empty'; end if;
  ship := case when sub >= s.free_shipping_from_cop then 0 else s.shipping_cop end;
  cents := (sub + ship) * 100;
  ref := 'bc-o-' || left(regexp_replace(oid, '[^A-Za-z0-9-]', '', 'g'), 40) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 8);
  insert into public.payments (reference, kind, user_id, order_id, amount_cents) values (ref, 'order', auth.uid(), oid, cents);
  return public.pay_checkout(ref, cents);
end $$;

-- ── Aviso de Wompi (lo llama solo la Edge Function con la llave de servidor) ──
-- Firma del aviso: SHA256(valores de signature.properties en orden + timestamp + secreto de eventos)
create or replace function public.pay_webhook(body jsonb)
returns json language plpgsql volatile security definer set search_path = public, extensions as $$
declare s public.pay_settings; tx jsonb; props text := ''; prop text; sum text; pay public.payments;
        newst text; base timestamptz; was text;
begin
  select * into s from public.pay_settings where id = 1;
  if s.events_secret is null then return json_build_object('ok', false, 'error', 'not_configured'); end if;
  if body ->> 'event' is distinct from 'transaction.updated' then return json_build_object('ok', true, 'ignored', body ->> 'event'); end if;
  for prop in select jsonb_array_elements_text(coalesce(body -> 'signature' -> 'properties', '[]'::jsonb)) loop
    props := props || coalesce((body -> 'data') #>> string_to_array(prop, '.'), '');
  end loop;
  sum := encode(extensions.digest(props || coalesce(body ->> 'timestamp', '') || s.events_secret, 'sha256'), 'hex');
  if props = '' or lower(coalesce(body -> 'signature' ->> 'checksum', '')) <> sum then
    return json_build_object('ok', false, 'error', 'bad_signature');
  end if;
  tx := body -> 'data' -> 'transaction';
  select * into pay from public.payments where reference = tx ->> 'reference' for update;
  if not found then return json_build_object('ok', true, 'ignored', 'unknown_reference'); end if;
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
         detail = left(coalesce(tx ->> 'payment_method_type', '') || ' ' || coalesce(tx ->> 'status_message', ''), 300), updated_at = now()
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

-- ── Panel admin: ver y guardar los ajustes (los secretos nunca se devuelven) ──
create or replace function public.admin_pay_settings_get()
returns json language plpgsql stable security definer set search_path = public as $$
declare s public.pay_settings;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into s from public.pay_settings where id = 1;
  return json_build_object('public_key', s.public_key, 'has_integrity', s.integrity_secret is not null,
    'has_events', s.events_secret is not null, 'membership_price', s.membership_price_cop,
    'shipping', s.shipping_cop, 'free_shipping_from', s.free_shipping_from_cop, 'updated_at', s.updated_at);
end $$;

-- Campos vacíos o null = no cambiar. Las llaves deben ser del mismo ambiente (pruebas o producción).
create or replace function public.admin_pay_settings_set(public_key text default null, integrity_secret text default null,
  events_secret text default null, membership_price int default null, shipping int default null, free_shipping_from int default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare pk text := nullif(trim(public_key), ''); isec text := nullif(trim(integrity_secret), ''); esec text := nullif(trim(events_secret), '');
        envk text; cur public.pay_settings;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if pk is not null and pk !~ '^pub_(test|prod)_[A-Za-z0-9_-]+$' then raise exception 'bad_public_key'; end if;
  if isec is not null and isec !~ '^(test|prod)_integrity_[A-Za-z0-9_-]+$' then raise exception 'bad_integrity_secret'; end if;
  if esec is not null and esec !~ '^(test|prod)_events_[A-Za-z0-9_-]+$' then raise exception 'bad_events_secret'; end if;
  select * into cur from public.pay_settings where id = 1;
  envk := substring(coalesce(pk, cur.public_key, '') from '^pub_(test|prod)_');
  if envk is not null and (coalesce(isec, cur.integrity_secret, envk) !~ ('^' || envk) or coalesce(esec, cur.events_secret, envk) !~ ('^' || envk)) then
    raise exception 'keys_mixed_environments';
  end if;
  update public.pay_settings ps set
    public_key = coalesce(pk, ps.public_key), integrity_secret = coalesce(isec, ps.integrity_secret), events_secret = coalesce(esec, ps.events_secret),
    membership_price_cop = coalesce(admin_pay_settings_set.membership_price, ps.membership_price_cop),
    shipping_cop = coalesce(admin_pay_settings_set.shipping, ps.shipping_cop),
    free_shipping_from_cop = coalesce(admin_pay_settings_set.free_shipping_from, ps.free_shipping_from_cop), updated_at = now()
   where ps.id = 1;
  return public.admin_pay_settings_get();
end $$;

revoke all on function public.pay_public_info() from public;
revoke all on function public.pay_membership_start() from public, anon;
revoke all on function public.pay_order_start(text) from public, anon;
revoke all on function public.pay_webhook(jsonb) from public, anon, authenticated;
revoke all on function public.admin_pay_settings_get() from public, anon;
revoke all on function public.admin_pay_settings_set(text, text, text, int, int, int) from public, anon;
grant execute on function public.pay_public_info() to anon, authenticated;
grant execute on function public.pay_membership_start() to authenticated;
grant execute on function public.pay_order_start(text) to authenticated;
grant execute on function public.pay_webhook(jsonb) to service_role;
grant execute on function public.admin_pay_settings_get() to authenticated;
grant execute on function public.admin_pay_settings_set(text, text, text, int, int, int) to authenticated;
