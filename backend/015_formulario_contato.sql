-- =====================================================================
-- 015 — Formulário "Fale com a NEXIO" do site → lead no comercial
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
--
-- Segurança:
--  • Qualquer visitante pode SÓ ENVIAR (inserir). Ninguém de fora consegue ler,
--    alterar ou apagar contatos.
--  • Tamanho de cada campo limitado, e-mail validado, aceite LGPD obrigatório.
--  • Anti-spam: no máximo 20 envios a cada 10 minutos no site todo e
--    1 envio por telefone a cada 10 minutos.
--  • Só a equipe (com autenticador confirmado) lê os contatos.
-- =====================================================================
create table if not exists contatos_site (
  id            uuid primary key default gen_random_uuid(),
  criado_em     timestamptz not null default now(),
  nome          text not null check (char_length(nome) between 2 and 120),
  empresa       text check (empresa is null or char_length(empresa) <= 150),
  telefone      text not null check (char_length(telefone) between 8 and 30),
  email         text check (email is null or (char_length(email) <= 150 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  cidade        text check (cidade is null or char_length(cidade) <= 80),
  interesse     text check (interesse is null or char_length(interesse) <= 80),
  mensagem      text check (mensagem is null or char_length(mensagem) <= 2000),
  origem_pagina text check (origem_pagina is null or char_length(origem_pagina) <= 200),
  consentimento boolean not null check (consentimento),
  status        text not null default 'novo' check (status in ('novo','lead','descartado')),
  lead_id       text,
  tratado_em    timestamptz,
  tratado_por   uuid
);
alter table contatos_site enable row level security;

-- visitante: só insere, e só estes campos
revoke all on contatos_site from anon;
grant insert (nome, empresa, telefone, email, cidade, interesse, mensagem, origem_pagina, consentimento) on contatos_site to anon;
grant select, insert, update, delete on contatos_site to authenticated;

drop policy if exists cs_envio  on contatos_site;
drop policy if exists cs_equipe on contatos_site;
drop policy if exists mfa_equipe on contatos_site;
create policy cs_envio on contatos_site for insert to anon, authenticated
  with check (status = 'novo' and lead_id is null and tratado_em is null and consentimento);
create policy cs_equipe on contatos_site for all to authenticated
  using (eh_equipe()) with check (eh_equipe());
create policy mfa_equipe on contatos_site as restrictive for all to authenticated
  using (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')
  with check (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2');

-- anti-spam
create or replace function contatos_site_limite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from contatos_site where criado_em > now() - interval '10 minutes') >= 20 then
    raise exception 'limite_envios';
  end if;
  if exists (select 1 from contatos_site
              where regexp_replace(telefone, '\D', '', 'g') = regexp_replace(new.telefone, '\D', '', 'g')
                and criado_em > now() - interval '10 minutes') then
    raise exception 'envio_repetido';
  end if;
  new.status := 'novo'; new.lead_id := null; new.tratado_em := null; new.tratado_por := null; new.criado_em := now();
  return new;
end $$;
drop trigger if exists contatos_site_limite on contatos_site;
create trigger contatos_site_limite before insert on contatos_site for each row execute function contatos_site_limite();

-- conferência
select 'contatos_site pronta' as situacao, count(*) as contatos from contatos_site;
