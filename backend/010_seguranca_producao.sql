-- NEXIO · 010 — ajustes de segurança para produção (28/11/2026)
-- Rodar no Supabase › SQL Editor, um bloco por vez.

-- =====================================================================
-- BLOCO 1 — Limpar o nome do arquivo do certificado (que continha a senha)
-- dos registros 581, 585, 597, 604, 608 e 609 do log de acessos.
-- O log continua imutável para os usuários; esta é uma correção única,
-- feita pelo administrador do banco.
-- =====================================================================
update acessos
   set alvo = 'Certificado digital (nome do arquivo removido por segurança)'
 where id in (581, 585, 597, 604, 608, 609);

-- Conferência (deve mostrar as 6 linhas já corrigidas):
select id, em, acao, alvo from acessos where id in (581, 585, 597, 604, 608, 609);


-- =====================================================================
-- BLOCO 2 — Exigir a verificação em duas etapas da EQUIPE também no banco.
-- Só rode DEPOIS que todas as pessoas da equipe tiverem ativado o código
-- no celular (o painel já pede isso no primeiro login).
-- Clientes do portal não são afetados.
-- A tabela "perfis" fica de fora de propósito: o painel precisa ler o
-- perfil antes de pedir o código.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['empresas','documentos','mensagens','notificacoes','nfse','lgpd_solicitacoes',
                           'incidentes','estado','empresa_usuarios','faturas','contratos','financeiro']
  loop
    if to_regclass('public.'||t) is not null then
      execute format('drop policy if exists mfa_equipe on public.%I', t);
      execute format($p$create policy mfa_equipe on public.%I as restrictive for all to authenticated
                        using (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')
                        with check (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')$p$, t);
    end if;
  end loop;
end $$;


-- =====================================================================
-- BLOCO 3 — (quando precisar) Redefinir a verificação de quem trocou de celular.
-- Troque o e-mail e rode. Na próxima entrada, a pessoa cadastra o novo celular.
-- =====================================================================
-- delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'pessoa@nexioic.com.br');
