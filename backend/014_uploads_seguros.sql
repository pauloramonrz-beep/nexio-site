-- =====================================================================
-- 014 — Uploads protegidos (revisão "não publica seu site antes de conferir isso")
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- =====================================================================

-- 1) Tamanho máximo de cada arquivo no armazenamento de documentos: 25 MB
update storage.buckets set file_size_limit = 26214400 where id = 'documentos';

-- 2) Bloqueia no servidor tipos de arquivo que podem carregar código
--    (páginas, scripts e executáveis), mesmo que alguém pule a tela.
drop policy if exists sto_bloqueia_ext on storage.objects;
create policy sto_bloqueia_ext on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'documentos'
              or lower(name) !~ '\.(html?|xhtml|svg|js|mjs|php|exe|msi|bat|cmd|com|scr|sh|ps1|vbs|jar|apk)$');

-- conferência
select id, file_size_limit from storage.buckets where id = 'documentos';
