begin;
insert into auth.users(id,email,email_confirmed_at) values
('fc000000-0000-4000-8000-000000000001','admin-seguimento-teste@example.invalid',now()),
('fc000000-0000-4000-8000-000000000002','enf-seguimento-teste@example.invalid',now()),
('fc000000-0000-4000-8000-000000000003','tec-seguimento-teste@example.invalid',now()),
('fc000000-0000-4000-8000-000000000004','aux-seguimento-teste@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values
('fc000000-0000-4000-8000-000000000001','administrador','enfermeiro'),
('fc000000-0000-4000-8000-000000000002','profissional','enfermeiro'),
('fc000000-0000-4000-8000-000000000003','profissional','tecnico'),
('fc000000-0000-4000-8000-000000000004','profissional','auxiliar');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values
('fc000000-0000-4000-8000-000000000002','ENF FICTÍCIO','enf-seguimento-teste@example.invalid','COREN-PI 929102 ENF','TESTE','aprovado','enfermeiro'),
('fc000000-0000-4000-8000-000000000003','TEC FICTÍCIO','tec-seguimento-teste@example.invalid','COREN-PI 929103 TE','TESTE','aprovado','tecnico'),
('fc000000-0000-4000-8000-000000000004','AUX FICTÍCIO','aux-seguimento-teste@example.invalid','COREN-PI 929104 AE','TESTE','aprovado','auxiliar');
insert into public.pacientes(id,nome_completo,criado_por) values('fc000000-0000-4000-8000-000000000010','PACIENTE FICTICIO PLANILHA','fc000000-0000-4000-8000-000000000002');
insert into public.fichas_curativo(paciente_id,profissional_id,data_atendimento,materiais_consumo) values('fc000000-0000-4000-8000-000000000010','fc000000-0000-4000-8000-000000000002','2099-01-02','{"gaze_esteril":"3 pacotes","outros_materiais":"texto fictício privado"}');
update public.profissionais_autorizados set papel='administrador'
 where user_id='fc000000-0000-4000-8000-000000000002';
insert into public.fichas_curativo(paciente_id,profissional_id,data_atendimento,retorno_em,cicatrizacao_completa)
 values ('fc000000-0000-4000-8000-000000000010','fc000000-0000-4000-8000-000000000002','2099-01-05','2099-01-08',true);
set local role authenticated;
do $$
declare r jsonb;
begin
 perform set_config('request.jwt.claim.sub','fc000000-0000-4000-8000-000000000003',true);
 begin
   perform public.hgv_indicadores('2099-01-01');
   raise exception 'Perfil sem autorização consultou indicadores';
 exception when insufficient_privilege then null;
 end;
 if public.hgv_agenda()<>'[]'::jsonb then raise exception 'Acesso à agenda'; end if;
 perform set_config('request.jwt.claim.sub','fc000000-0000-4000-8000-000000000002',true);
 if not (public.hgv_agenda() @> '[{"id":"fc000000-0000-4000-8000-000000000010","dia":"2099-01-08"}]'::jsonb)
 then raise exception 'Retorno ausente'; end if;
 r:=public.hgv_indicadores('2099-01-01');
 if not (r @> '{"pacientes":1,"fichas":2,"ciclos":1,"dias":3}'::jsonb)
 then raise exception 'Contagem ou intervalo divergente'; end if;
 if r::text like '%PACIENTE FICTICIO%' then raise exception 'Identificação no resumo'; end if;
end $$;
rollback;
