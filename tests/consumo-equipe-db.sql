begin;
insert into auth.users(id,email,email_confirmed_at) values
('fc000000-0000-4000-8000-000000000001','consumo-enf-ficticio@example.invalid',now()),
('fc000000-0000-4000-8000-000000000002','consumo-tec-ficticio@example.invalid',now()),
('fc000000-0000-4000-8000-000000000003','consumo-aux-ficticio@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values
('fc000000-0000-4000-8000-000000000001','profissional','enfermeiro'),
('fc000000-0000-4000-8000-000000000002','profissional','tecnico'),
('fc000000-0000-4000-8000-000000000003','profissional','auxiliar');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values
('fc000000-0000-4000-8000-000000000001','ENF FICTÍCIO','consumo-enf-ficticio@example.invalid','COREN-PI 909101 ENF','TESTE','aprovado','enfermeiro'),
('fc000000-0000-4000-8000-000000000002','TEC FICTÍCIO','consumo-tec-ficticio@example.invalid','COREN-PI 909102 TE','TESTE','aprovado','tecnico'),
('fc000000-0000-4000-8000-000000000003','AUX FICTÍCIO','consumo-aux-ficticio@example.invalid','COREN-PI 909103 AE','TESTE','aprovado','auxiliar');
insert into public.pacientes(id,nome_completo,criado_por) values ('fc000000-0000-4000-8000-000000000010','PACIENTE FICTICIO MATERIAL','fc000000-0000-4000-8000-000000000001');
insert into public.fichas_curativo(paciente_id,profissional_id,data_atendimento,materiais_consumo,coberturas_utilizadas) values
('fc000000-0000-4000-8000-000000000010','fc000000-0000-4000-8000-000000000001','2099-01-01','{"gaze_esteril":"2 pacotes","outros_materiais":"texto fictício privado"}','{"hidrocoloide":"1 unidade"}');
set local role authenticated;
select set_config('request.jwt.claim.sub','fc000000-0000-4000-8000-000000000001',true);
select public.hgv_equipe_vincular('fc000000-0000-4000-8000-000000000010','fc000000-0000-4000-8000-000000000002','Teste fictício',true);
select set_config('request.jwt.claim.sub','fc000000-0000-4000-8000-000000000002',true);
do $$begin
 begin perform public.hgv_tecnico_cadastro('consumo','{"id":"fc000000-0000-4000-8000-000000000010","inicio":"2099-01-01","fim":"2099-01-01"}');raise exception 'FAIL acesso individual de técnico';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','fc000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.hgv_tecnico_cadastro('consumo','{"inicio":"2099-01-01","fim":"2099-01-01"}');raise exception 'FAIL acesso geral de auxiliar';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
select 'PASS migração 16: acesso anterior de técnicos e auxiliares bloqueado; dados fictícios revertidos' as resultado;
