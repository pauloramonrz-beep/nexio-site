-- =====================================================================
-- 011 — Administrador define ou cria a senha de usuários (equipe e clientes)
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Só quem é ADMINISTRADOR da equipe consegue usar estas funções.
-- A senha é gravada só como hash (bcrypt), nunca em texto. Cada uso fica
-- registrado no log de acessos (sem a senha).
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- 1) Definir/trocar a senha de um usuário que já existe
create or replace function admin_definir_senha(p_usuario uuid, p_senha text, p_trocar boolean default true)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare em text;
begin
  if coalesce(nivel_eq()::text, '') <> 'admin' then raise exception 'sem_permissao'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'senha_curta'; end if;
  select email into em from auth.users where id = p_usuario;
  if em is null then raise exception 'usuario_nao_encontrado'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('trocar_senha', p_trocar),
         banned_until = null,
         updated_at = now()
   where id = p_usuario;
  perform registrar_acesso(null, 'Definiu a senha de um usuário', em);
end $$;

-- 2) Criar um usuário já com senha (sem depender do e-mail de convite).
--    Se o e-mail já existir, só define a senha. Devolve o id do usuário.
create or replace function admin_criar_usuario(p_email text, p_nome text, p_senha text, p_trocar boolean default true)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; em text := lower(trim(p_email));
begin
  if coalesce(nivel_eq()::text, '') <> 'admin' then raise exception 'sem_permissao'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'senha_curta'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'email_invalido'; end if;
  select id into uid from auth.users where lower(email) = em;
  if uid is not null then
    perform admin_definir_senha(uid, p_senha, p_trocar);
    if coalesce(p_nome, '') <> '' then update perfis set nome = p_nome where id = uid; end if;
    return uid;
  end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
          extensions.crypt(p_senha, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('nome', coalesce(nullif(p_nome, ''), split_part(em, '@', 1)), 'trocar_senha', p_trocar),
          now(), now(), '', '', '', '');
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid::text, uid,
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true),
          'email', now(), now(), now());
  perform registrar_acesso(null, 'Criou usuário com senha', em);
  return uid;   -- o perfil é criado pelo gatilho ao_criar_usuario
end $$;

revoke all on function admin_definir_senha(uuid, text, boolean) from public, anon;
revoke all on function admin_criar_usuario(text, text, text, boolean) from public, anon;
grant execute on function admin_definir_senha(uuid, text, boolean) to authenticated;
grant execute on function admin_criar_usuario(text, text, text, boolean) to authenticated;
