-- PROPOSTA: executar apenas em ambiente de homologação com dados fictícios,
-- depois de aprovado pela TI/encarregado do HGV. NÃO aplicada ao banco atual.
BEGIN;
ALTER TABLE public.fichas_curativo ADD COLUMN IF NOT EXISTS hora_atendimento time without time zone;
CREATE TABLE public.fotos_curativo (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 ficha_id uuid NOT NULL REFERENCES public.fichas_curativo(id) ON DELETE RESTRICT,
 profissional_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 caminho text GENERATED ALWAYS AS (profissional_id::text || '/' || ficha_id::text || '/' || id::text || '.jpg') STORED UNIQUE,
 registrado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hgv_fotos_ficha_idx ON public.fotos_curativo(ficha_id, registrado_em DESC);
ALTER TABLE public.fotos_curativo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fotos_curativo FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.fotos_curativo TO authenticated;
GRANT INSERT(id,ficha_id) ON public.fotos_curativo TO authenticated;
-- A autoria e a data/hora são atribuídas pelo banco, não pelo cliente.
-- Proposta conservadora: somente o profissional autorizado autor da ficha.
CREATE POLICY hgv_fotos_autor_le ON public.fotos_curativo FOR SELECT TO authenticated
 USING (profissional_id=(select auth.uid())
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id=ficha_id AND f.profissional_id=(select auth.uid())));
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
 VALUES ('hgv-fotos-curativo','hgv-fotos-curativo',false,5242880,ARRAY['image/jpeg']);
CREATE POLICY hgv_fotos_obj_le ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='hgv-fotos-curativo'
   AND (storage.foldername(name))[1]=(select auth.uid())::text
   AND array_length(storage.foldername(name),1)=2
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id::text=(storage.foldername(name))[2] AND f.profissional_id=(select auth.uid())));
CREATE POLICY hgv_fotos_obj_insere ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id='hgv-fotos-curativo'
   AND (storage.foldername(name))[1]=(select auth.uid())::text
   AND array_length(storage.foldername(name),1)=2
   AND storage.filename(name) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id::text=(storage.foldername(name))[2] AND f.profissional_id=(select auth.uid())));
CREATE POLICY hgv_fotos_autor_insere ON public.fotos_curativo FOR INSERT TO authenticated
 WITH CHECK (profissional_id=(select auth.uid())
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id=ficha_id AND f.profissional_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='hgv-fotos-curativo' AND o.name=caminho));
-- Exclusão somente para compensar upload cujo metadado ainda não existe.
-- Fotos registradas não podem ser apagadas pelo cliente.
CREATE POLICY hgv_fotos_obj_compensa ON storage.objects FOR DELETE TO authenticated
 USING (bucket_id='hgv-fotos-curativo'
   AND (storage.foldername(name))[1]=(select auth.uid())::text
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id::text=(storage.foldername(name))[2] AND f.profissional_id=(select auth.uid()))
   AND NOT EXISTS (SELECT 1 FROM public.fotos_curativo x WHERE x.caminho=name));
-- Políticas restritivas para impedir que regras permissivas gerais pré-existentes
-- de outros buckets autorizem operações no bucket clínico.
CREATE POLICY hgv_fotos_obj_restr_le ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
 USING (bucket_id<>'hgv-fotos-curativo' OR ((select auth.uid()) IS NOT NULL
   AND (storage.foldername(name))[1]=(select auth.uid())::text
   AND array_length(storage.foldername(name),1)=2
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id::text=(storage.foldername(name))[2] AND f.profissional_id=(select auth.uid()))));
CREATE POLICY hgv_fotos_obj_restr_ins ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (bucket_id<>'hgv-fotos-curativo' OR ((select auth.uid()) IS NOT NULL
   AND (storage.foldername(name))[1]=(select auth.uid())::text
   AND array_length(storage.foldername(name),1)=2
   AND storage.filename(name) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id::text=(storage.foldername(name))[2] AND f.profissional_id=(select auth.uid()))));
CREATE POLICY hgv_fotos_obj_restr_upd ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (bucket_id<>'hgv-fotos-curativo') WITH CHECK (bucket_id<>'hgv-fotos-curativo');
CREATE POLICY hgv_fotos_obj_restr_del ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
 USING (bucket_id<>'hgv-fotos-curativo' OR ((select auth.uid()) IS NOT NULL
   AND (storage.foldername(name))[1]=(select auth.uid())::text
   AND EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(select auth.uid()))
   AND EXISTS (SELECT 1 FROM public.fichas_curativo f WHERE f.id::text=(storage.foldername(name))[2] AND f.profissional_id=(select auth.uid()))
   AND NOT EXISTS (SELECT 1 FROM public.fotos_curativo x WHERE x.caminho=name)));
-- Negativa anônima explícita, sem consultas a tabelas que anon não pode ler.
CREATE POLICY hgv_fotos_obj_anon_select ON storage.objects AS RESTRICTIVE FOR SELECT TO anon USING (bucket_id<>'hgv-fotos-curativo');
CREATE POLICY hgv_fotos_obj_anon_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO anon WITH CHECK (bucket_id<>'hgv-fotos-curativo');
CREATE POLICY hgv_fotos_obj_anon_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon USING (bucket_id<>'hgv-fotos-curativo') WITH CHECK (bucket_id<>'hgv-fotos-curativo');
CREATE POLICY hgv_fotos_obj_anon_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO anon USING (bucket_id<>'hgv-fotos-curativo');
COMMIT;
