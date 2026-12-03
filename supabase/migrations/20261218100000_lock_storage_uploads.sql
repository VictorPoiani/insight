-- Uploads agora vão para o Cloudflare R2; o Storage do Supabase fica só leitura.
-- Remove políticas que deixavam qualquer visitante (sem login) enviar arquivos.
drop policy if exists "Upload anon bucket posts" on storage.objects;
drop policy if exists "avatar 1bs1gex_0" on storage.objects;
drop policy if exists "cover 1kh0af_0" on storage.objects;
drop policy if exists "storage_insert_anon" on storage.objects;
drop policy if exists "updates_bucket_insert" on storage.objects;

-- Barreira extra caso alguma política volte: limite de tamanho e tipos de imagem/vídeo.
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif','image/avif','video/mp4','video/webm']
 where id in ('avatar','cover','posts','updates');
