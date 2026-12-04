// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/perfil-profissional.js
// Cadastro, consulta e edição dos dados do enfermeiro (com COREN)
// ============================================================================

const PerfilProfissionalService = {
  perfilAtual: null,

  async buscarPerfil(userId) {
    if (!userId) return null;

    const { data, error } = await window.sb
      .from(TABELAS_DB.perfis)
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Erro ao buscar perfil profissional:", error.message);
      throw new Error("Não foi possível carregar o perfil do enfermeiro.");
    }

    this.perfilAtual = data;
    return data;
  },

  async salvarPerfil({ userId, email, nomeCompleto, coren, cargo, assinaturaPadraoUrl }) {
    if (!userId) {
      throw new Error("Usuário não autenticado.");
    }

    const nomeLimpo = (nomeCompleto || "").trim();
    const corenLimpo = (coren || "").trim().toUpperCase();

    if (!nomeLimpo) {
      throw new Error("Informe o nome completo do enfermeiro.");
    }
    if (!corenLimpo) {
      throw new Error("Informe o número do COREN (ex.: COREN-PI 123456).");
    }

    const payload = {
      id: userId,
      email: (email || "").trim() || null,
      nome_completo: nomeLimpo,
      coren: corenLimpo,
      cargo: (cargo || "Enfermeiro(a) Estomaterapeuta").trim()
    };

    if (assinaturaPadraoUrl !== undefined) {
      payload.assinatura_padrao_url = assinaturaPadraoUrl;
    }

    const { data, error } = await window.sb
      .from(TABELAS_DB.perfis)
      .upsert(payload, { onConflict: "id" })
      .select()
      .single();

    if (error) {
      console.error("Erro ao salvar perfil profissional:", error.message);
      throw new Error("Não foi possível salvar os dados do profissional.");
    }

    this.perfilAtual = data;
    this.aplicarNaInterface(data);
    return data;
  },

  aplicarNaInterface(perfil) {
    if (!perfil) return;

    const badge = document.getElementById("badge-profissional");
    if (badge) {
      badge.textContent = `${perfil.nome_completo} •${perfil.coren}`;
    }

    const inputNomePerfil = document.getElementById("perfil-nome");
    const inputCorenPerfil = document.getElementById("perfil-coren");
    const inputCargoPerfil = document.getElementById("perfil-cargo");

    if (inputNomePerfil) inputNomePerfil.value = perfil.nome_completo || "";
    if (inputCorenPerfil) inputCorenPerfil.value = perfil.coren || "";
    if (inputCargoPerfil) inputCargoPerfil.value = perfil.cargo || "Enfermeiro(a) Estomaterapeuta";

    // Preenche automaticamente os campos de identificação do profissional nas fichas quando estiverem vazios
    document.querySelectorAll("[data-profissional-nome]").forEach((el) => {
      if (!el.value) el.value = perfil.nome_completo || "";
    });

    document.querySelectorAll("[data-profissional-coren]").forEach((el) => {
      if (!el.value) el.value = perfil.coren || "";
    });
  }
};

window.PerfilProfissionalService = PerfilProfissionalService;
