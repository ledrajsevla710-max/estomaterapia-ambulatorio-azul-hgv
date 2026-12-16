CREATE INDEX IF NOT EXISTS hgv_solicitacoes_decidido_por_idx ON public.solicitacoes_profissionais(decidido_por);
CREATE INDEX IF NOT EXISTS hgv_pacientes_criado_por_idx ON public.pacientes(criado_por);
CREATE INDEX IF NOT EXISTS hgv_fichas_curativo_profissional_idx ON public.fichas_curativo(profissional_id);
CREATE INDEX IF NOT EXISTS hgv_historico_profissional_idx ON public.historico_feridas(profissional_id);
