-- Respaldo de versiones anteriores de las apps. Bucket privado sin políticas:
-- solo se lee y escribe con la llave secreta (supabase/apps.sh).
insert into storage.buckets (id, name, public)
values ('apps-backup', 'apps-backup', false)
on conflict (id) do update set public = false;
