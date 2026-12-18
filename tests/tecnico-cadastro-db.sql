begin;
insert into auth.users(id,email,email_confirmed_at) values
('fa000000-0000-4000-8000-000000000001','tec-cadastro-teste@example.invalid',now()),
('fa000000-0000-4000-8000-000000000002','enf-cadastro-teste@example.invalid',now()),
('fa000000-0000-4000-8000-000000000003','pendente-cadastro-teste@example.invalid',now());
insert into public.profissionais_autorizados(user_id,papel,categoria) values
('fa000000-0000-4000-8000-000000000001','profissional','tecnico'),
('fa000000-0000-4000-8000-000000000002','profissional','enfermeiro');
insert into public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade,estado,categoria) values
('fa000000-0000-4000-8000-000000000001','TÉCNICO FICTÍCIO','tec-cadastro-teste@example.invalid','COREN-PI 000001 TE','TESTE','aprovado','tecnico'),
('fa000000-0000-4000-8000-000000000002','ENFERMEIRA FICTÍCIA','enf-cadastro-teste@example.invalid','COREN-PI 000002 ENF','TESTE','aprovado','enfermeiro');
insert into public.pacientes(id,nome_completo,observacoes_gerais,criado_por) values ('fa000000-0000-4000-8000-000000000010','PACIENTE FICTICIO ADMIN','DADO CLINICO FICTICIO','fa000000-0000-4000-8000-000000000002');
insert into public.fichas_curativo(paciente_id,profissional_id,data_atendimento) values('fa000000-0000-4000-8000-000000000010','fa000000-0000-4000-8000-000000000002',current_date);
set local role authenticated;
select set_config('request.jwt.claim.sub','fa000000-0000-4000-8000-000000000001',true);
do $$declare j jsonb; novo jsonb; pid uuid;begin
 j:=public.hgv_tecnico_cadastro('listar',jsonb_build_object('termo','PACIENTE FICTICIO ADMIN'));
 if jsonb_array_length(j)<>1 or (j->0 ? 'observacoes_gerais') then raise exception 'FAIL: catalogo';end if;
 j:=public.hgv_tecnico_cadastro('obter',jsonb_build_object('id','fa000000-0000-4000-8000-000000000010'));
 if j->>'nome_completo'<>'PACIENTE FICTICIO ADMIN' or j ? 'observacoes_gerais' then raise exception 'FAIL: dados administrativos';end if;
 novo:=public.hgv_tecnico_cadastro('salvar',jsonb_build_object('campos',jsonb_build_object('nome_completo','NOVO PACIENTE FICTICIO')));
 pid:=(novo->>'id')::uuid;
 if pid is null then raise exception 'FAIL: novo';end if;
 j:=public.hgv_tecnico_cadastro('salvar',jsonb_build_object('id',pid,'updated_at',novo->>'updated_at','campos',jsonb_build_object('nome_completo','NOVO PACIENTE FICTICIO EDITADO')));
 if j->>'nome_completo'<>'NOVO PACIENTE FICTICIO EDITADO' then raise exception 'FAIL: cadastro editado';end if;
 if exists(select 1 from public.pacientes where id=pid) then raise exception 'FAIL: leitura direta';end if;
 if exists(select 1 from public.fichas_curativo where paciente_id='fa000000-0000-4000-8000-000000000010') then raise exception 'FAIL: ficha direta';end if;
 j:=public.hgv_tecnico_cadastro('declaracao',jsonb_build_object('id','fa000000-0000-4000-8000-000000000010'));
 if jsonb_array_length(j->'curativos')<>1 or not exists(select 1 from jsonb_array_elements(j->'enfermeiros') e where e->>'id'='fa000000-0000-4000-8000-000000000002') then raise exception 'FAIL: declaracao';end if;
 perform public.hgv_tecnico_cadastro('preparar_declaracao',jsonb_build_object('id','fa000000-0000-4000-8000-000000000010','enfermeiro_id','fa000000-0000-4000-8000-000000000002'));
 begin perform public.hgv_tecnico_cadastro('preparar_declaracao',jsonb_build_object('id','fa000000-0000-4000-8000-000000000010','enfermeiro_id','fa000000-0000-4000-8000-000000000001'));raise exception 'FAIL: tecnico como assinante';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
 begin perform public.hgv_tecnico_cadastro('salvar',jsonb_build_object('campos',jsonb_build_object('nome_completo','TESTE','observacoes_gerais','TESTE')));raise exception 'FAIL: campo clinico';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','fa000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.hgv_tecnico_cadastro('listar','{}');raise exception 'FAIL: conta pendente';exception when others then if sqlerrm like 'FAIL:%' then raise;end if;end;
end$$;
reset role;
rollback;
select 'PASS cadastro, consulta, edicao, declaracao, assinante autorizado e bloqueio de dados clinicos; revertido' as resultado;