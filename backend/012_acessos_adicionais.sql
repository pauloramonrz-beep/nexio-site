-- =====================================================================
-- 012 — Acessos adicionais por pessoa da equipe (além do nível)
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Só o Administrador altera. A própria pessoa não consegue se dar acessos.
-- =====================================================================
alter table perfis add column if not exists acessos_extra text[] not null default '{}';

create or replace function meus_extras() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select acessos_extra from perfis where id = auth.uid() and ativo), '{}'::text[])
$$;

create or replace function tem_extra(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select k = any(meus_extras())
$$;
grant execute on function meus_extras() to authenticated;
grant execute on function tem_extra(text) to authenticated;

-- a pessoa pode editar o próprio perfil (nome, telefone...), mas não os próprios acessos
drop policy if exists perfis_upd_self on perfis;
create policy perfis_upd_self on perfis for update using (id = auth.uid())
  with check (id = auth.uid() and tipo = meu_tipo()
              and nivel_eq is not distinct from nivel_eq()
              and acessos_extra is not distinct from meus_extras());

-- "Ver todos os clientes": além de admin e gestor, quem tiver o acesso adicional
create or replace function equipe_ve_empresa(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_equipe() and (nivel_eq() in ('admin','gestor') or tem_extra('todos_clientes')
     or exists(select 1 from carteira c where c.empresa_id = e and c.usuario_id = auth.uid()))
$$;

-- "Financeiro, contratos e notas da NEXIO"
drop policy if exists ct_eq on contratos;
create policy ct_eq on contratos for all
  using (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')))
  with check (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')));
drop policy if exists ft_eq on faturas;
create policy ft_eq on faturas for all
  using (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')))
  with check (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')));

-- "Registro de acessos"
create or replace function acessos_recentes(p_limite int default 2000)
returns table (em timestamptz, nome text, tipo text, nivel text, empresa uuid, acao text, alvo text, ip inet)
language sql stable security definer set search_path = public as $$
  select a.em, coalesce(p.nome, '—'), coalesce(p.tipo, '—'), coalesce(p.nivel_eq::text, ''), a.empresa_id, a.acao, a.alvo, a.ip
    from acessos a left join perfis p on p.id = a.usuario_id
   where nivel_eq() in ('admin','gestor') or tem_extra('acessos')
   order by a.em desc limit p_limite
$$;
grant execute on function acessos_recentes(int) to authenticated;
