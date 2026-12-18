// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/auth.js
// Controle de autenticação, sessão profissional e proteção de rotas
// ============================================================================

const AuthService = {
  async obterSessao() {
    const { data, error } = await window.sb.auth.getSession();
    if (error) {
      console.error("Erro ao verificar sessão:", error.message);
      return null;
    }
    return data.session;
  },

  async obterUsuarioAtual() {
    const sessao = await this.obterSessao();
    return sessao ? sessao.user : null;
  },

  async verificarAutorizacao(userId) {
    if(!userId) return false;
    const {data,error}=await window.sb.from("profissionais_autorizados").select("user_id").eq("user_id",userId).maybeSingle();
    if(error) throw new Error("Não foi possível verificar a autorização institucional. Procure a administração do setor.");
    return Boolean(data);
  },

  async entrarComEmailSenha(email, senha) {
    const { data, error } = await window.sb.auth.signInWithPassword({
      email: email.trim(),
      password: senha
    });

    if (error) {
      throw new Error(this.traduzirErroAuth(error.message));
    }

    try {
      if(!await this.verificarAutorizacao(data.user?.id)) throw new Error("Conta sem autorização para acessar o Ambulatório Azul.");
    } catch(e) {
      await window.sb.auth.signOut();
      throw e;
    }
    return data;
  },

  async sair(antesDeRedirecionar = () => {}) {
    const { error } = await window.sb.auth.signOut({ scope: "local" });
    if (error) throw new Error("Não foi possível encerrar a sessão. Verifique a conexão e tente novamente.");
    antesDeRedirecionar();
    window.location.replace(ROTAS_SISTEMA.login + "?saida=1");
  },

  async exigirAutenticacaoNoPainel() {
    const sessao = await this.obterSessao();
    if (!sessao) {
      window.location.href = ROTAS_SISTEMA.login;
      return null;
    }
    if(!await this.verificarAutorizacao(sessao.user.id)) {
      await this.sair();
      return null;
    }
    const {data,error}=await window.sb.from("profissionais_autorizados").select("categoria").eq("user_id",sessao.user.id).maybeSingle();
    if(error||!data?.categoria) { await this.sair(); return null; }
    if(data.categoria!=="enfermeiro"){window.location.replace("equipe.html");return null;}
    return sessao.user;
  },

  async redirecionarSeJaLogadoNaEntrada() {
    const sessao = await this.obterSessao();
    if (sessao && await this.verificarAutorizacao(sessao.user.id)) {
      window.location.href = ROTAS_SISTEMA.painel;
    }
  },

  traduzirErroAuth(mensagem) {
    const msg = (mensagem || "").toLowerCase();
    if (msg.includes("invalid login credentials")) {
      return "E-mail ou senha inválidos.";
    }
    if (msg.includes("email not confirmed")) {
      return "E-mail ainda não confirmado. Verifique a caixa de entrada.";
    }
    if (msg.includes("password should be at least")) {
      return "A senha deve ter pelo menos 6 caracteres.";
    }
    if (msg.includes("user already registered")) {
      return "Este e-mail já possui conta cadastrada.";
    }
    return mensagem || "Falha na autenticação.";
  }
};

window.AuthService = AuthService;

