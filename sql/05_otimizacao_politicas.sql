-- Otimização aplicada no Supabase HGV em 16/12/2026.
BEGIN;
ALTER POLICY "Autenticados editam fichas_curativo" ON public.fichas_curativo USING ((SELECT auth.uid()) IS NOT NULL) WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Autenticados inserem fichas_curativo" ON public.fichas_curativo WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Autenticados editam historico_feridas" ON public.historico_feridas USING ((SELECT auth.uid()) IS NOT NULL) WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Autenticados inserem historico_feridas" ON public.historico_feridas WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Autenticados cadastram pacientes" ON public.pacientes WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Autenticados editam pacientes" ON public.pacientes USING ((SELECT auth.uid()) IS NOT NULL) WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Profissional atualiza proprio perfil" ON public.perfis_profissionais USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
ALTER POLICY "Profissional insere proprio perfil" ON public.perfis_profissionais WITH CHECK ((SELECT auth.uid()) = id);
ALTER FUNCTION public.atualizar_updated_at() SET search_path = pg_catalog;
COMMIT;