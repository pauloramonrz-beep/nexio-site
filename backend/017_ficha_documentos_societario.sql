-- 017 — Societário: ficha cadastral e documentos enviados pelo cliente, e entrega de documentos ao cliente
-- Rode uma vez no Supabase (SQL Editor), depois do 016. Pode rodar de novo sem problema.
-- O cliente só consegue: enviar a ficha e anexar arquivos na pasta do próprio link, e baixar os documentos que a equipe entregou.

-- 1) Armazenamento privado para os arquivos do Societário (15 MB por arquivo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('societario', 'societario', false, 15728640,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif',
              'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2) Confere se o código do link existe (sem revelar nada)
create or replace function abertura_token_ok(p_token text) returns boolean
language sql stable security definer set search_path = public as $$
  select char_length(coalesce(p_token,'')) between 24 and 64
     and exists(select 1 from aberturas_publicas where token = p_token)
$$;
revoke all on function abertura_token_ok(text) from public;
grant execute on function abertura_token_ok(text) to anon, authenticated;

-- 3) Regras do armazenamento
drop policy if exists soc_cliente_envia on storage.objects;
drop policy if exists soc_cliente_baixa on storage.objects;
drop policy if exists soc_equipe        on storage.objects;
-- cliente: só cria arquivos em <código>/cliente/, só tipos de documento e imagem
create policy soc_cliente_envia on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'societario'
              and (storage.foldername(name))[2] = 'cliente'
              and abertura_token_ok((storage.foldername(name))[1])
              and lower(name) ~ '\.(pdf|jpe?g|png|webp|heic|heif|docx?)$');
-- cliente: só lê o que a equipe entregou em <código>/entrega/
create policy soc_cliente_baixa on storage.objects for select to anon, authenticated
  using (bucket_id = 'societario'
         and (storage.foldername(name))[2] = 'entrega'
         and abertura_token_ok((storage.foldername(name))[1]));
-- equipe: tudo no Societário
create policy soc_equipe on storage.objects for all to authenticated
  using (bucket_id = 'societario' and eh_equipe())
  with check (bucket_id = 'societario' and eh_equipe());

-- 4) Fichas enviadas pelo cliente
create table if not exists societario_fichas (
  id            uuid primary key default gen_random_uuid(),
  token         text not null,
  dados         jsonb not null,
  arquivos      jsonb not null default '[]'::jsonb,
  enviado_em    timestamptz not null default now(),
  importado_em  timestamptz,
  importado_por uuid
);
create index if not exists societario_fichas_token on societario_fichas(token);
alter table societario_fichas enable row level security;
revoke all on societario_fichas from anon;
grant select, insert, update, delete on societario_fichas to authenticated;

drop policy if exists sf_equipe  on societario_fichas;
drop policy if exists mfa_equipe on societario_fichas;
create policy sf_equipe on societario_fichas for all to authenticated
  using (eh_equipe()) with check (eh_equipe());
create policy mfa_equipe on societario_fichas as restrictive for all to authenticated
  using (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')
  with check (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2');

-- 5) Envio da ficha pelo link (com limites contra abuso)
create or replace function societario_enviar_ficha(p_token text, p_dados jsonb, p_arquivos jsonb) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not abertura_token_ok(p_token) then raise exception 'link_invalido'; end if;
  if pg_column_size(p_dados) > 200000 or pg_column_size(coalesce(p_arquivos,'[]'::jsonb)) > 50000 then raise exception 'ficha_grande_demais'; end if;
  if jsonb_typeof(coalesce(p_arquivos,'[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_arquivos,'[]'::jsonb)) > 30 then raise exception 'arquivos_demais'; end if;
  if (select count(*) from societario_fichas where token = p_token and enviado_em > now() - interval '1 day') >= 10 then
    raise exception 'limite_envios';
  end if;
  insert into societario_fichas (token, dados, arquivos) values (p_token, p_dados, coalesce(p_arquivos,'[]'::jsonb));
  return 'ok';
end $$;
revoke all on function societario_enviar_ficha(text, jsonb, jsonb) from public;
grant execute on function societario_enviar_ficha(text, jsonb, jsonb) to anon, authenticated;

-- conferência
select 'societario pronto' as situacao,
       (select count(*) from storage.buckets where id = 'societario') as armazenamento,
       (select count(*) from societario_fichas) as fichas;
