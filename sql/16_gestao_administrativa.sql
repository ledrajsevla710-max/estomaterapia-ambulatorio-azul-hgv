-- Consulta operacional de consumo; agregada, sem prontuários ou dados de terceiros.
create or replace function hgv_private.tecnico_cadastro(p_acao text,p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); pid uuid; paciente public.pacientes%rowtype; q text; numeros text; pg integer; cns text; nasc date; campos text[]:=array['nome_completo','nome_mae','cartao_sus','data_nascimento','sexo','raca','escolaridade','ocupacao_atual','telefone','endereco','cidade','estado','renda_familiar','procedencia','situacao_conjugal']; dados jsonb; res jsonb; novo boolean; atual timestamptz; data_ini date; data_fim date;
begin
 if uid is null or not exists(select 1 from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id join auth.users u on u.id=a.user_id where a.user_id=uid and a.categoria in ('tecnico','auxiliar') and s.categoria=a.categoria and s.estado='aprovado' and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'Somente técnico ou auxiliar autorizado';end if;
 if p_acao='listar' then
   q:=left(trim(coalesce(p_dados->>'termo','')),100);
   numeros:=regexp_replace(q,'[^0-9]','','g');
   pg:=greatest(0,least(5000,coalesce((p_dados->>'pagina')::int,0)));
   select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into res from (
    select id,nome_completo,data_nascimento,case when cartao_sus is not null then '•••• '||right(cartao_sus,4) end as sus_parcial,situacao_atendimento
    from public.pacientes where q='' or (q ~ '^[0-9 .-]+$' and length(numeros)>=4 and position(numeros in coalesce(cartao_sus,''))>0) or (q !~ '^[0-9 .-]+$' and position(lower(q) in lower(nome_completo))>0)
    order by nome_completo,id offset pg*20 limit 21
   )x;
   return res;
 end if;
 pid:=nullif(p_dados->>'id','')::uuid;
 if p_acao='consumo' then raise exception 'Planilhas de materiais exclusivas da administração' using errcode='42501';end if;
 if p_acao in ('declaracao','preparar_declaracao') then
   raise exception 'Declarações são exclusivas de enfermeiro autorizado' using errcode='42501';
 end if;
 if p_acao='obter' then
   select * into paciente from public.pacientes where id=pid;
   if not found then raise exception 'Paciente indisponível';end if;
   insert into hgv_private.cadastro_tecnico_auditoria(paciente_id,tecnico_id,acao) values(pid,uid,'consulta');
   select jsonb_object_agg(k,to_jsonb(paciente)->k) into res from unnest(campos||array['id','updated_at','situacao_atendimento']) k;
   return res;
 end if;
 if p_acao<>'salvar' then raise exception 'Ação inválida';end if;
 dados:=p_dados->'campos';
 if jsonb_typeof(dados) is distinct from 'object' or exists(select 1 from jsonb_object_keys(dados) k where not(k=any(campos))) then raise exception 'Campos inválidos';end if;
 if exists(select 1 from jsonb_each_text(dados) k where length(k.value)>300) then raise exception 'Campo muito longo';end if;
 if length(trim(coalesce(dados->>'nome_completo',''))) not between 3 and 150 then raise exception 'Nome obrigatório';end if;
 novo:=pid is null;
 if not novo then
   select * into paciente from public.pacientes where id=pid for update;
   if not found then raise exception 'Paciente indisponível';end if;
   atual:=nullif(p_dados->>'updated_at','')::timestamptz;
   if atual is distinct from paciente.updated_at then raise exception 'Cadastro desatualizado';end if;
 end if;
 cns:=nullif(regexp_replace(coalesce(dados->>'cartao_sus',''),'[^0-9]','','g'),'');
 if cns is not null and length(cns)<>15 and (novo or cns is distinct from paciente.cartao_sus) then raise exception 'CNS deve ter 15 dígitos';end if;
 nasc:=nullif(dados->>'data_nascimento','')::date;
 if nasc>current_date then raise exception 'Data de nascimento inválida';end if;
 if novo then
  insert into public.pacientes(nome_completo,nome_mae,cartao_sus,data_nascimento,sexo,raca,escolaridade,ocupacao_atual,telefone,endereco,cidade,estado,renda_familiar,procedencia,situacao_conjugal,criado_por)
  values(trim(dados->>'nome_completo'),nullif(trim(dados->>'nome_mae'),''),cns,nasc,nullif(trim(dados->>'sexo'),''),nullif(trim(dados->>'raca'),''),nullif(trim(dados->>'escolaridade'),''),nullif(trim(dados->>'ocupacao_atual'),''),nullif(trim(dados->>'telefone'),''),nullif(trim(dados->>'endereco'),''),coalesce(nullif(trim(dados->>'cidade'),''),'Teresina'),coalesce(nullif(upper(trim(dados->>'estado')),''),'PI'),nullif(trim(dados->>'renda_familiar'),''),nullif(trim(dados->>'procedencia'),''),nullif(trim(dados->>'situacao_conjugal'),''),uid)
  returning * into paciente;
 else
  update public.pacientes set nome_completo=trim(dados->>'nome_completo'),nome_mae=nullif(trim(dados->>'nome_mae'),''),cartao_sus=cns,data_nascimento=nasc,sexo=nullif(trim(dados->>'sexo'),''),raca=nullif(trim(dados->>'raca'),''),escolaridade=nullif(trim(dados->>'escolaridade'),''),ocupacao_atual=nullif(trim(dados->>'ocupacao_atual'),''),telefone=nullif(trim(dados->>'telefone'),''),endereco=nullif(trim(dados->>'endereco'),''),cidade=coalesce(nullif(trim(dados->>'cidade'),''),'Teresina'),estado=coalesce(nullif(upper(trim(dados->>'estado')),''),'PI'),renda_familiar=nullif(trim(dados->>'renda_familiar'),''),procedencia=nullif(trim(dados->>'procedencia'),''),situacao_conjugal=nullif(trim(dados->>'situacao_conjugal'),'') where id=pid returning * into paciente;
 end if;
 insert into hgv_private.cadastro_tecnico_auditoria(paciente_id,tecnico_id,acao) values(paciente.id,uid,case when novo then 'cadastro' else 'edicao' end);
 select jsonb_object_agg(k,to_jsonb(paciente)->k) into res from unnest(campos||array['id','updated_at','situacao_atendimento']) k;
 return res;
end$$;

-- Administração: atribuição de função ADM somente a enfermeiras aprovadas, e relatórios de materiais.
CREATE OR REPLACE FUNCTION hgv_private.admin_operacao(p_acao text,p_dados jsonb default '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=auth.uid(); pid uuid; res jsonb; data_ini date; data_fim date; alvo uuid; anterior text; novo_papel text; termo text;
BEGIN
 IF uid IS NULL OR NOT EXISTS(select 1 from public.profissionais_autorizados where user_id=uid and papel='administrador') THEN
  RAISE EXCEPTION 'Acesso exclusivo da administração' USING ERRCODE='42501';
 END IF;
 IF p_acao='papeis' THEN
   IF jsonb_typeof(p_dados->'ids') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'ids')>100 THEN RAISE EXCEPTION 'Lista inválida';END IF;
   SELECT coalesce(jsonb_agg(jsonb_build_object('user_id',a.user_id,'papel',a.papel)),'[]'::jsonb) INTO res
   FROM public.profissionais_autorizados a WHERE a.user_id IN (SELECT x::uuid FROM jsonb_array_elements_text(p_dados->'ids') x);
   RETURN res;
 ELSIF p_acao='papel_adm' THEN
   alvo:=nullif(p_dados->>'user_id','')::uuid;
   IF alvo IS NULL OR alvo=uid OR jsonb_typeof(p_dados->'administrador') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Operação inválida';END IF;
   LOCK TABLE public.profissionais_autorizados IN SHARE ROW EXCLUSIVE MODE;
   IF NOT EXISTS(select 1 from public.profissionais_autorizados where user_id=uid and papel='administrador') THEN RAISE EXCEPTION 'Acesso exclusivo da administração' USING ERRCODE='42501';END IF;
   SELECT a.papel INTO anterior FROM public.profissionais_autorizados a
    JOIN public.solicitacoes_profissionais s ON s.user_id=a.user_id JOIN auth.users u ON u.id=a.user_id
    WHERE a.user_id=alvo AND a.categoria='enfermeiro' AND s.categoria='enfermeiro' AND s.estado='aprovado' AND u.email_confirmed_at IS NOT NULL AND (u.banned_until IS NULL OR u.banned_until<=now());
   IF anterior IS NULL THEN RAISE EXCEPTION 'Somente enfermeiro aprovado pode receber ou perder a função administrativa' USING ERRCODE='42501';END IF;
   novo_papel:=CASE WHEN (p_dados->>'administrador')::boolean THEN 'administrador' ELSE 'profissional' END;
   IF anterior<>novo_papel THEN
    UPDATE public.profissionais_autorizados SET papel=novo_papel WHERE user_id=alvo;
    INSERT INTO public.auditoria_autorizacoes(solicitante,administrador,estado_anterior,estado_novo) VALUES(alvo,uid,anterior,novo_papel);
   END IF;
   RETURN jsonb_build_object('papel',novo_papel);
 ELSIF p_acao='listar_pacientes' THEN
   termo:=left(trim(coalesce(p_dados->>'termo','')),100);
   IF length(termo)<2 THEN RETURN '[]'::jsonb; END IF;
   SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) INTO res FROM (
     SELECT id,nome_completo FROM public.pacientes WHERE position(lower(termo) in lower(nome_completo))>0 ORDER BY nome_completo,id LIMIT 30
   ) x;
   RETURN res;
 ELSIF p_acao='consumo' THEN
   pid:=nullif(p_dados->>'id','')::uuid;
   data_ini:=nullif(p_dados->>'inicio','')::date;data_fim:=nullif(p_dados->>'fim','')::date;
   IF data_ini IS NULL OR data_fim IS NULL OR data_ini>data_fim OR data_fim-data_ini>366 THEN RAISE EXCEPTION 'Informe período de até 366 dias';END IF;
   IF pid IS NOT NULL AND NOT EXISTS(select 1 from public.pacientes where id=pid) THEN RAISE EXCEPTION 'Paciente indisponível';END IF;
   -- Não retorna nomes, datas por atendimento, identificadores, texto livre ou fichas.
   with itens as (
     select g.grupo, j.key as chave, regexp_match(trim(j.value),'^([0-9]{1,9}([.,][0-9]{1,6})?)[[:space:]]*([[:alpha:] .]*)$') as m
     from public.fichas_curativo f
     cross join lateral (values ('Material',f.materiais_consumo),('Cobertura',f.coberturas_utilizadas)) g(grupo, mapa)
     cross join lateral jsonb_each_text(case when jsonb_typeof(g.mapa)='object' then g.mapa else '{}'::jsonb end) j
     where f.data_atendimento between data_ini and data_fim and (pid is null or f.paciente_id=pid)
       and (g.grupo='Material' and j.key in ('sf_09','gaze_esteril','luva_procedimento','luva_esteril','atadura','outros_materiais') or
       g.grupo='Cobertura' and j.key in ('hidrogel_colagenase','alginato_calcio','hidrocoloide','espuma_antimicrobiana','age','urgotul','urgoclean','urgoclean_ag','urgostart','urgotul_ag','dac','aquacel_ag_extra','hidrofibra','espuma_poliuretano','carvao_prata','outras_coberturas'))
       and length(trim(coalesce(j.value,'')))>0
   ), unidades as (
      select grupo,chave,m,
       case when m is null then 'não quantificado' when trim(m[3])='' then 'não informada'
       when lower(trim(m[3])) in ('unidade','unidades','un','und','pacote','pacotes','par','pares','caixa','caixas','rolo','rolos','ml','l','g','mg','cm','frasco','frascos','tubo','tubos','ampola','ampolas','bisnaga','bisnagas','compressa','compressas','folha','folhas','peça','peças') then lower(trim(m[3]))
       else 'não quantificado' end as unidade
      from itens
   ), totais as (
      select grupo,chave,unidade, count(*) as registros,
      sum(case when unidade<>'não quantificado' then replace(m[1],',','.')::numeric else null end) as total
      from unidades group by grupo,chave,unidade order by grupo,chave,unidade
   )
   select coalesce(jsonb_agg(to_jsonb(totais)),'[]'::jsonb) into res from totais;
   return res;
 end if;
 RAISE EXCEPTION 'Ação inválida';
END $$;
CREATE OR REPLACE FUNCTION public.hgv_admin_operacao(p_acao text,p_dados jsonb default '{}'::jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$select hgv_private.admin_operacao(p_acao,p_dados)$$;
REVOKE ALL ON FUNCTION hgv_private.admin_operacao(text,jsonb),public.hgv_admin_operacao(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION hgv_private.admin_operacao(text,jsonb),public.hgv_admin_operacao(text,jsonb) TO authenticated;
