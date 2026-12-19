begin;
insert into auth.users(id,email,email_confirmed_at) values
('fd000000-0000-4000-8000-000000000001','admin-planilha-teste@example.invalid',now()),
('fd000000-0000-4000-8000-000000000002','enf-planilha-teste@example.invalid',now()),
('fd000000-0000-4000-8000-000000000003','tec-planilha-teste@example.invalid',now()),
('fd000000-0000-4000-8000-000000000004','aux-planilha-teste@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values
('fd000000-0000-4000-8000-000000000001','administrador','enfermeiro'),
('fd000000-0000-4000-8000-000000000002','profissional','enfermeiro'),
('fd000000-0000-4000-8000-000000000003','profissional','tecnico'),
('fd000000-0000-4000-8000-000000000004','profissional','auxiliar');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values
('fd000000-0000-4000-8000-000000000002','ENF FICTÍCIO','enf-planilha-teste@example.invalid','COREN-PI 919102 ENF','TESTE','aprovado','enfermeiro'),
('fd000000-0000-4000-8000-000000000003','TEC FICTÍCIO','tec-planilha-teste@example.invalid','COREN-PI 919103 TE','TESTE','aprovado','tecnico'),
('fd000000-0000-4000-8000-000000000004','AUX FICTÍCIO','aux-planilha-teste@example.invalid','COREN-PI 919104 AE','TESTE','aprovado','auxiliar');
insert into public.pacientes(id,nome_completo,criado_por) values('fd000000-0000-4000-8000-000000000010','PACIENTE FICTICIO PLANILHA','fd000000-0000-4000-8000-000000000002');
insert into public.fichas_curativo(paciente_id,profissional_id,data_atendimento,materiais_consumo) values('fd000000-0000-4000-8000-000000000010','fd000000-0000-4000-8000-000000000002','2099-01-02','{"gaze_esteril":"3 pacotes","outros_materiais":"texto fictício privado"}');
set local role authenticated;
do $$declare uid text;r jsonb;begin
 foreach uid in array array['fd000000-0000-4000-8000-000000000002','fd000000-0000-4000-8000-000000000003','fd000000-0000-4000-8000-000000000004'] loop
  perform set_config('request.jwt.claim.sub',uid,true);
  begin perform public.hgv_admin_operacao('consumo','{"inicio":"2099-01-02","fim":"2099-01-02"}');raise exception 'FAIL relatório não admin';exception when insufficient_privilege then null;end;
  begin perform public.hgv_admin_operacao('papel_adm',jsonb_build_object('user_id',uid,'administrador',true));raise exception 'FAIL autopromocao';exception when insufficient_privilege then null;end;
 end loop;
 foreach uid in array array['fd000000-0000-4000-8000-000000000003','fd000000-0000-4000-8000-000000000004'] loop
  perform set_config('request.jwt.claim.sub',uid,true);
  begin perform public.hgv_tecnico_cadastro('consumo','{}');raise exception 'FAIL RPC antiga';exception when insufficient_privilege then null;end;
  r:=public.hgv_tecnico_cadastro('salvar',jsonb_build_object('campos',jsonb_build_object('nome_completo','CADASTRO FICTICIO EQUIPE')));
  if r->>'id' is null then raise exception 'FAIL cadastro';end if;
 end loop;
 perform set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000001',true);
 r:=public.hgv_admin_operacao('listar_pacientes','{"termo":"PACIENTE FICTICIO PLANILHA"}');
 if jsonb_array_length(r)<>1 or r->0 ? 'cartao_sus' then raise exception 'FAIL lista ou privacidade';end if;
 r:=public.hgv_admin_operacao('consumo','{"id":"fd000000-0000-4000-8000-000000000010","inicio":"2099-01-02","fim":"2099-01-02"}');
 if not exists(select 1 from jsonb_array_elements(r) j where j->>'chave'='gaze_esteril' and j->>'total'='3') or r::text like '%texto fictício privado%' then raise exception 'FAIL relatório individual';end if;
 begin perform public.hgv_admin_operacao('papel_adm','{"user_id":"fd000000-0000-4000-8000-000000000003","administrador":true}');raise exception 'FAIL promover técnico';exception when insufficient_privilege then null;end;
 perform public.hgv_admin_operacao('papel_adm','{"user_id":"fd000000-0000-4000-8000-000000000002","administrador":true}');
 perform set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000002',true);
 r:=public.hgv_admin_operacao('consumo','{"inicio":"2099-01-02","fim":"2099-01-02"}');
 if jsonb_array_length(r)=0 then raise exception 'FAIL enfermeira ADM';end if;
 if not exists(select 1 from public.pacientes where id='fd000000-0000-4000-8000-000000000010') then raise exception 'FAIL perdeu perfil enfermeiro';end if;
 perform set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000001',true);
 perform public.hgv_admin_operacao('papel_adm','{"user_id":"fd000000-0000-4000-8000-000000000002","administrador":false}');
 perform set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000002',true);
 begin perform public.hgv_admin_operacao('consumo','{"inicio":"2099-01-02","fim":"2099-01-02"}');raise exception 'FAIL revogação';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
select 'PASS — promoção, revogação, relatório administrativo, bloqueio técnico e cadastro da equipe; dados fictícios revertidos' as resultado;