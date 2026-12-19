-- Exclusão de conta: preserva referências clínicas e bloqueia acesso imediatamente.
-- Nenhum usuário real é alterado pela instalação desta migração.
create table if not exists hgv_private.exclusoes_conta(
 usuario_id uuid primary key,
 email text not null,
 solicitado_em timestamptz not null default now(),
 estado text not null default 'solicitada' check(estado in ('solicitada','auth_excluida','auth_bloqueada','bloqueio_api')),
 atualizado_em timestamptz not null default now()
);
alter table hgv_private.exclusoes_conta enable row level security;
revoke all on hgv_private.exclusoes_conta from public,anon,authenticated;
grant usage on schema hgv_private to authenticated,service_role;
create or replace function hgv_private.conta_ativa()
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is null or not exists(select 1 from hgv_private.exclusoes_conta where usuario_id=auth.uid());
$$;
revoke all on function hgv_private.conta_ativa() from public;
grant execute on function hgv_private.conta_ativa() to authenticated,service_role;
-- A política restritiva cobre Realtime, Storage e acesso direto de tabela.
drop policy if exists conta_encerrada_bloqueio on public.auditoria_autorizacoes;
create policy conta_encerrada_bloqueio on public.auditoria_autorizacoes as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.fichas_curativo;
create policy conta_encerrada_bloqueio on public.fichas_curativo as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.historico_feridas;
create policy conta_encerrada_bloqueio on public.historico_feridas as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.paciente_transicoes;
create policy conta_encerrada_bloqueio on public.paciente_transicoes as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.pacientes;
create policy conta_encerrada_bloqueio on public.pacientes as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.perfis_profissionais;
create policy conta_encerrada_bloqueio on public.perfis_profissionais as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.profissionais_autorizados;
create policy conta_encerrada_bloqueio on public.profissionais_autorizados as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
drop policy if exists conta_encerrada_bloqueio on public.solicitacoes_profissionais;
create policy conta_encerrada_bloqueio on public.solicitacoes_profissionais as restrictive for all to authenticated using ((select hgv_private.conta_ativa())) with check ((select hgv_private.conta_ativa()));
-- O hook cobre todas as RPCs da Data API, inclusive as que usam SECURITY DEFINER.
create or replace function public.hgv_verificar_conta()
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is not null then
  if not hgv_private.conta_ativa() then raise insufficient_privilege using message='Conta encerrada. Acesso indisponível.'; end if;
 end if;
end $$;
revoke all on function public.hgv_verificar_conta() from public;
grant execute on function public.hgv_verificar_conta() to anon,authenticated,service_role;

create or replace function hgv_private.solicitar_exclusao_conta(p_usuario uuid)
returns text language plpgsql security definer set search_path='' as $$
declare v_email text; v_estado text;
begin
 if p_usuario is null then raise insufficient_privilege; end if;
 -- Serializa encerramentos para preservar pelo menos uma administração ativa.
 lock table public.profissionais_autorizados in share row exclusive mode;
 select estado into v_estado from hgv_private.exclusoes_conta where usuario_id=p_usuario;
 if found then return v_estado; end if;
 select email into v_email from auth.users where id=p_usuario and deleted_at is null and email_confirmed_at is not null and (banned_until is null or banned_until<now());
 if v_email is null then raise insufficient_privilege using message='Conta não disponível.'; end if;
 if exists(select 1 from public.profissionais_autorizados a where a.user_id=p_usuario and a.papel='administrador') and not exists(
    select 1 from public.profissionais_autorizados a join auth.users u on u.id=a.user_id where a.user_id<>p_usuario and a.papel='administrador' and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now()) and not exists(select 1 from hgv_private.exclusoes_conta e where e.usuario_id=a.user_id)
 ) then raise exception using errcode='P0001',message='ULTIMO_ADMIN'; end if;
 insert into hgv_private.exclusoes_conta(usuario_id,email) values(p_usuario,v_email);
 
 update public.solicitacoes_profissionais set estado='suspenso',decidido_em=now() where user_id=p_usuario and estado<>'suspenso';
 update hgv_private.equipe_vinculos set ativo=false,atualizado_em=now() where ativo and (colaborador_id=p_usuario or enfermeiro_id=p_usuario);
 delete from hgv_private.push_dispositivos where usuario=p_usuario;
 delete from public.profissionais_autorizados where user_id=p_usuario;
 return 'solicitada';
end $$;
revoke all on function hgv_private.solicitar_exclusao_conta(uuid) from public,anon,authenticated;
grant execute on function hgv_private.solicitar_exclusao_conta(uuid) to service_role;
create or replace function public.hgv_solicitar_exclusao_conta(p_usuario uuid)
returns text language sql security invoker set search_path='' as $$
 select hgv_private.solicitar_exclusao_conta(p_usuario);
$$;
revoke all on function public.hgv_solicitar_exclusao_conta(uuid) from public,anon,authenticated;
grant execute on function public.hgv_solicitar_exclusao_conta(uuid) to service_role;
create or replace function hgv_private.atualizar_exclusao_conta(p_usuario uuid,p_estado text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_estado not in ('auth_excluida','auth_bloqueada','bloqueio_api') then raise exception 'Estado inválido'; end if;
 update hgv_private.exclusoes_conta set estado=p_estado,atualizado_em=now() where usuario_id=p_usuario and estado<>'auth_excluida';
end $$;
revoke all on function hgv_private.atualizar_exclusao_conta(uuid,text) from public,anon,authenticated;
grant execute on function hgv_private.atualizar_exclusao_conta(uuid,text) to service_role;
create or replace function public.hgv_atualizar_exclusao_conta(p_usuario uuid,p_estado text)
returns void language sql security invoker set search_path='' as $$
 select hgv_private.atualizar_exclusao_conta(p_usuario,p_estado);
$$;
revoke all on function public.hgv_atualizar_exclusao_conta(uuid,text) from public,anon,authenticated;
grant execute on function public.hgv_atualizar_exclusao_conta(uuid,text) to service_role;
create or replace function hgv_private.listar_exclusoes_conta()
returns table(usuario_id uuid,email text,solicitado_em timestamptz,estado text)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not hgv_private.conta_ativa() or not exists(select 1 from public.profissionais_autorizados a where a.user_id=auth.uid() and a.papel='administrador') then raise insufficient_privilege; end if;
 return query select e.usuario_id,e.email,e.solicitado_em,e.estado from hgv_private.exclusoes_conta e order by e.solicitado_em desc limit 100;
end $$;
revoke all on function hgv_private.listar_exclusoes_conta() from public,anon;
grant execute on function hgv_private.listar_exclusoes_conta() to authenticated;
create or replace function public.hgv_listar_exclusoes_conta()
returns table(usuario_id uuid,email text,solicitado_em timestamptz,estado text)
language sql security invoker set search_path='' as $$
 select * from hgv_private.listar_exclusoes_conta();
$$;
revoke all on function public.hgv_listar_exclusoes_conta() from public,anon;
grant execute on function public.hgv_listar_exclusoes_conta() to authenticated;
-- Não há hook anterior nos projetos no momento da instalação.
alter role authenticator set pgrst.db_pre_request = 'public.hgv_verificar_conta';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';

create or replace function hgv_private.bloquear_reativacao_conta()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from hgv_private.exclusoes_conta where usuario_id=new.user_id) and (tg_table_name='profissionais_autorizados' or (to_jsonb(new)->>'estado')='aprovado') then raise exception 'Conta encerrada'; end if;
 return new;
end $$;
revoke all on function hgv_private.bloquear_reativacao_conta() from public,anon,authenticated;
drop trigger if exists bloquear_reativacao_conta on public.profissionais_autorizados;
create trigger bloquear_reativacao_conta before insert or update on public.profissionais_autorizados for each row execute function hgv_private.bloquear_reativacao_conta();
drop trigger if exists bloquear_reativacao_conta on public.solicitacoes_profissionais;
create trigger bloquear_reativacao_conta before insert or update on public.solicitacoes_profissionais for each row execute function hgv_private.bloquear_reativacao_conta();
