-- Aplicar após a migração 16. Sem alteração das políticas de prontuário.
begin;
alter table public.fichas_curativo
  add column retorno_em date,
  add column cicatrizacao_completa boolean,
  add constraint retorno_posterior check (retorno_em is null or retorno_em > data_atendimento);
create index hgv_curativo_recente on public.fichas_curativo
  (paciente_id,ciclo_atendimento,data_atendimento desc,created_at desc,id desc);

-- As duas consultas usam os privilégios e as políticas RLS do chamador.
create function public.hgv_agenda() returns jsonb
language sql stable security invoker set search_path=pg_catalog as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome_completo,
    'nascimento',p.data_nascimento,'dia',f.retorno_em)
    order by f.retorno_em,p.nome_completo,p.id),'[]'::jsonb)
  from public.pacientes p
  cross join lateral (
    select c.retorno_em from public.fichas_curativo c
    where c.paciente_id=p.id and c.ciclo_atendimento=p.ciclo_atendimento
    order by c.data_atendimento desc,c.created_at desc,c.id desc limit 1
  ) f
  where p.situacao_atendimento='em_atendimento' and f.retorno_em is not null
    and exists (select 1 from public.profissionais_autorizados a
      where a.user_id=auth.uid() and a.categoria='enfermeiro')
$$;

create function public.hgv_indicadores(p_mes date) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare
  inicio date := date_trunc('month',p_mes::timestamp)::date;
  fim date := (inicio + interval '1 month')::date;
  resumo jsonb;
begin
  if inicio is null then raise exception 'Mês obrigatório'; end if;
  if not exists (
    select 1 from public.profissionais_autorizados a
    join public.solicitacoes_profissionais s on s.user_id=a.user_id
    where a.user_id=auth.uid() and a.papel='administrador'
      and a.categoria='enfermeiro' and s.categoria='enfermeiro' and s.estado='aprovado'
  ) then raise insufficient_privilege; end if;

  with transicoes as (
    select tipo,reincidencia from public.paciente_transicoes
    where registrado_em >= (inicio::timestamp at time zone 'America/Fortaleza')
      and registrado_em < (fim::timestamp at time zone 'America/Fortaleza')
  ), fichas as (
    select paciente_id,profissional_id,profissional_nome,data_atendimento as dia,created_at
      from public.fichas_curativo
      where data_atendimento>=inicio and data_atendimento<fim
    union all
    select paciente_id,profissional_id,profissional_nome,data_admissao,created_at
      from public.historico_feridas
      where data_admissao>=inicio and data_admissao<fim
  ), ciclos as (
    select paciente_id,ciclo_atendimento,min(data_atendimento) as primeira,
      min(data_atendimento) filter(where cicatrizacao_completa is true) as completa
    from public.fichas_curativo where data_atendimento<fim
    group by paciente_id,ciclo_atendimento
  ), cidades as (
    select coalesce(nullif(upper(trim(p.cidade)),''),'Não informado') ||
      coalesce(' / '||nullif(upper(trim(p.estado)),''),'') as rotulo,
      count(distinct p.id) as total
    from fichas f join public.pacientes p on p.id=f.paciente_id group by 1
  ), equipe as (
    select coalesce((array_agg(nullif(trim(profissional_nome),'') order by dia desc,created_at desc)
      filter(where nullif(trim(profissional_nome),'') is not null))[1],'Não informado') as rotulo,
      count(*) as total from fichas group by profissional_id
  )
  select jsonb_build_object(
    'ativos',(select count(*) from public.pacientes where situacao_atendimento='em_atendimento'),
    'altas',(select count(*) from transicoes where tipo='alta'),
    'readmissoes',(select count(*) from transicoes where tipo='readmissao'),
    'reincidencias',(select count(*) from transicoes where tipo='readmissao' and reincidencia),
    'pacientes',(select count(distinct paciente_id) from fichas),
    'fichas',(select count(*) from fichas),
    'ciclos',(select count(*) from ciclos where completa>=inicio),
    'dias',(select round(avg(completa-primeira),1) from ciclos where completa>=inicio),
    'municipios',(select jsonb_agg(c order by total desc,rotulo) from cidades c),
    'equipe',(select jsonb_agg(e order by total desc,rotulo) from equipe e)
  ) into resumo;
  return resumo;
end $$;
revoke all on function public.hgv_agenda(), public.hgv_indicadores(date) from public,anon;
grant execute on function public.hgv_agenda(), public.hgv_indicadores(date) to authenticated;
commit;
