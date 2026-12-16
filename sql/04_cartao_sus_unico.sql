-- Aplicada no HGV em 16/12/2026 como parte da migração de catálogo. Em outro ambiente, executar somente após verificar duplicidades existentes.
-- Não remove nem combina pacientes. Se já houver CNS duplicados, aborta.
BEGIN;
DO $$
BEGIN
 IF EXISTS (
   SELECT 1 FROM public.pacientes
   WHERE nullif(regexp_replace(cartao_sus,'[^0-9]','','g'),'') IS NOT NULL
   GROUP BY regexp_replace(cartao_sus,'[^0-9]','','g') HAVING count(*)>1
 ) THEN
   RAISE EXCEPTION 'Existem Cartões SUS duplicados; revisão institucional necessária.';
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS hgv_pacientes_cns_unico
 ON public.pacientes ((regexp_replace(cartao_sus,'[^0-9]','','g')))
 WHERE nullif(regexp_replace(cartao_sus,'[^0-9]','','g'),'') IS NOT NULL;
COMMIT;
