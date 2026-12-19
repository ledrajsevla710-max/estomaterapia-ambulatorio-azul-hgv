-- Synthetic integration test; always rollback. Do not run against real patient IDs.
begin;
insert into auth.users(id,email,email_confirmed_at) values
('f8000000-0000-4000-8000-000000000001','equipe-teste-admin@example.invalid',now()),
('f8000000-0000-4000-8000-000000000002','equipe-teste-enf@example.invalid',now()),
('f8000000-0000-4000-8000-000000000003','equipe-teste-tec@example.invalid',now()),
('f8000000-0000-4000-8000-000000000004','equipe-teste-aux@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values
('f8000000-0000-4000-8000-000000000001','administrador','enfermeiro'),
('f8000000-0000-4000-8000-000000000002','profissional','enfermeiro');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values
('f8000000-0000-4000-8000-000000000002','ENFERMEIRO TESTE FICTÍCIO','equipe-teste-enf@example.invalid','COREN-PI 000000 ENF','TESTE','aprovado','enfermeiro');
insert into public.perfis_profissionais(id,nome_completo,coren) values ('f8000000-0000-4000-8000-000000000002','ENFERMEIRO TESTE FICTÍCIO','COREN-PI 000000 ENF');
insert into public.pacientes(id,nome_completo) values ('f8000000-0000-4000-8000-000000000011','PACIENTE TESTE FICTÍCIO'),('f8000000-0000-4000-8000-000000000012','PACIENTE NÃO ATRIBUÍDO FICTÍCIO');
set local role authenticated;
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000003',true);
select public.hgv_solicitar_categoria('TÉCNICO TESTE FICTÍCIO','COREN-PI 000000 TE','TESTE','tecnico');
do $$begin
 begin perform public.hgv_decidir_categoria('f8000000-0000-4000-8000-000000000003','aprovado','enfermeiro');raise exception 'FAIL: autopromoção';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
 if exists(select 1 from public.profissionais_autorizados where user_id=auth.uid()) then raise exception 'FAIL: acesso antes da aprovação';end if;
end$$;
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000004',true);
select public.hgv_solicitar_categoria('AUXILIAR TESTE FICTÍCIO','COREN-PI 000000 AE','TESTE','auxiliar');
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000001',true);
select public.hgv_decidir_categoria('f8000000-0000-4000-8000-000000000003','aprovado','tecnico');
select public.hgv_decidir_categoria('f8000000-0000-4000-8000-000000000004','aprovado','auxiliar');
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000002',true);
select public.hgv_equipe_vincular('f8000000-0000-4000-8000-000000000011','f8000000-0000-4000-8000-000000000003','PRESCRIÇÃO FICTÍCIA PARA TESTE',true);
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000003',true);
do $$declare j jsonb;begin
 if exists(select 1 from public.pacientes where id='f8000000-0000-4000-8000-000000000011') then raise exception 'FAIL: acesso direto paciente';end if;
 begin perform public.hgv_equipe_contexto('f8000000-0000-4000-8000-000000000012');raise exception 'FAIL: paciente sem vínculo';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
 begin insert into public.fichas_curativo(paciente_id,profissional_id) values('f8000000-0000-4000-8000-000000000011',auth.uid());raise exception 'FAIL: ficha privativa';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
 j:=public.hgv_equipe_contexto('f8000000-0000-4000-8000-000000000011');if j->>'categoria'<>'tecnico' or j->'paciente'->>'id'<>'f8000000-0000-4000-8000-000000000011' then raise exception 'FAIL: contexto atribuído';end if;
 perform public.hgv_equipe_anotar('f8000000-0000-4000-8000-000000000011',1,now(),'PROCEDIMENTO FICTÍCIO','MATERIAL FICTÍCIO','OBSERVAÇÃO FICTÍCIA','SEM INTERCORRÊNCIA FICTÍCIA',true);
end$$;
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000004',true);
do $$begin
 if jsonb_array_length(public.hgv_equipe_contexto(null)->'pacientes')<>0 then raise exception 'FAIL: auxiliar sem atribuição';end if;
 begin perform public.hgv_equipe_anotar('f8000000-0000-4000-8000-000000000011',1,now(),'TESTE','TESTE','','',true);raise exception 'FAIL: anotação não atribuída';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000002',true);
do $$begin
 if jsonb_array_length(public.hgv_equipe_contexto('f8000000-0000-4000-8000-000000000011')->'anotacoes')<>1 then raise exception 'FAIL: enfermeiro não consulta anotação';end if;
end$$;
select public.hgv_equipe_vincular('f8000000-0000-4000-8000-000000000011','f8000000-0000-4000-8000-000000000003',null,false);
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.hgv_equipe_contexto('f8000000-0000-4000-8000-000000000011');raise exception 'FAIL: vínculo encerrado';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
end$$;
reset role;
rollback;
select 'PASS: categoria, aprovação, proteção de fichas privativas, vínculo, anotações e revogação; teste revertido' as resultado;
