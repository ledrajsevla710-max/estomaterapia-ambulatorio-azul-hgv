-- PROPOSTA DE MIGRAÇÃO, ainda não aplicada.
-- Antes de executar: validar o esquema remoto, fazer backup e identificar os
-- UUIDs dos profissionais autorizados pela administração. Não usar IDs fictícios.
-- Não depende de service_role no navegador.
BEGIN;
CREATE TABLE IF NOT EXISTS public.profissionais_autorizados (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profissionais_autorizados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profissionais_autorizados FROM anon, authenticated;
GRANT SELECT ON public.profissionais_autorizados TO authenticated;
DROP POLICY IF EXISTS hgv_proprio_acesso ON public.profissionais_autorizados;
CREATE POLICY hgv_proprio_acesso ON public.profissionais_autorizados FOR SELECT
  TO authenticated USING (user_id = (SELECT auth.uid()));

-- Inserir aqui, pela administração, apenas os UUIDs já verificados:
-- INSERT INTO public.profissionais_autorizados(user_id) VALUES ('UUID_REAL_AUTORIZADO');
-- Por segurança, não autorizar automaticamente todas as contas existentes.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profissionais_autorizados) THEN
    RAISE EXCEPTION 'Defina pelo menos um profissional autorizado antes da migração.';
  END IF;
END $$;

-- Políticas restritivas somam-se às permissivas existentes. Não alargam acesso.
DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['perfis_profissionais','pacientes','historico_feridas','fichas_curativo'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',item);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon',item);
    EXECUTE format('REVOKE DELETE, TRUNCATE ON public.%I FROM authenticated',item);
    EXECUTE format('DROP POLICY IF EXISTS hgv_apenas_autorizados ON public.%I',item);
    EXECUTE format('CREATE POLICY hgv_apenas_autorizados ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id = (SELECT auth.uid()))) WITH CHECK (EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id = (SELECT auth.uid())))',item);
  END LOOP;
END $$;
DROP POLICY IF EXISTS hgv_criador_cadastro ON public.pacientes;
CREATE POLICY hgv_criador_cadastro ON public.pacientes AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (criado_por=(SELECT auth.uid()));
DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['historico_feridas','fichas_curativo'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS hgv_autor_insere ON public.%I',item);
    EXECUTE format('CREATE POLICY hgv_autor_insere ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (profissional_id=(SELECT auth.uid()))',item);
    EXECUTE format('DROP POLICY IF EXISTS hgv_autor_edita ON public.%I',item);
    EXECUTE format('CREATE POLICY hgv_autor_edita ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (profissional_id=(SELECT auth.uid())) WITH CHECK (profissional_id=(SELECT auth.uid()))',item);
  END LOOP;
END $$;
COMMIT;
