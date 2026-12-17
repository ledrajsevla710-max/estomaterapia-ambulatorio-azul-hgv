-- Registra altas e readmissões; não classifica clinicamente nem apaga prontuários.
BEGIN;
-- Preserve as permissões de escrita existentes somente para as colunas antigas.
DO $$
DECLARE cols text;
BEGIN
 SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO cols
 FROM information_schema.columns WHERE table_schema='public' AND table_name='pacientes';
 EXECUTE 'REVOKE INSERT, UPDATE ON public.pacientes FROM authenticated';
 EXECUTE format('GRANT INSERT (%s), UPDATE (%s) ON public.pacientes TO authenticated',cols,cols);
END $$;
ALTER TABLE public.pacientes
 ADD COLUMN situacao_atendimento text NOT NULL DEFAULT 'em_atendimento' CHECK (situacao_atendimento IN ('em_atendimento','alta')),
 ADD COLUMN ciclo_atendimento integer NOT NULL DEFAULT 1 CHECK (ciclo_atendimento>=1),
 ADD COLUMN reincidencias integer NOT NULL DEFAULT 0 CHECK (reincidencias>=0 AND reincidencias<ciclo_atendimento),
 ADD COLUMN versao_situacao integer NOT NULL DEFAULT 0 CHECK (versao_situacao>=0),
 ADD COLUMN ultima_alta_em timestamptz,
 ADD COLUMN ultima_readmissao_em timestamptz;
CREATE INDEX hgv_pacientes_situacao_nome ON public.pacientes(situacao_atendimento,nome_completo,id);
CREATE TABLE public.paciente_transicoes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 paciente_id uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
 tipo text NOT NULL CHECK(tipo IN ('alta','readmissao')),
 ciclo integer NOT NULL CHECK(ciclo>=1),
 versao integer NOT NULL CHECK(versao>=1),
 reincidencia boolean,
 observacao text CHECK(char_length(observacao)<=500),
 registrado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 registrado_por uuid NOT NULL,
 UNIQUE(paciente_id,versao),
 CHECK ((tipo='alta' AND reincidencia IS NULL) OR (tipo='readmissao' AND reincidencia IS NOT NULL))
);
ALTER TABLE public.paciente_transicoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.paciente_transicoes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.paciente_transicoes TO authenticated;
CREATE POLICY hgv_transicoes_leitura ON public.paciente_transicoes FOR SELECT TO authenticated
 USING (EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(SELECT auth.uid())));
-- Apenas a administração registra a decisão informada pelo responsável assistencial.
CREATE FUNCTION hgv_private.registrar_transicao(
 p_paciente uuid,p_versao integer,p_tipo text,p_reincidencia boolean,p_observacao text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid:=auth.uid(); p public.pacientes%ROWTYPE; novo_ciclo integer; instante timestamptz;
BEGIN
 IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.profissionais_autorizados WHERE user_id=uid AND papel='administrador') THEN
  RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';
 END IF;
 SELECT * INTO p FROM public.pacientes WHERE id=p_paciente FOR UPDATE;
 IF NOT FOUND OR p_versao IS DISTINCT FROM p.versao_situacao THEN
  RAISE EXCEPTION 'Cadastro alterado; atualize a lista' USING ERRCODE='P0001';
 END IF;
 IF p_tipo='alta' AND p.situacao_atendimento='em_atendimento' AND p_reincidencia IS NULL THEN
  novo_ciclo:=p.ciclo_atendimento;
 ELSIF p_tipo='readmissao' AND p.situacao_atendimento='alta' AND p_reincidencia IS NOT NULL THEN
  novo_ciclo:=p.ciclo_atendimento+1;
 ELSE RAISE EXCEPTION 'Transição inválida' USING ERRCODE='P0001';
 END IF;
 instante:=clock_timestamp();
 INSERT INTO public.paciente_transicoes(paciente_id,tipo,ciclo,versao,reincidencia,observacao,registrado_em,registrado_por)
 VALUES(p_paciente,p_tipo,novo_ciclo,p.versao_situacao+1,p_reincidencia,nullif(trim(p_observacao),''),instante,uid);
 UPDATE public.pacientes SET
  situacao_atendimento=CASE WHEN p_tipo='alta' THEN 'alta' ELSE 'em_atendimento' END,
  ciclo_atendimento=novo_ciclo,
  reincidencias=p.reincidencias+CASE WHEN p_reincidencia IS TRUE THEN 1 ELSE 0 END,
  versao_situacao=p.versao_situacao+1,
  ultima_alta_em=CASE WHEN p_tipo='alta' THEN instante ELSE p.ultima_alta_em END,
  ultima_readmissao_em=CASE WHEN p_tipo='readmissao' THEN instante ELSE p.ultima_readmissao_em END
 WHERE id=p_paciente;
END $$;
REVOKE ALL ON FUNCTION hgv_private.registrar_transicao(uuid,integer,text,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION hgv_private.registrar_transicao(uuid,integer,text,boolean,text) TO authenticated;
CREATE FUNCTION public.hgv_registrar_transicao(p_paciente uuid,p_versao integer,p_tipo text,p_reincidencia boolean,p_observacao text)
 RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT hgv_private.registrar_transicao(p_paciente,p_versao,p_tipo,p_reincidencia,p_observacao)
 $$;
REVOKE ALL ON FUNCTION public.hgv_registrar_transicao(uuid,integer,text,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hgv_registrar_transicao(uuid,integer,text,boolean,text) TO authenticated;
-- Todas as fichas existentes pertencem ao primeiro ciclo (sem reconstrução de altas passadas).
ALTER TABLE public.historico_feridas ADD COLUMN ciclo_atendimento integer NOT NULL DEFAULT 1 CHECK(ciclo_atendimento>=1);
ALTER TABLE public.fichas_curativo ADD COLUMN ciclo_atendimento integer NOT NULL DEFAULT 1 CHECK(ciclo_atendimento>=1);
-- Impede novas fichas após alta e protege ciclos encerrados, inclusive em abas antigas.
CREATE FUNCTION hgv_private.validar_ciclo_ficha() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE estado text; ciclo integer;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.paciente_id IS DISTINCT FROM OLD.paciente_id OR NEW.ciclo_atendimento IS DISTINCT FROM OLD.ciclo_atendimento THEN
   RAISE EXCEPTION 'Não é permitido mover uma ficha entre pacientes ou ciclos' USING ERRCODE='P0001';
  END IF;
 END IF;
 SELECT situacao_atendimento,ciclo_atendimento INTO estado,ciclo FROM public.pacientes WHERE id=NEW.paciente_id FOR SHARE;
 IF NOT FOUND OR estado IS DISTINCT FROM 'em_atendimento' OR NEW.ciclo_atendimento IS DISTINCT FROM ciclo THEN
  RAISE EXCEPTION 'Ciclo encerrado ou desatualizado; selecione o paciente novamente' USING ERRCODE='P0001';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION hgv_private.validar_ciclo_ficha() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER hgv_ciclo_historico BEFORE INSERT OR UPDATE ON public.historico_feridas
 FOR EACH ROW EXECUTE FUNCTION hgv_private.validar_ciclo_ficha();
CREATE TRIGGER hgv_ciclo_curativo BEFORE INSERT OR UPDATE ON public.fichas_curativo
 FOR EACH ROW EXECUTE FUNCTION hgv_private.validar_ciclo_ficha();
COMMIT;
