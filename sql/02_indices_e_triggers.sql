-- ============================================================================
-- ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
-- Arquivo: sql/02_indices_e_triggers.sql
-- Índices para busca rápida por nome/SUS e triggers de updated_at
-- ============================================================================

-- Índices para acelerar pesquisa por nome, Cartão SUS e fichas do paciente
CREATE INDEX IF NOT EXISTS idx_pacientes_nome
    ON public.pacientes USING btree (lower(nome_completo));

CREATE INDEX IF NOT EXISTS idx_pacientes_cartao_sus
    ON public.pacientes USING btree (cartao_sus);

CREATE INDEX IF NOT EXISTS idx_historico_feridas_paciente
    ON public.historico_feridas (paciente_id, data_admissao DESC);

CREATE INDEX IF NOT EXISTS idx_fichas_curativo_paciente
    ON public.fichas_curativo (paciente_id, data_atendimento DESC);

-- Função genérica para atualizar o campo updated_at automaticamente
CREATE OR REPLACE FUNCTION public.atualizar_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_perfis_profissionais_updated_at ON public.perfis_profissionais;
CREATE TRIGGER trg_perfis_profissionais_updated_at
    BEFORE UPDATE ON public.perfis_profissionais
    FOR EACH ROW EXECUTE FUNCTION public.atualizar_updated_at();

DROP TRIGGER IF EXISTS trg_pacientes_updated_at ON public.pacientes;
CREATE TRIGGER trg_pacientes_updated_at
    BEFORE UPDATE ON public.pacientes
    FOR EACH ROW EXECUTE FUNCTION public.atualizar_updated_at();

DROP TRIGGER IF EXISTS trg_historico_feridas_updated_at ON public.historico_feridas;
CREATE TRIGGER trg_historico_feridas_updated_at
    BEFORE UPDATE ON public.historico_feridas
    FOR EACH ROW EXECUTE FUNCTION public.atualizar_updated_at();

DROP TRIGGER IF EXISTS trg_fichas_curativo_updated_at ON public.fichas_curativo;
CREATE TRIGGER trg_fichas_curativo_updated_at
    BEFORE UPDATE ON public.fichas_curativo
    FOR EACH ROW EXECUTE FUNCTION public.atualizar_updated_at();
