// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/auth.js
// Controle de autenticação, sessão do enfermeiro e proteção de rotas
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

  async entrarComEmailSenha(email, senha) {
    const { data, error } = await window.sb.auth.signInWithPassword({
      email: email.trim(),
      password: senha
    });

    if (error) {
      throw new Error(this.traduzirErroAuth(error.message));
    }

    return data;
  },

  async cadastrarContaEnfermeiro(email, senha) {
    const { data, error } = await window.sb.auth.signUp({
      email: email.trim(),
      password: senha
    });

    if (error) {
      throw new Error(this.traduzirErroAuth(error.message));
    }

    return data;
  },

  async sair() {
    const { error } = await window.sb.auth.signOut();
    if (error) {
      console.error("Erro ao sair:", error.message);
    }
    window.location.href = ROTAS_SISTEMA.login;
  },

  async exigirAutenticacaoNoPainel() {
    const sessao = await this.obterSessao();
    if (!sessao) {
      window.location.href = ROTAS_SISTEMA.login;
      return null;
    }
    return sessao.user;
  },

  async redirecionarSeJaLogadoNaEntrada() {
    const sessao = await this.obterSessao();
    if (sessao) {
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
