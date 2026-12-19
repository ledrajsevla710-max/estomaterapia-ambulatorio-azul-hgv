-- Alta/readmissão e prontuário somente para enfermeiro com cadastro aprovado.
-- Uma enfermeira administradora mantém o acesso assistencial em painel separado.
DO $policies$
DECLARE t text; pred text := 'exists(select 1 from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id where a.user_id=(select auth.uid()) and a.categoria=''enfermeiro'' and s.categoria=a.categoria and s.estado=''aprovado'')';
BEGIN
 FOREACH t IN ARRAY ARRAY['pacientes','historico_feridas','fichas_curativo','paciente_transicoes'] LOOP
  EXECUTE format('alter policy hgv_categoria_clinica on public.%I using (%s) with check (%s)',t,pred,pred);
 END LOOP;
END
$policies$;
CREATE OR REPLACE FUNCTION hgv_private.equipe_anotar(p_paciente uuid, p_ciclo integer, p_atendimento timestamp with time zone, p_procedimentos text, p_materiais text, p_observacoes text, p_intercorrencias text, p_confirmado boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare uid uuid:=auth.uid(); cat text; s public.solicitacoes_profissionais%rowtype; v hgv_private.equipe_vinculos%rowtype; nome_enf text; c integer; novo uuid;
begin
 select categoria into cat from public.profissionais_autorizados where user_id=uid;
 if cat is null or cat not in ('tecnico','auxiliar') or p_confirmado is distinct from true then raise exception 'Acesso ou confirmação inválidos';end if;
 select * into s from public.solicitacoes_profissionais where user_id=uid and categoria=cat and estado='aprovado';
 if not found then raise exception 'Cadastro profissional não confirmado';end if;
 select ciclo_atendimento into c from public.pacientes where id=p_paciente and situacao_atendimento='em_atendimento' for share;
 if not found or c is distinct from p_ciclo then raise exception 'Ciclo encerrado ou desatualizado';end if;
 select * into v from hgv_private.equipe_vinculos where paciente_id=p_paciente and ciclo=c and colaborador_id=uid and ativo for share;
 if not found or not exists(select 1 from public.profissionais_autorizados a join public.solicitacoes_profissionais sn on sn.user_id=a.user_id where a.user_id=v.enfermeiro_id and a.categoria='enfermeiro' and sn.categoria=a.categoria and sn.estado='aprovado') then raise exception 'Supervisão não autorizada';end if;
 select coalesce((select nome_completo from public.solicitacoes_profissionais where user_id=v.enfermeiro_id and estado='aprovado'),(select nome_completo from public.perfis_profissionais where id=v.enfermeiro_id)) into nome_enf;
 if nome_enf is null then raise exception 'Enfermeiro responsável precisa completar sua identificação';end if;
 if p_atendimento is null or p_atendimento>now()+interval '5 minutes' or p_atendimento<now()-interval '365 days' then raise exception 'Data ou horário inválido';end if;
 insert into hgv_private.equipe_anotacoes(paciente_id,ciclo,autor_id,autor_nome,autor_coren,categoria,enfermeiro_id,enfermeiro_nome,referencia_prescricao,atendimento_em,procedimentos,materiais,observacoes,intercorrencias)
 values(p_paciente,c,uid,s.nome_completo,s.coren,cat,v.enfermeiro_id,nome_enf,v.orientacao,p_atendimento,trim(p_procedimentos),trim(p_materiais),coalesce(trim(p_observacoes),''),coalesce(trim(p_intercorrencias),'')) returning id into novo;
 return novo;
end$function$;
CREATE OR REPLACE FUNCTION hgv_private.equipe_contexto(p_paciente uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare uid uuid:=auth.uid(); cat text; c integer; permitido boolean:=false; res jsonb;
begin
 select a.categoria into cat from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id where a.user_id=uid and s.categoria=a.categoria and s.estado='aprovado';
 if cat is null then raise exception 'Acesso não autorizado';end if;
 res:=jsonb_build_object('categoria',cat);
 if cat='enfermeiro' then
 res:=res||jsonb_build_object('colaboradores',coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'nome',s.nome_completo,'coren',s.coren,'categoria',a.categoria) order by s.nome_completo) from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id where a.categoria in ('tecnico','auxiliar') and s.estado='aprovado' and s.categoria=a.categoria),'[]'::jsonb));
 else
 res:=res||jsonb_build_object('pacientes',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.id,p.nome_completo,p.ciclo_atendimento from public.pacientes p join hgv_private.equipe_vinculos v on p.id=v.paciente_id and p.ciclo_atendimento=v.ciclo join public.profissionais_autorizados e on e.user_id=v.enfermeiro_id and e.categoria='enfermeiro' join public.solicitacoes_profissionais se on se.user_id=e.user_id and se.estado='aprovado' and se.categoria=e.categoria where v.colaborador_id=uid and v.ativo and p.situacao_atendimento='em_atendimento' order by p.nome_completo limit 100)x),'[]'::jsonb));
 end if;
 if p_paciente is null then return res;end if;
 select p.ciclo_atendimento into c from public.pacientes p where p.id=p_paciente;
 if not found then raise exception 'Paciente indisponível';end if;
 permitido:=cat='enfermeiro' or exists(select 1 from hgv_private.equipe_vinculos v join public.pacientes p on p.id=v.paciente_id and p.ciclo_atendimento=v.ciclo join public.profissionais_autorizados e on e.user_id=v.enfermeiro_id and e.categoria='enfermeiro' join public.solicitacoes_profissionais se on se.user_id=e.user_id and se.estado='aprovado' and se.categoria=e.categoria where v.paciente_id=p_paciente and v.ciclo=c and v.colaborador_id=uid and v.ativo and p.situacao_atendimento='em_atendimento');
 if not permitido then raise exception 'Paciente não atribuído';end if;
 res:=res||jsonb_build_object('paciente',(select jsonb_build_object('id',id,'nome_completo',nome_completo,'ciclo_atendimento',ciclo_atendimento,'situacao_atendimento',situacao_atendimento) from public.pacientes where id=p_paciente),'vinculos',coalesce((select jsonb_agg(to_jsonb(x)) from (select v.colaborador_id,v.orientacao,v.ativo,coalesce(s.nome_completo,pf.nome_completo,'Enfermeiro responsável') as enfermeiro from hgv_private.equipe_vinculos v left join public.solicitacoes_profissionais s on s.user_id=v.enfermeiro_id left join public.perfis_profissionais pf on pf.id=v.enfermeiro_id where v.paciente_id=p_paciente and v.ciclo=c and (cat='enfermeiro' or v.colaborador_id=uid))x),'[]'::jsonb),
 'anotacoes',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,ciclo,autor_nome,autor_coren,categoria,enfermeiro_nome,atendimento_em,registrado_em,procedimentos,materiais,observacoes,intercorrencias,referencia_prescricao from hgv_private.equipe_anotacoes where paciente_id=p_paciente and (cat='enfermeiro' or ciclo=c) order by registrado_em desc limit 100)x),'[]'::jsonb));
 return res;
end$function$;
CREATE OR REPLACE FUNCTION hgv_private.equipe_vincular(p_paciente uuid, p_colaborador uuid, p_orientacao text, p_ativo boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare uid uuid:=auth.uid(); c integer;
begin
 if uid is null or not exists(select 1 from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id where a.user_id=uid and a.categoria='enfermeiro' and s.categoria=a.categoria and s.estado='aprovado') then raise exception 'Somente enfermeiro autorizado'; end if;
 if p_ativo is null then raise exception 'Ação inválida';end if;
 select ciclo_atendimento into c from public.pacientes where id=p_paciente and situacao_atendimento='em_atendimento' for share;
 if not found then raise exception 'Paciente sem ciclo ativo';end if;
 if p_ativo then
 if not exists(select 1 from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id where a.user_id=p_colaborador and a.categoria in ('tecnico','auxiliar') and s.estado='aprovado' and s.categoria=a.categoria) then raise exception 'Colaborador não autorizado';end if;
 if p_orientacao is null or length(trim(p_orientacao))<3 or length(p_orientacao)>4000 then raise exception 'Informe a referência à prescrição de enfermagem';end if;
 insert into hgv_private.equipe_vinculos values(p_paciente,c,p_colaborador,uid,trim(p_orientacao),true,now())
 on conflict(paciente_id,ciclo,colaborador_id) do update set enfermeiro_id=uid,orientacao=excluded.orientacao,ativo=true,atualizado_em=now();
 else
 update hgv_private.equipe_vinculos set ativo=false,atualizado_em=now() where paciente_id=p_paciente and ciclo=c and colaborador_id=p_colaborador;
 end if;
end$function$;
CREATE OR REPLACE FUNCTION hgv_private.registrar_transicao(p_paciente uuid, p_versao integer, p_tipo text, p_reincidencia boolean, p_observacao text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE uid uuid:=auth.uid(); p public.pacientes%ROWTYPE; novo_ciclo integer; instante timestamptz;
BEGIN
 IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.profissionais_autorizados a JOIN public.solicitacoes_profissionais s ON s.user_id=a.user_id WHERE a.user_id=uid AND a.categoria='enfermeiro' AND s.categoria=a.categoria AND s.estado='aprovado') THEN
  RAISE EXCEPTION 'Somente enfermeiro autorizado pode registrar alta ou readmissão' USING ERRCODE='42501';
 END IF;
 SELECT * INTO p FROM public.pacientes WHERE id=p_paciente FOR UPDATE;
 IF NOT FOUND OR p_versao IS DISTINCT FROM p.versao_situacao THEN
  RAISE EXCEPTION 'Cadastro alterado; atualize a lista' USING ERRCODE='P0001';
 END IF;
 IF p_tipo='alta' AND p.situacao_atendimento='em_atendimento' AND p_reincidencia IS NULL THEN
  novo_ciclo:=p.ciclo_atendimento;
 ELSIF p_tipo='readmissao' AND p.situacao_atendimento='alta' AND p_reincidencia IS NOT NULL THEN
  novo_ciclo:=p.ciclo_atendimento+1;
 ELSE RAISE EXCEPTION 'Transição inválida' USING ERRCODE='P0001';
 END IF;
 instante:=clock_timestamp();
 INSERT INTO public.paciente_transicoes(paciente_id,tipo,ciclo,versao,reincidencia,observacao,registrado_em,registrado_por)
 VALUES(p_paciente,p_tipo,novo_ciclo,p.versao_situacao+1,p_reincidencia,nullif(trim(p_observacao),''),instante,uid);
 UPDATE public.pacientes SET
  situacao_atendimento=CASE WHEN p_tipo='alta' THEN 'alta' ELSE 'em_atendimento' END,
  ciclo_atendimento=novo_ciclo,
  reincidencias=p.reincidencias+CASE WHEN p_reincidencia IS TRUE THEN 1 ELSE 0 END,
  versao_situacao=p.versao_situacao+1,
  ultima_alta_em=CASE WHEN p_tipo='alta' THEN instante ELSE p.ultima_alta_em END,
  ultima_readmissao_em=CASE WHEN p_tipo='readmissao' THEN instante ELSE p.ultima_readmissao_em END
 WHERE id=p_paciente;
END $function$;
