-- Archivos públicos de las apps (modelos 3D, miniaturas): no son código.
-- Cada app usa la carpeta assets/<app>/ ; la web abre cada app con
-- <base href=".../storage/v1/object/public/assets/<app>/">.
insert into storage.buckets (id, name, public)
values ('assets', 'assets', true)
on conflict (id) do update set public = true;
