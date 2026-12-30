-- 018 — Regras do Storage: as dos buckets de uso com login passam a valer só para quem está logado
-- NÃO RODE ainda: primeiro rode a PARTE 1 e confira a lista.
--
-- Motivo: regras de "documentos" (portal do cliente e documentos internos) que valem para "public"
-- também são avaliadas para visitantes sem login. Como elas consultam tabelas que o visitante não pode ler,
-- qualquer envio ou download pelo link público quebra com "permission denied for table ...".
-- As regras feitas para visitantes (bucket "societario": soc_cliente_envia e soc_cliente_baixa) NÃO mudam.

-- PARTE 1 — conferir as regras atuais (só leitura)
select policyname, cmd, roles, permissive, qual, with_check
  from pg_policies
 where schemaname = 'storage' and tablename = 'objects'
 order by policyname;

-- PARTE 2 — passar para "authenticated" as regras do bucket "documentos" criadas sem destino (valem para "public").
-- Pelos arquivos do sistema, são estas três (portal do cliente e documentos internos):
--   sto_sel (baixar), sto_ins (enviar), sto_del (apagar)
-- Se a PARTE 1 mostrar outra regra com "{public}" que não seja do bucket "societario", me avise antes.
do $$
declare n text;
begin
  foreach n in array array['sto_sel','sto_ins','sto_del','sto_upd'] loop
    if exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname=n) then
      execute format('alter policy %I on storage.objects to authenticated', n);
      raise notice 'ajustada: %', n;
    end if;
  end loop;
end $$;

-- PARTE 3 — conferência: nenhuma regra fora do "societario" deve continuar com "public"
select policyname, roles from pg_policies
 where schemaname = 'storage' and tablename = 'objects'
 order by policyname;
