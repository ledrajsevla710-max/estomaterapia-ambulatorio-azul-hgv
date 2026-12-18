-- Acesso administrativo para técnicos aprovados: não altera as políticas de prontuário.
create table hgv_private.cadastro_tecnico_auditoria (
 id bigint generated always as identity primary key,
 paciente_id uuid not null references public.pacientes(id),
 tecnico_id uuid not null references auth.users(id),
 acao text not null check(acao in ('cadastro','edicao','consulta','preparo_declaracao')),
 enfermeiro_id uuid references auth.users(id),
 ocorrido_em timestamptz not null default now()
);
alter table hgv_private.cadastro_tecnico_auditoria enable row level security;
revoke all on hgv_private.cadastro_tecnico_auditoria from public,anon,authenticated;
create function hgv_private.tecnico_cadastro(p_acao text,p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid:=auth.uid(); pid uuid; assinatura uuid; paciente public.pacientes%rowtype; q text; numeros text; pg integer; cns text; nasc date; campos text[]:=array['nome_completo','nome_mae','cartao_sus','data_nascimento','sexo','raca','escolaridade','ocupacao_atual','telefone','endereco','cidade','estado','renda_familiar','procedencia','situacao_conjugal']; dados jsonb; res jsonb; novo boolean; atual timestamptz;
begin
 if uid is null or not exists(select 1 from public.profissionais_autorizados a join public.solicitacoes_profissionais s on s.user_id=a.user_id join auth.users u on u.id=a.user_id where a.user_id=uid and a.categoria='tecnico' and s.categoria='tecnico' and s.estado='aprovado' and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'Somente técnico autorizado';end if;
 if p_acao='listar' then
   q:=left(trim(coalesce(p_dados->>'termo','')),100);
   numeros:=regexp_replace(q,'[^0-9]','','g');
   pg:=greatest(0,least(5000,coalesce((p_dados->>'pagina')::int,0)));
   select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into res from (
    select id,nome_completo,data_nascimento,case when cartao_sus is not null then '•••• '||right(cartao_sus,4) end as sus_parcial,situacao_atendimento
    from public.pacientes where q='' or (q ~ '^[0-9 .-]+$' and length(numeros)>=4 and position(numeros in coalesce(cartao_sus,''))>0) or (q !~ '^[0-9 .-]+$' and position(lower(q) in lower(nome_completo))>0)
    order by nome_completo,id offset pg*20 limit 21
   )x;
   return res;
 end if;
 pid:=nullif(p_dados->>'id','')::uuid;
 if p_acao in ('obter','declaracao','preparar_declaracao') then
   select * into paciente from public.pacientes where id=pid;
   if not found then raise exception 'Paciente indisponível';end if;
   if p_acao='obter' then
    insert into hgv_private.cadastro_tecnico_auditoria(paciente_id,tecnico_id,acao) values(pid,uid,'consulta');
    select jsonb_object_agg(k,to_jsonb(paciente)->k) into res from unnest(campos||array['id','updated_at','situacao_atendimento']) k;
    return res;
   end if;
   -- Dados estritamente administrativos e datas, sem acesso a avaliações ou prescrições.
   res:=jsonb_build_object('paciente',jsonb_build_object('id',pid,'nome_completo',paciente.nome_completo,'cartao_sus',paciente.cartao_sus,'ciclo_atendimento',paciente.ciclo_atendimento),
     'historico',coalesce((select jsonb_agg(to_jsonb(x)) from (select distinct data_admissao,ciclo_atendimento from public.historico_feridas where paciente_id=pid and data_admissao is not null order by data_admissao desc limit 5000)x),'[]'::jsonb),
     'curativos',coalesce((select jsonb_agg(to_jsonb(x)) from (select distinct data_atendimento,ciclo_atendimento from public.fichas_curativo where paciente_id=pid and data_atendimento is not null order by data_atendimento desc limit 5000)x),'[]'::jsonb),
     'enfermeiros',coalesce((select jsonb_agg(to_jsonb(x) order by x.nome_completo) from (
      select a.user_id as id,coalesce(nullif(trim(s.nome_completo),''),nullif(trim(f.nome_completo),'')) as nome_completo,
       coalesce(nullif(trim(s.coren),''),nullif(trim(f.coren),'')) as coren,
       'Enfermeiro(a)'::text as cargo
      from public.profissionais_autorizados a join auth.users u on u.id=a.user_id
      left join public.solicitacoes_profissionais s on s.user_id=a.user_id and s.estado='aprovado' and s.categoria='enfermeiro'
      left join public.perfis_profissionais f on f.id=a.user_id
      where a.categoria='enfermeiro' and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
      and coalesce(nullif(trim(s.nome_completo),''),nullif(trim(f.nome_completo),'')) is not null
      and coalesce(nullif(trim(s.coren),''),nullif(trim(f.coren),'')) is not null
     )x),'[]'::jsonb));
   if p_acao='preparar_declaracao' then
      assinatura:=nullif(p_dados->>'enfermeiro_id','')::uuid;
      if assinatura is null or not exists(select 1 from jsonb_array_elements(res->'enfermeiros') e where (e->>'id')::uuid=assinatura) then raise exception 'Enfermeiro responsável não autorizado';end if;
      if jsonb_array_length(res->'historico')+jsonb_array_length(res->'curativos')=0 then raise exception 'Sem atendimento registrado';end if;
      insert into hgv_private.cadastro_tecnico_auditoria(paciente_id,tecnico_id,acao,enfermeiro_id) values(pid,uid,'preparo_declaracao',assinatura);
   end if;
   return res;
 end if;
 if p_acao<>'salvar' then raise exception 'Ação inválida';end if;
 dados:=p_dados->'campos';
 if jsonb_typeof(dados) is distinct from 'object' or exists(select 1 from jsonb_object_keys(dados) k where not(k=any(campos))) then raise exception 'Campos inválidos';end if;
 if exists(select 1 from jsonb_each_text(dados) k where length(k.value)>300) then raise exception 'Campo muito longo';end if;
 if length(trim(coalesce(dados->>'nome_completo',''))) not between 3 and 150 then raise exception 'Nome obrigatório';end if;
 novo:=pid is null;
 if not novo then
   select * into paciente from public.pacientes where id=pid for update;
   if not found then raise exception 'Paciente indisponível';end if;
   atual:=nullif(p_dados->>'updated_at','')::timestamptz;
   if atual is distinct from paciente.updated_at then raise exception 'Cadastro desatualizado';end if;
 end if;
 cns:=nullif(regexp_replace(coalesce(dados->>'cartao_sus',''),'[^0-9]','','g'),'');
 if cns is not null and length(cns)<>15 and (novo or cns is distinct from paciente.cartao_sus) then raise exception 'CNS deve ter 15 dígitos';end if;
 nasc:=nullif(dados->>'data_nascimento','')::date;
 if nasc>current_date then raise exception 'Data de nascimento inválida';end if;
 if novo then
  insert into public.pacientes(nome_completo,nome_mae,cartao_sus,data_nascimento,sexo,raca,escolaridade,ocupacao_atual,telefone,endereco,cidade,estado,renda_familiar,procedencia,situacao_conjugal,criado_por)
  values(trim(dados->>'nome_completo'),nullif(trim(dados->>'nome_mae'),''),cns,nasc,nullif(trim(dados->>'sexo'),''),nullif(trim(dados->>'raca'),''),nullif(trim(dados->>'escolaridade'),''),nullif(trim(dados->>'ocupacao_atual'),''),nullif(trim(dados->>'telefone'),''),nullif(trim(dados->>'endereco'),''),coalesce(nullif(trim(dados->>'cidade'),''),'Teresina'),coalesce(nullif(upper(trim(dados->>'estado')),''),'PI'),nullif(trim(dados->>'renda_familiar'),''),nullif(trim(dados->>'procedencia'),''),nullif(trim(dados->>'situacao_conjugal'),''),uid)
  returning * into paciente;
 else
  update public.pacientes set nome_completo=trim(dados->>'nome_completo'),nome_mae=nullif(trim(dados->>'nome_mae'),''),cartao_sus=cns,data_nascimento=nasc,sexo=nullif(trim(dados->>'sexo'),''),raca=nullif(trim(dados->>'raca'),''),escolaridade=nullif(trim(dados->>'escolaridade'),''),ocupacao_atual=nullif(trim(dados->>'ocupacao_atual'),''),telefone=nullif(trim(dados->>'telefone'),''),endereco=nullif(trim(dados->>'endereco'),''),cidade=coalesce(nullif(trim(dados->>'cidade'),''),'Teresina'),estado=coalesce(nullif(upper(trim(dados->>'estado')),''),'PI'),renda_familiar=nullif(trim(dados->>'renda_familiar'),''),procedencia=nullif(trim(dados->>'procedencia'),''),situacao_conjugal=nullif(trim(dados->>'situacao_conjugal'),'') where id=pid returning * into paciente;
 end if;
 insert into hgv_private.cadastro_tecnico_auditoria(paciente_id,tecnico_id,acao) values(paciente.id,uid,case when novo then 'cadastro' else 'edicao' end);
 select jsonb_object_agg(k,to_jsonb(paciente)->k) into res from unnest(campos||array['id','updated_at','situacao_atendimento']) k;
 return res;
end$$;
create function public.hgv_tecnico_cadastro(p_acao text,p_dados jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog as $$select hgv_private.tecnico_cadastro(p_acao,p_dados)$$;
revoke all on function hgv_private.tecnico_cadastro(text,jsonb),public.hgv_tecnico_cadastro(text,jsonb) from public,anon,authenticated;
grant execute on function hgv_private.tecnico_cadastro(text,jsonb),public.hgv_tecnico_cadastro(text,jsonb) to authenticated;
