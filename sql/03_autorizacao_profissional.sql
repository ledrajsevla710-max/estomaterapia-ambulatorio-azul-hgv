-- Migração de autorização aplicada no HGV em 16/12/2026.
-- Em outro ambiente, insira o e-mail confirmado do administrador em uma configuração LOCAL privada, antes do INSERT dentro da transação. Nunca versionar e-mails pessoais.
-- Exemplo: SELECT set_config('hgv.bootstrap_email','EMAIL_CONFIRMADO',true);
-- Se não for configurado, a operação aborta sem alterar o banco.

BEGIN;
-- Em uma nova instalação, preencher antes de executar:
-- SELECT set_config('hgv.bootstrap_email','EMAIL_CONFIRMADO',true);
CREATE TABLE public.profissionais_autorizados (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 papel text NOT NULL DEFAULT 'profissional' CHECK (papel IN ('administrador','profissional')),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profissionais_autorizados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profissionais_autorizados FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profissionais_autorizados TO authenticated;
CREATE POLICY hgv_proprio_acesso ON public.profissionais_autorizados FOR SELECT TO authenticated
 USING (user_id = (SELECT auth.uid()));
INSERT INTO public.profissionais_autorizados (user_id,papel)
SELECT id,'administrador' FROM auth.users
WHERE lower(email)=lower(current_setting('hgv.bootstrap_email', true)) AND email_confirmed_at IS NOT NULL;
DO $$
BEGIN
 IF (SELECT count(*) FROM public.profissionais_autorizados WHERE papel='administrador') <> 1 THEN
 RAISE EXCEPTION 'Administrador confirmado não identificado de forma única';
 END IF;
END $$;
DO $$
DECLARE item text;
BEGIN
 FOREACH item IN ARRAY ARRAY['perfis_profissionais','pacientes','historico_feridas','fichas_curativo'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',item);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated',item);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated',item);
  EXECUTE format('CREATE POLICY hgv_apenas_autorizados ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id = (SELECT auth.uid()))) WITH CHECK (EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id = (SELECT auth.uid())))',item);
 END LOOP;
END $$;
CREATE POLICY hgv_proprio_perfil ON public.perfis_profissionais AS RESTRICTIVE FOR SELECT TO authenticated
 USING (id=(SELECT auth.uid()));
CREATE POLICY hgv_criador_cadastro ON public.pacientes AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (criado_por=(SELECT auth.uid()));
DO $$
DECLARE item text;
BEGIN
 FOREACH item IN ARRAY ARRAY['historico_feridas','fichas_curativo'] LOOP
  EXECUTE format('CREATE POLICY hgv_autor_insere ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (profissional_id=(SELECT auth.uid()))',item);
  EXECUTE format('CREATE POLICY hgv_autor_edita ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (profissional_id=(SELECT auth.uid())) WITH CHECK (profissional_id=(SELECT auth.uid()))',item);
 END LOOP;
END $$;
COMMIT;