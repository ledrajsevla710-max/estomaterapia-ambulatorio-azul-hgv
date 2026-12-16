-- HGV: acesso solicitado por enfermeiro confirmado, decisão exclusiva da administração.
BEGIN;
CREATE SCHEMA IF NOT EXISTS hgv_private;
REVOKE ALL ON SCHEMA hgv_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA hgv_private TO authenticated;
CREATE TABLE public.solicitacoes_profissionais (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome_completo text NOT NULL CHECK (char_length(trim(nome_completo)) BETWEEN 3 AND 150),
  email text NOT NULL,
  coren text NOT NULL CHECK (char_length(trim(coren)) BETWEEN 3 AND 60),
  unidade text NOT NULL CHECK (char_length(trim(unidade)) BETWEEN 2 AND 150),
  estado text NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente','aprovado','rejeitado','suspenso')),
  criado_em timestamptz NOT NULL DEFAULT now(),
  decidido_em timestamptz,
  decidido_por uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE TABLE public.auditoria_autorizacoes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  solicitante uuid NOT NULL,
  administrador uuid NOT NULL,
  estado_anterior text NOT NULL,
  estado_novo text NOT NULL,
  ocorrido_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.solicitacoes_profissionais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auditoria_autorizacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.solicitacoes_profissionais, public.auditoria_autorizacoes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.solicitacoes_profissionais, public.auditoria_autorizacoes TO authenticated;
CREATE POLICY hgv_solicitacao_leitura ON public.solicitacoes_profissionais FOR SELECT TO authenticated
  USING (user_id=(SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(SELECT auth.uid()) AND a.papel='administrador'));
CREATE POLICY hgv_auditoria_leitura ON public.auditoria_autorizacoes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profissionais_autorizados a WHERE a.user_id=(SELECT auth.uid()) AND a.papel='administrador'));

-- Privileged implementation stays in a non-exposed schema. No user-supplied role or email.
CREATE FUNCTION hgv_private.solicitar_acesso(p_nome text,p_coren text,p_unidade text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid := auth.uid(); email_confirmado text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Autenticação necessária'; END IF;
  SELECT u.email INTO email_confirmado FROM auth.users u WHERE u.id=uid AND u.email_confirmed_at IS NOT NULL;
  IF email_confirmado IS NULL THEN RAISE EXCEPTION 'Confirme o e-mail antes de solicitar acesso'; END IF;
  IF EXISTS (SELECT 1 FROM public.profissionais_autorizados WHERE user_id=uid) THEN RAISE EXCEPTION 'Conta já autorizada'; END IF;
  INSERT INTO public.solicitacoes_profissionais(user_id,nome_completo,email,coren,unidade)
    VALUES(uid,trim(p_nome),email_confirmado,upper(trim(p_coren)),trim(p_unidade));
END $$;
CREATE FUNCTION hgv_private.decidir_acesso(p_user_id uuid,p_decisao text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid := auth.uid(); anterior text;
BEGIN
  IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.profissionais_autorizados WHERE user_id=uid AND papel='administrador') THEN
    RAISE EXCEPTION 'Somente a administração pode decidir autorizações';
  END IF;
  IF p_user_id=uid OR EXISTS (SELECT 1 FROM public.profissionais_autorizados WHERE user_id=p_user_id AND papel='administrador') THEN
    RAISE EXCEPTION 'Não é permitido modificar administradores';
  END IF;
  SELECT estado INTO anterior FROM public.solicitacoes_profissionais WHERE user_id=p_user_id FOR UPDATE;
  IF anterior IS NULL THEN RAISE EXCEPTION 'Solicitação inexistente'; END IF;
  IF p_decisao='aprovado' AND anterior IN ('pendente','rejeitado','suspenso') THEN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id=p_user_id AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'E-mail não confirmado'; END IF;
    INSERT INTO public.profissionais_autorizados(user_id,papel) VALUES(p_user_id,'profissional') ON CONFLICT (user_id) DO NOTHING;
  ELSIF (p_decisao='rejeitado' AND anterior='pendente') OR (p_decisao='suspenso' AND anterior='aprovado') THEN
    DELETE FROM public.profissionais_autorizados WHERE user_id=p_user_id AND papel='profissional';
  ELSE RAISE EXCEPTION 'Transição de estado inválida';
  END IF;
  UPDATE public.solicitacoes_profissionais SET estado=p_decisao,decidido_em=now(),decidido_por=uid WHERE user_id=p_user_id;
  INSERT INTO public.auditoria_autorizacoes(solicitante,administrador,estado_anterior,estado_novo) VALUES(p_user_id,uid,anterior,p_decisao);
END $$;
REVOKE ALL ON FUNCTION hgv_private.solicitar_acesso(text,text,text), hgv_private.decidir_acesso(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION hgv_private.solicitar_acesso(text,text,text), hgv_private.decidir_acesso(uuid,text) TO authenticated;
CREATE FUNCTION public.hgv_solicitar_acesso(p_nome text,p_coren text,p_unidade text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT hgv_private.solicitar_acesso(p_nome,p_coren,p_unidade) $$;
CREATE FUNCTION public.hgv_decidir_acesso(p_user_id uuid,p_decisao text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT hgv_private.decidir_acesso(p_user_id,p_decisao) $$;
REVOKE ALL ON FUNCTION public.hgv_solicitar_acesso(text,text,text), public.hgv_decidir_acesso(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hgv_solicitar_acesso(text,text,text), public.hgv_decidir_acesso(uuid,text) TO authenticated;
CREATE INDEX hgv_solicitacoes_estado_data ON public.solicitacoes_profissionais(estado,criado_em DESC);
COMMIT;
