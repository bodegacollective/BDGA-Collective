-- 0004 · Tienda: productos, eventos, pedidos y fotos en Supabase.
--
-- La tienda de la web se hizo como artifact de Claude, con una base de datos de
-- "documentos" (colección + id + datos). Esta tabla guarda lo mismo, así la web
-- (js/bdga-shop.js) funciona igual fuera de Claude.
--
--   products, events      → todos los ven; solo admins los cambian
--   sales, orderstatus    → todos los ven (unidades vendidas y estado, sin datos personales);
--                           sales/<uid> lo escribe cada cliente; orderstatus solo admins
--   orders/<uid>          → datos del pedido (nombre, teléfono, dirección):
--                           solo el cliente dueño y los admins
--   adminlist, claims     → del sistema viejo de códigos; aquí solo admins
--
-- Admin = fila en public.admins (ver 0001). Borrar: solo admins.

create table if not exists public.shop_docs (
  coll text not null check (coll in ('products','events','sales','orders','orderstatus','adminlist','claims')),
  id text not null check (length(id) between 1 and 200),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);
alter table public.shop_docs enable row level security;

create or replace function public.shop_can_read(c text, i text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when c in ('products','events','sales','orderstatus') then true
    when c in ('orders','claims') then (auth.uid() is not null and i = auth.uid()::text) or public.is_admin()
    else public.is_admin()
  end
$$;

create or replace function public.shop_can_write(c text, i text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when c in ('orders','sales','claims') then (auth.uid() is not null and i = auth.uid()::text) or public.is_admin()
    else public.is_admin()
  end
$$;

drop policy if exists shop_docs_select on public.shop_docs;
drop policy if exists shop_docs_insert on public.shop_docs;
drop policy if exists shop_docs_update on public.shop_docs;
drop policy if exists shop_docs_delete on public.shop_docs;
create policy shop_docs_select on public.shop_docs for select using (public.shop_can_read(coll, id));
create policy shop_docs_insert on public.shop_docs for insert with check (public.shop_can_write(coll, id));
create policy shop_docs_update on public.shop_docs for update using (public.shop_can_write(coll, id)) with check (public.shop_can_write(coll, id));
create policy shop_docs_delete on public.shop_docs for delete using (public.is_admin());

grant select on public.shop_docs to anon, authenticated;
grant insert, update, delete on public.shop_docs to authenticated;

-- Mezcla profunda de objetos JSON (como "update" en la base del artifact:
-- update({list:{pedido:...}}) agrega el pedido sin borrar los anteriores).
create or replace function public.jsonb_deep_merge(a jsonb, b jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; r jsonb;
begin
  if a is null or jsonb_typeof(a) <> 'object' or jsonb_typeof(b) <> 'object' then return b; end if;
  r := a;
  for k in select jsonb_object_keys(b) loop
    r := jsonb_set(r, array[k], public.jsonb_deep_merge(r -> k, b -> k), true);
  end loop;
  return r;
end $$;

-- update de un documento que ya existe (respeta los permisos de la tabla).
create or replace function public.shop_update(c text, i text, patch jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  update public.shop_docs set data = public.jsonb_deep_merge(data, patch), updated_at = now()
   where coll = c and id = i;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;
grant execute on function public.shop_update(text, text, jsonb) to authenticated;

-- Fotos de la tienda: bucket público "shop"; solo admins suben, cambian o borran.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop', 'shop', true, 15728640, array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists shop_img_insert on storage.objects;
drop policy if exists shop_img_update on storage.objects;
drop policy if exists shop_img_delete on storage.objects;
create policy shop_img_insert on storage.objects for insert to authenticated with check (bucket_id = 'shop' and public.is_admin());
create policy shop_img_update on storage.objects for update to authenticated using (bucket_id = 'shop' and public.is_admin());
create policy shop_img_delete on storage.objects for delete to authenticated using (bucket_id = 'shop' and public.is_admin());
