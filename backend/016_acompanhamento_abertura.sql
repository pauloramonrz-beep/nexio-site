-- 016 — Link público para o cliente acompanhar a abertura da empresa
-- Rode uma vez no Supabase (SQL Editor). Pode rodar de novo sem problema.
-- O cliente NÃO lê a tabela: só a função abertura_status, e só com o código (token) do link.

create table if not exists aberturas_publicas (
  token         text primary key check (char_length(token) between 24 and 64),
  dados         jsonb not null,
  atualizado_em timestamptz not null default now(),
  criado_por    uuid
);
alter table aberturas_publicas enable row level security;

revoke all on aberturas_publicas from anon;
grant select, insert, update, delete on aberturas_publicas to authenticated;

drop policy if exists ap_equipe  on aberturas_publicas;
drop policy if exists mfa_equipe on aberturas_publicas;
create policy ap_equipe on aberturas_publicas for all to authenticated
  using (eh_equipe()) with check (eh_equipe());
create policy mfa_equipe on aberturas_publicas as restrictive for all to authenticated
  using (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')
  with check (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2');

-- leitura pelo link: devolve só o resumo daquela abertura
create or replace function abertura_status(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select dados from aberturas_publicas
   where token = p_token and char_length(coalesce(p_token,'')) between 24 and 64
   limit 1
$$;
revoke all on function abertura_status(text) from public;
grant execute on function abertura_status(text) to anon, authenticated;

-- conferência
select 'aberturas_publicas pronta' as situacao, count(*) as links from aberturas_publicas;
