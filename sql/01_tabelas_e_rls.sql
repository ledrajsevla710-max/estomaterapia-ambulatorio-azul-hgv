-- ============================================================================
-- ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
-- Arquivo: sql/01_tabelas_e_rls.sql
-- Criação das tabelas principais e políticas de segurança (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PERFIS DOS PROFISSIONAIS (Enfermeiro / Estomaterapeuta)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.perfis_profissionais (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    nome_completo TEXT NOT NULL,
    email TEXT,
    coren TEXT NOT NULL,
    cargo TEXT DEFAULT 'Enfermeiro(a) Estomaterapeuta',
    assinatura_padrao_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. PACIENTES DO AMBULATÓRIO AZUL
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pacientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome_completo TEXT NOT NULL,
    nome_mae TEXT,
    cartao_sus TEXT,
    data_nascimento DATE,
    sexo TEXT,
    raca TEXT,
    escolaridade TEXT,
    ocupacao_atual TEXT,
    telefone TEXT,
    endereco TEXT,
    cidade TEXT DEFAULT 'Teresina',
    estado TEXT DEFAULT 'PI',
    renda_familiar TEXT,
    procedencia TEXT,
    situacao_conjugal TEXT,
    observacoes_gerais TEXT,
    criado_por UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. FICHA 1: HISTÓRICO DE ENFERMAGEM PARA PACIENTES COM FERIDAS (HGV)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.historico_feridas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE CASCADE,
    profissional_id UUID REFERENCES auth.users(id),

    -- Cabeçalho / Admissão
    data_admissao DATE DEFAULT CURRENT_DATE,
    hora_admissao TIME,

    -- Dados Clínicos
    estado_mental TEXT,
    doencas_preexistentes JSONB DEFAULT '[]'::jsonb,
    outras_doencas TEXT,
    medicacoes_uso BOOLEAN DEFAULT FALSE,
    medicacoes_descricao TEXT,
    alergia BOOLEAN DEFAULT FALSE,
    alergia_descricao TEXT,
    drogas JSONB DEFAULT '[]'::jsonb,
    estado_nutricional TEXT,
    hidratacao TEXT,
    higiene TEXT,
    mobilidade TEXT,
    plegia_deficit_motor BOOLEAN DEFAULT FALSE,
    plegia_descricao TEXT,
    incontinencia JSONB DEFAULT '[]'::jsonb,
    edema_mmii BOOLEAN DEFAULT FALSE,
    edema_descricao TEXT,
    antecedentes_familiares TEXT,

    -- Antropometria e Sinais Vitais
    peso NUMERIC(6,2),
    altura NUMERIC(4,2),
    imc NUMERIC(5,2),
    classificacao_imc TEXT,
    pa TEXT,
    fc TEXT,
    fr TEXT,
    temperatura TEXT,
    glicemia_capilar TEXT,
    exames_anteriores TEXT,
    exames_solicitados TEXT,

    -- Avaliação da Ferida e Localização
    perilesao_preservada BOOLEAN,
    perilesao_detalhes TEXT,
    mapa_localizacao JSONB DEFAULT '{}'::jsonb,
    dor TEXT,
    tecido JSONB DEFAULT '[]'::jsonb,
    infeccao TEXT,
    bordas TEXT,
    perilesao_avaliacao TEXT,
    cultura BOOLEAN DEFAULT FALSE,

    -- História da Ferida
    desbridamento_anterior BOOLEAN DEFAULT FALSE,
    tratamento_anterior TEXT,
    realizado_por TEXT,
    tempo_tratamento_anterior TEXT,
    frequencia_anterior TEXT,
    tratamento_atual TEXT,
    frequencia_atual TEXT,
    tempo_ferida TEXT,
    numero_feridas INTEGER DEFAULT 1,
    recebe_material_esf BOOLEAN DEFAULT FALSE,
    localizacao_ferida JSONB DEFAULT '[]'::jsonb,
    etiologia_ferida JSONB DEFAULT '[]'::jsonb,
    observacoes TEXT,

    -- Assinatura e Identificação do Profissional no ato
    profissional_nome TEXT,
    profissional_coren TEXT,
    assinatura_data_url TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. FICHA 2: AVALIAÇÃO E FATURAMENTO DE CURATIVO (ESTOMATERAPIA HGV)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fichas_curativo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE CASCADE,
    profissional_id UUID REFERENCES auth.users(id),

    -- Cabeçalho
    procedimento TEXT DEFAULT '04.01.01.001-5 Curativo grau II com ou sem desbridamento',
    data_atendimento DATE NOT NULL DEFAULT CURRENT_DATE,
    tipo_ferida TEXT,
    estagio TEXT,

    -- Material de Consumo e Coberturas (estruturado para fácil edição/impressão)
    materiais_consumo JSONB DEFAULT '{}'::jsonb,
    coberturas_utilizadas JSONB DEFAULT '{}'::jsonb,

    -- Mensuração das Feridas 01, 02 e 03 (Local, C, L, P, Área, T, I, M, B, Perilesão, Cobertura)
    mensuracao_ferida_01 JSONB DEFAULT '{}'::jsonb,
    mensuracao_ferida_02 JSONB DEFAULT '{}'::jsonb,
    mensuracao_ferida_03 JSONB DEFAULT '{}'::jsonb,

    -- Avaliação de Enfermagem e Assinatura
    avaliacao_enfermagem TEXT,
    profissional_nome TEXT,
    profissional_coren TEXT,
    assinatura_data_url TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. ATIVAÇÃO DE ROW LEVEL SECURITY (RLS) - ACESSO RESTRITO AO ENFERMEIRO LOGADO
-- ----------------------------------------------------------------------------
ALTER TABLE public.perfis_profissionais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pacientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_feridas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fichas_curativo ENABLE ROW LEVEL SECURITY;

-- Políticas para perfis_profissionais (cada usuário autenticado gerencia seu próprio perfil)
CREATE POLICY "Profissional autenticado visualiza perfis"
    ON public.perfis_profissionais FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Profissional insere proprio perfil"
    ON public.perfis_profissionais FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Profissional atualiza proprio perfil"
    ON public.perfis_profissionais FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Políticas para pacientes (apenas usuários autenticados no Ambulatório Azul)
CREATE POLICY "Autenticados leem pacientes"
    ON public.pacientes FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Autenticados cadastram pacientes"
    ON public.pacientes FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Autenticados editam pacientes"
    ON public.pacientes FOR UPDATE
    TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);

-- Políticas para historico_feridas
CREATE POLICY "Autenticados leem historico_feridas"
    ON public.historico_feridas FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Autenticados inserem historico_feridas"
    ON public.historico_feridas FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Autenticados editam historico_feridas"
    ON public.historico_feridas FOR UPDATE
    TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);

-- Políticas para fichas_curativo
CREATE POLICY "Autenticados leem fichas_curativo"
    ON public.fichas_curativo FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Autenticados inserem fichas_curativo"
    ON public.fichas_curativo FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Autenticados editam fichas_curativo"
    ON public.fichas_curativo FOR UPDATE
    TO authenticated
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);
