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
      throw new Error("Não foi possível verificar a sessão. Confira a conexão e tente novamente.");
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

  async obterCategoria(userId) {
    if (!userId) return null;
    const {data,error}=await window.sb.from("profissionais_autorizados").select("categoria,papel").eq("user_id",userId).maybeSingle();
    if(error) throw new Error("Não foi possível verificar a autorização institucional. Confira a conexão e tente novamente.");
    if(!data)return null;
    const {data:solicitacao,error:erroCadastro}=await window.sb.from("solicitacoes_profissionais").select("categoria,estado").eq("user_id",userId).maybeSingle();
    if(erroCadastro)throw new Error("Não foi possível conferir o cadastro profissional.");
    if(solicitacao?.estado==="aprovado"&&solicitacao.categoria===data.categoria&&["enfermeiro","tecnico","auxiliar"].includes(data.categoria))return data.categoria;
    return data.papel==="administrador"?"administrador":null;
  },
  destino(categoria) {
    return categoria==="administrador"?"admin.html":categoria==="enfermeiro"?ROTAS_SISTEMA.painel:"equipe.html";
  },

  async entrarComEmailSenha(email, senha) {
    const { data, error } = await window.sb.auth.signInWithPassword({
      email: email.trim(),
      password: senha
    });

    if (error) {
      throw new Error(this.traduzirErroAuth(error.message));
    }

    const categoria=await this.obterCategoria(data.user?.id);
    if(!categoria) {
      await window.sb.auth.signOut({scope:"local"});
      throw new Error("Conta sem autorização para acessar o Ambulatório Azul.");
    }
    return {...data, destino:this.destino(categoria)};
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
      window.location.replace(ROTAS_SISTEMA.login);
      return null;
    }
    const categoria=await this.obterCategoria(sessao.user.id);
    if(!categoria) { await this.sair(); return null; }
    if(categoria!=="enfermeiro"){window.location.replace(this.destino(categoria));return null;}
    return sessao.user;
  },

  async redirecionarSeJaLogadoNaEntrada() {
    const sessao = await this.obterSessao();
    if (!sessao) return false;
    const categoria=await this.obterCategoria(sessao.user.id);
    if(!categoria) return false;
    window.location.replace(this.destino(categoria));
    return true;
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
      return "A senha não atende aos requisitos do serviço de autenticação.";
    }
    if (msg.includes("user already registered")) {
      return "Este e-mail já possui conta cadastrada.";
    }
    return mensagem || "Falha na autenticação.";
  }
};

window.AuthService = AuthService;

