-- Additive migration: preserves existing accounts/records; category separate from administrative role.
alter table public.profissionais_autorizados add column categoria text not null default 'enfermeiro' check(categoria in ('enfermeiro','tecnico','auxiliar'));
alter table public.solicitacoes_profissionais add column categoria text not null default 'a_confirmar' check(categoria in ('a_confirmar','enfermeiro','tecnico','auxiliar'));
update public.solicitacoes_profissionais s set categoria=a.categoria from public.profissionais_autorizados a where a.user_id=s.user_id and s.estado='aprovado';
-- Existing clinical tables remain accessible to the existing nursing accounts only. Direct REST calls by technical accounts are denied.
do $$declare t text;begin
 foreach t in array array['pacientes','historico_feridas','fichas_curativo','paciente_transicoes'] loop
 execute format('create policy hgv_categoria_clinica on public.%I as restrictive for all to authenticated using (exists(select 1 from public.profissionais_autorizados a where a.user_id=(select auth.uid()) and a.categoria=''enfermeiro'')) with check (exists(select 1 from public.profissionais_autorizados a where a.user_id=(select auth.uid()) and a.categoria=''enfermeiro''))',t);
 end loop;
end$$;
-- Private functions follow the existing public invoker/private definer pattern.
create function hgv_private.solicitar_categoria(p_nome text,p_coren text,p_unidade text,p_categoria text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_categoria is null or p_categoria not in ('enfermeiro','tecnico','auxiliar') then raise exception 'Categoria inválida'; end if;
 perform hgv_private.solicitar_acesso(p_nome,p_coren,p_unidade);
 update public.solicitacoes_profissionais set categoria=p_categoria where user_id=auth.uid() and estado='pendente';
end$$;
create function public.hgv_solicitar_categoria(p_nome text,p_coren text,p_unidade text,p_categoria text) returns void
language sql security invoker set search_path=pg_catalog as $$select hgv_private.solicitar_categoria(p_nome,p_coren,p_unidade,p_categoria)$$;
-- Old clients cannot approve without showing the category. Rejection and suspension remain functional.
create or replace function hgv_private.decidir_acesso(p_user_id uuid,p_decisao text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); anterior text;
begin
 if uid is null or not exists(select 1 from public.profissionais_autorizados where user_id=uid and papel='administrador') then raise exception 'Somente a administração'; end if;
 if p_user_id=uid or exists(select 1 from public.profissionais_autorizados where user_id=p_user_id and papel='administrador') then raise exception 'Não é permitido modificar administradores'; end if;
 select estado into anterior from public.solicitacoes_profissionais where user_id=p_user_id for update;
 if p_decisao='aprovado' then raise exception 'Atualize o aplicativo para confirmar a categoria profissional'; end if;
 if not coalesce((p_decisao='rejeitado' and anterior='pendente') or (p_decisao='suspenso' and anterior='aprovado'),false) then raise exception 'Transição inválida'; end if;
 delete from public.profissionais_autorizados where user_id=p_user_id and papel='profissional';
 update public.solicitacoes_profissionais set estado=p_decisao,decidido_em=now(),decidido_por=uid where user_id=p_user_id;
 insert into public.auditoria_autorizacoes(solicitante,administrador,estado_anterior,estado_novo) values(p_user_id,uid,anterior,p_decisao);
end$$;
create function hgv_private.decidir_categoria(p_user_id uuid,p_decisao text,p_categoria text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); s public.solicitacoes_profissionais%rowtype;
begin
 if p_decisao is distinct from 'aprovado' then perform hgv_private.decidir_acesso(p_user_id,p_decisao); return; end if;
 if uid is null or not exists(select 1 from public.profissionais_autorizados where user_id=uid and papel='administrador') then raise exception 'Somente a administração'; end if;
 if p_user_id=uid or exists(select 1 from public.profissionais_autorizados where user_id=p_user_id and papel='administrador') then raise exception 'Não é permitido modificar administradores'; end if;
 select * into s from public.solicitacoes_profissionais where user_id=p_user_id for update;
 if not found or s.estado not in ('pendente','rejeitado','suspenso') or p_categoria is null or p_categoria not in ('enfermeiro','tecnico','auxiliar') then raise exception 'Solicitação ou categoria inválida'; end if;
 if not exists(select 1 from auth.users where id=p_user_id and email_confirmed_at is not null) then raise exception 'E-mail não confirmado'; end if;
 insert into public.profissionais_autorizados(user_id,papel,categoria) values(p_user_id,'profissional',p_categoria);
 update public.solicitacoes_profissionais set estado='aprovado',categoria=p_categoria,decidido_em=now(),decidido_por=uid where user_id=p_user_id;
 insert into public.auditoria_autorizacoes(solicitante,administrador,estado_anterior,estado_novo) values(p_user_id,uid,s.estado,'aprovado');
end$$;
create function public.hgv_decidir_categoria(p_user_id uuid,p_decisao text,p_categoria text) returns void
language sql security invoker set search_path=pg_catalog as $$select hgv_private.decidir_categoria(p_user_id,p_decisao,p_categoria)$$;
-- Assignments and signed-by-account notes are private; no direct table API.
create table hgv_private.equipe_vinculos(
 paciente_id uuid not null references public.pacientes(id), ciclo integer not null,
 colaborador_id uuid not null references auth.users(id), enfermeiro_id uuid not null references auth.users(id),
 orientacao text not null check(length(orientacao) between 3 and 4000), ativo boolean not null default true,
 atualizado_em timestamptz not null default now(), primary key(paciente_id,ciclo,colaborador_id)
);
create table hgv_private.equipe_anotacoes(
 id uuid primary key default gen_random_uuid(), paciente_id uuid not null references public.pacientes(id), ciclo integer not null,
 autor_id uuid not null references auth.users(id), autor_nome text not null, autor_coren text not null,
 categoria text not null check(categoria in ('tecnico','auxiliar')), enfermeiro_id uuid not null references auth.users(id),
 enfermeiro_nome text not null, referencia_prescricao text not null,
 atendimento_em timestamptz not null, registrado_em timestamptz not null default now(),
 procedimentos text not null check(length(procedimentos) between 3 and 4000), materiais text not null check(length(materiais) between 1 and 4000),
 observacoes text not null check(length(observacoes)<=4000), intercorrencias text not null check(length(intercorrencias)<=4000)
);
create index equipe_vinculos_colaborador on hgv_private.equipe_vinculos(colaborador_id,ativo);
create index equipe_anotacoes_paciente on hgv_private.equipe_anotacoes(paciente_id,ciclo,registrado_em desc);
alter table hgv_private.equipe_vinculos enable row level security;
alter table hgv_private.equipe_anotacoes enable row level security;
revoke all on hgv_private.equipe_vinculos,hgv_private.equipe_anotacoes from public,anon,authenticated;
-- Nurse assigns a collaborator to the current care cycle with a reference to the existing prescription.
create function hgv_private.equipe_vincular(p_paciente uuid,p_colaborador uuid,p_orientacao text,p_ativo boolean) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); c integer;
begin
 if uid is null or not exists(select 1 from public.profissionais_autorizados where user_id=uid and categoria='enfermeiro') then raise exception 'Somente enfermeiro autorizado'; end if;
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
end$$;
create function public.hgv_equipe_vincular(p_paciente uuid,p_colaborador uuid,p_orientacao text,p_ativo boolean) returns void
language sql security invoker set search_path=pg_catalog as $$select hgv_private.equipe_vincular(p_paciente,p_colaborador,p_orientacao,p_ativo)$$;
-- Only assigned technical/auxiliary staff can see limited identifiers and their assigned patients' technical notes.
create function hgv_private.equipe_contexto(p_paciente uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); cat text; c integer; permitido boolean:=false; res jsonb;
begin
 select categoria into cat from public.profissionais_autorizados where user_id=uid;
 if cat is null then raise exception 'Acesso não autorizado';end if;
 res:=jsonb_build_object('categoria',cat);
 if cat='enfermeiro' then
 res:=res||jsonb_build_object('colaboradores',coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'nome',s.nome_completo,'coren',s.coren,'categoria',a.categoria) order by s.nome_completo) from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id where a.categoria in ('tecnico','auxiliar') and s.estado='aprovado' and s.categoria=a.categoria),'[]'::jsonb));
 else
 res:=res||jsonb_build_object('pacientes',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.id,p.nome_completo,p.ciclo_atendimento from public.pacientes p join hgv_private.equipe_vinculos v on p.id=v.paciente_id and p.ciclo_atendimento=v.ciclo join public.profissionais_autorizados e on e.user_id=v.enfermeiro_id and e.categoria='enfermeiro' where v.colaborador_id=uid and v.ativo and p.situacao_atendimento='em_atendimento' order by p.nome_completo limit 100)x),'[]'::jsonb));
 end if;
 if p_paciente is null then return res;end if;
 select p.ciclo_atendimento into c from public.pacientes p where p.id=p_paciente;
 if not found then raise exception 'Paciente indisponível';end if;
 permitido:=cat='enfermeiro' or exists(select 1 from hgv_private.equipe_vinculos v join public.pacientes p on p.id=v.paciente_id and p.ciclo_atendimento=v.ciclo join public.profissionais_autorizados e on e.user_id=v.enfermeiro_id and e.categoria='enfermeiro' where v.paciente_id=p_paciente and v.ciclo=c and v.colaborador_id=uid and v.ativo and p.situacao_atendimento='em_atendimento');
 if not permitido then raise exception 'Paciente não atribuído';end if;
 res:=res||jsonb_build_object('paciente',(select jsonb_build_object('id',id,'nome_completo',nome_completo,'ciclo_atendimento',ciclo_atendimento,'situacao_atendimento',situacao_atendimento) from public.pacientes where id=p_paciente),'vinculos',coalesce((select jsonb_agg(to_jsonb(x)) from (select v.colaborador_id,v.orientacao,v.ativo,coalesce(s.nome_completo,pf.nome_completo,'Enfermeiro responsável') as enfermeiro from hgv_private.equipe_vinculos v left join public.solicitacoes_profissionais s on s.user_id=v.enfermeiro_id left join public.perfis_profissionais pf on pf.id=v.enfermeiro_id where v.paciente_id=p_paciente and v.ciclo=c and (cat='enfermeiro' or v.colaborador_id=uid))x),'[]'::jsonb),
 'anotacoes',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,ciclo,autor_nome,autor_coren,categoria,enfermeiro_nome,atendimento_em,registrado_em,procedimentos,materiais,observacoes,intercorrencias,referencia_prescricao from hgv_private.equipe_anotacoes where paciente_id=p_paciente and (cat='enfermeiro' or ciclo=c) order by registrado_em desc limit 100)x),'[]'::jsonb));
 return res;
end$$;
create function public.hgv_equipe_contexto(p_paciente uuid default null) returns jsonb
language sql security invoker set search_path=pg_catalog as $$select hgv_private.equipe_contexto(p_paciente)$$;
create function hgv_private.equipe_anotar(p_paciente uuid,p_ciclo integer,p_atendimento timestamptz,p_procedimentos text,p_materiais text,p_observacoes text,p_intercorrencias text,p_confirmado boolean) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); cat text; s public.solicitacoes_profissionais%rowtype; v hgv_private.equipe_vinculos%rowtype; nome_enf text; c integer; novo uuid;
begin
 select categoria into cat from public.profissionais_autorizados where user_id=uid;
 if cat is null or cat not in ('tecnico','auxiliar') or p_confirmado is distinct from true then raise exception 'Acesso ou confirmação inválidos';end if;
 select * into s from public.solicitacoes_profissionais where user_id=uid and categoria=cat and estado='aprovado';
 if not found then raise exception 'Cadastro profissional não confirmado';end if;
 select ciclo_atendimento into c from public.pacientes where id=p_paciente and situacao_atendimento='em_atendimento' for share;
 if not found or c is distinct from p_ciclo then raise exception 'Ciclo encerrado ou desatualizado';end if;
 select * into v from hgv_private.equipe_vinculos where paciente_id=p_paciente and ciclo=c and colaborador_id=uid and ativo for share;
 if not found or not exists(select 1 from public.profissionais_autorizados where user_id=v.enfermeiro_id and categoria='enfermeiro') then raise exception 'Supervisão não autorizada';end if;
 select coalesce((select nome_completo from public.solicitacoes_profissionais where user_id=v.enfermeiro_id and estado='aprovado'),(select nome_completo from public.perfis_profissionais where id=v.enfermeiro_id)) into nome_enf;
 if nome_enf is null then raise exception 'Enfermeiro responsável precisa completar sua identificação';end if;
 if p_atendimento is null or p_atendimento>now()+interval '5 minutes' or p_atendimento<now()-interval '365 days' then raise exception 'Data ou horário inválido';end if;
 insert into hgv_private.equipe_anotacoes(paciente_id,ciclo,autor_id,autor_nome,autor_coren,categoria,enfermeiro_id,enfermeiro_nome,referencia_prescricao,atendimento_em,procedimentos,materiais,observacoes,intercorrencias)
 values(p_paciente,c,uid,s.nome_completo,s.coren,cat,v.enfermeiro_id,nome_enf,v.orientacao,p_atendimento,trim(p_procedimentos),trim(p_materiais),coalesce(trim(p_observacoes),''),coalesce(trim(p_intercorrencias),'')) returning id into novo;
 return novo;
end$$;
create function public.hgv_equipe_anotar(p_paciente uuid,p_ciclo integer,p_atendimento timestamptz,p_procedimentos text,p_materiais text,p_observacoes text,p_intercorrencias text,p_confirmado boolean) returns uuid
language sql security invoker set search_path=pg_catalog as $$select hgv_private.equipe_anotar(p_paciente,p_ciclo,p_atendimento,p_procedimentos,p_materiais,p_observacoes,p_intercorrencias,p_confirmado)$$;
-- Explicit API grants; private schema is not exposed via PostgREST.
do $$declare r record;begin
 for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='hgv_private' and p.proname in ('solicitar_categoria','decidir_categoria','equipe_vincular','equipe_contexto','equipe_anotar')) or (n.nspname='public' and p.proname in ('hgv_solicitar_categoria','hgv_decidir_categoria','hgv_equipe_vincular','hgv_equipe_contexto','hgv_equipe_anotar')) loop
 execute format('revoke all on function %s from public,anon',r.f);
 execute format('grant execute on function %s to authenticated',r.f);
 end loop;
end$$;
