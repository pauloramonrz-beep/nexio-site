-- =====================================================================
-- 013 — Correções da revisão "o que um hacker testa"
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Depende do 012 (função tem_extra).
-- =====================================================================

-- 1) Módulos internos (tabela "estado"): nem toda a equipe pode ler tudo.
--    Financeiro da NEXIO: Administrador, Gestor ou quem tem o acesso adicional "Financeiro".
--    Revisão de segurança: só Administrador.
--    ID do Google Agenda: todos leem, só Administrador altera.
create or replace function estado_ler(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_equipe() and case k
    when 'finNexio' then nivel_eq() in ('admin','gestor') or tem_extra('contratos')
    when 'segRev'   then nivel_eq() = 'admin'
    else true end
$$;
create or replace function estado_gravar(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select estado_ler(k) and (k <> 'gcalClientId' or nivel_eq() = 'admin')
$$;
grant execute on function estado_ler(text) to authenticated;
grant execute on function estado_gravar(text) to authenticated;

drop policy if exists estado_eq  on estado;
drop policy if exists estado_sel on estado;
drop policy if exists estado_ins on estado;
drop policy if exists estado_upd on estado;
drop policy if exists estado_del on estado;
create policy estado_sel on estado for select using (estado_ler(chave));
create policy estado_ins on estado for insert with check (estado_gravar(chave));
create policy estado_upd on estado for update using (estado_gravar(chave)) with check (estado_gravar(chave));
create policy estado_del on estado for delete using (estado_gravar(chave));

-- 2) Mensagens: o cliente só pode marcar como lida.
--    Não consegue reescrever o texto, o autor ou a data de nenhuma mensagem (nem as da equipe).
create or replace function trava_msg_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not eh_equipe() then
    new.empresa_id := old.empresa_id; new.de := old.de; new.autor := old.autor;
    new.texto := old.texto; new.em := old.em;
  end if;
  return new;
end $$;
drop trigger if exists trava_msg_cliente on mensagens;
create trigger trava_msg_cliente before update on mensagens for each row execute function trava_msg_cliente();

-- 3) Documentos enviados pela equipe (guias, declarações): o cliente pode marcar como visto
--    e informar pagamento, mas não muda valor, vencimento, título, arquivo nem apaga.
create or replace function trava_doc_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not eh_equipe() and old.enviado_por is distinct from auth.uid() then
    new.empresa_id := old.empresa_id; new.setor := old.setor; new.tipo := old.tipo; new.titulo := old.titulo;
    new.competencia := old.competencia; new.vencimento := old.vencimento; new.valor := old.valor;
    new.storage_path := old.storage_path; new.hash_sha256 := old.hash_sha256; new.enviado_por := old.enviado_por;
    new.enviado_em := old.enviado_em; new.nome_arquivo := old.nome_arquivo; new.tamanho := old.tamanho;
    new.excluido_em := old.excluido_em;
  end if;
  return new;
end $$;
drop trigger if exists trava_doc_cliente on documentos;
create trigger trava_doc_cliente before update on documentos for each row execute function trava_doc_cliente();

-- conferência: deve listar as 4 políticas novas da tabela estado
select policyname, cmd from pg_policies where tablename = 'estado' order by policyname;
