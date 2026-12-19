begin;
insert into auth.users(id,email,email_confirmed_at) values
('fb000000-0000-4000-8000-000000000001','tech-role-ficticio@example.invalid',now()),
('fb000000-0000-4000-8000-000000000002','aux-role-ficticio@example.invalid',now()),
('fb000000-0000-4000-8000-000000000003','nurse-role-ficticio@example.invalid',now()),
('fb000000-0000-4000-8000-000000000004','admin-role-ficticio@example.invalid',now()),
('fb000000-0000-4000-8000-000000000005','pend-role-ficticio@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values
('fb000000-0000-4000-8000-000000000001','profissional','tecnico'),
('fb000000-0000-4000-8000-000000000002','profissional','auxiliar'),
('fb000000-0000-4000-8000-000000000003','profissional','enfermeiro'),
('fb000000-0000-4000-8000-000000000004','administrador','enfermeiro');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values
('fb000000-0000-4000-8000-000000000001','TÉCNICO FICTÍCIO','tech-role-ficticio@example.invalid','COREN-PI 909001 TE','TESTE','aprovado','tecnico'),
('fb000000-0000-4000-8000-000000000002','AUXILIAR FICTÍCIO','aux-role-ficticio@example.invalid','COREN-PI 909002 AE','TESTE','aprovado','auxiliar'),
('fb000000-0000-4000-8000-000000000003','ENFERMEIRA FICTÍCIA','nurse-role-ficticio@example.invalid','COREN-PI 909003 ENF','TESTE','aprovado','enfermeiro');
insert into public.pacientes(id,nome_completo,observacoes_gerais,criado_por) values ('fb000000-0000-4000-8000-000000000010','PACIENTE FICTICIO TESTE DE PERFIS','DADO CLINICO FICTICIO','fb000000-0000-4000-8000-000000000003');
set local role authenticated;
do $test$
declare uid text; j jsonb; novo jsonb; pid uuid; action text;
begin
 foreach uid in array array['fb000000-0000-4000-8000-000000000001','fb000000-0000-4000-8000-000000000002'] loop
  perform set_config('request.jwt.claim.sub',uid,true);
  j:=public.hgv_tecnico_cadastro('listar',jsonb_build_object('termo','PACIENTE FICTICIO TESTE DE PERFIS'));
  if jsonb_array_length(j)<>1 or j->0 ? 'observacoes_gerais' then raise exception 'FAIL catálogo';end if;
  j:=public.hgv_tecnico_cadastro('obter',jsonb_build_object('id','fb000000-0000-4000-8000-000000000010'));
  if j->>'nome_completo'<>'PACIENTE FICTICIO TESTE DE PERFIS' or j ? 'observacoes_gerais' then raise exception 'FAIL dados cadastrais';end if;
  novo:=public.hgv_tecnico_cadastro('salvar',jsonb_build_object('campos',jsonb_build_object('nome_completo','NOVO FICTICIO PERFIS')));
  pid:=(novo->>'id')::uuid;
  j:=public.hgv_tecnico_cadastro('salvar',jsonb_build_object('id',pid,'updated_at',novo->>'updated_at','campos',jsonb_build_object('nome_completo','NOVO FICTICIO EDITADO')));
  if j->>'nome_completo'<>'NOVO FICTICIO EDITADO' then raise exception 'FAIL edicao';end if;
  foreach action in array array['declaracao','preparar_declaracao'] loop
   begin perform public.hgv_tecnico_cadastro(action,jsonb_build_object('id','fb000000-0000-4000-8000-000000000010'));raise exception 'FAIL declaração permitida';exception when insufficient_privilege then null;end;
  end loop;
  begin perform public.hgv_registrar_transicao('fb000000-0000-4000-8000-000000000010',0,'alta',null,null);raise exception 'FAIL alta permitida';exception when insufficient_privilege then null;end;
  if exists(select 1 from public.pacientes where id='fb000000-0000-4000-8000-000000000010') then raise exception 'FAIL leitura clínica direta';end if;
 end loop;
 perform set_config('request.jwt.claim.sub','fb000000-0000-4000-8000-000000000004',true);
 if exists(select 1 from public.pacientes where id='fb000000-0000-4000-8000-000000000010') then raise exception 'FAIL administrador lê paciente';end if;
 begin perform public.hgv_registrar_transicao('fb000000-0000-4000-8000-000000000010',0,'alta',null,null);raise exception 'FAIL admin registra alta';exception when insufficient_privilege then null;end;
 begin perform public.hgv_equipe_contexto(null);raise exception 'FAIL admin acessa equipe';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
 perform set_config('request.jwt.claim.sub','fb000000-0000-4000-8000-000000000003',true);
 if not exists(select 1 from public.pacientes where id='fb000000-0000-4000-8000-000000000010') then raise exception 'FAIL enfermeira sem acesso';end if;
 perform public.hgv_registrar_transicao('fb000000-0000-4000-8000-000000000010',0,'alta',null,'Teste fictício');
 if not exists(select 1 from public.pacientes where id='fb000000-0000-4000-8000-000000000010' and situacao_atendimento='alta') then raise exception 'FAIL alta';end if;
 perform public.hgv_registrar_transicao('fb000000-0000-4000-8000-000000000010',1,'readmissao',true,'Teste fictício');
 if not exists(select 1 from public.pacientes where id='fb000000-0000-4000-8000-000000000010' and situacao_atendimento='em_atendimento' and ciclo_atendimento=2 and reincidencias=1) then raise exception 'FAIL readmissão';end if;
 perform set_config('request.jwt.claim.sub','fb000000-0000-4000-8000-000000000005',true);
 begin perform public.hgv_tecnico_cadastro('listar','{}');raise exception 'FAIL pendente';exception when others then if sqlerrm like 'FAIL%' then raise;end if;end;
end
$test$;
reset role;
rollback;
select 'PASS: técnico e auxiliar cadastro, declaração e alta negadas; ADM sem prontuário; enfermeira alta/readmissão; pendente bloqueado. Dados fictícios revertidos.' as resultado;
