begin;
insert into auth.users(id,email,email_confirmed_at) values('ee000000-0000-4000-8000-000000000001','exclusao-curativo-teste@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values('ee000000-0000-4000-8000-000000000001','profissional','enfermeiro');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values('ee000000-0000-4000-8000-000000000001','PROFISSIONAL FICTÍCIO','exclusao-curativo-teste@example.invalid','COREN-PI 990851 ENF','TESTE','aprovado','enfermeiro');
insert into public.pacientes(id,nome_completo,criado_por) values('ee000000-0000-4000-8000-000000000002','PACIENTE FICTÍCIO','ee000000-0000-4000-8000-000000000001');
insert into public.fichas_curativo(paciente_id,profissional_id,data_atendimento) values('ee000000-0000-4000-8000-000000000002','ee000000-0000-4000-8000-000000000001','2099-01-01');
set local role authenticated;
select set_config('request.jwt.claim.sub','ee000000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.hgv_solicitar_exclusao_conta(auth.uid());raise exception 'FAIL função reservada ao servidor';exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role service_role;
select public.hgv_solicitar_exclusao_conta('ee000000-0000-4000-8000-000000000001');
reset role;
do $$begin
 if not exists(select 1 from public.fichas_curativo where paciente_id='ee000000-0000-4000-8000-000000000002') then raise exception 'FAIL prontuário';end if;
 if exists(select 1 from public.profissionais_autorizados where user_id='ee000000-0000-4000-8000-000000000001') then raise exception 'FAIL autorização';end if;
end$$;
set local role authenticated;
do $$begin
 begin perform public.hgv_verificar_conta();raise exception 'FAIL acesso API';exception when insufficient_privilege then null;end;
 if exists(select 1 from public.pacientes where id='ee000000-0000-4000-8000-000000000002') then raise exception 'FAIL RLS';end if;
 begin perform public.hgv_listar_exclusoes_conta();raise exception 'FAIL lista privada';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
select 'PASS: acesso bloqueado, históricos preservados e solicitação privada; dados fictícios revertidos' as resultado;