// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/pacientes.js
// Busca por nome ou Cartão SUS, cadastro de novo paciente e edição
// ============================================================================

const PacientesService = {
  pacienteSelecionado: null,

  limparCartaoSus(valor) {
    return (valor || "").replace(/\D+/g, "").trim();
  },

  async buscarPacientes(termo) {
    const consultaLimpa = (termo || "").trim();
    if (!consultaLimpa) return [];

    const apenasNumeros = this.limparCartaoSus(consultaLimpa);

    let query = window.sb
      .from(TABELAS_DB.pacientes)
      .select("*")
      .order("nome_completo", { ascending: true })
      .limit(20);

    if (apenasNumeros.length >= 4 && apenasNumeros === consultaLimpa.replace(/\s+/g, "")) {
      query = query.ilike("cartao_sus", `%${apenasNumeros}%`);
    } else {
      query = query.ilike("nome_completo", `%${consultaLimpa}%`);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Erro ao buscar pacientes:", error.message);
      throw new Error("Erro ao pesquisar paciente no banco.");
    }

    return data || [];
  },

  async salvarPaciente(dados, userId) {
    const nomeCompleto = (dados.nome_completo || "").trim();
    if (!nomeCompleto) {
      throw new Error("O nome completo do paciente é obrigatório.");
    }

    const payload = {
      nome_completo: nomeCompleto,
      nome_mae: (dados.nome_mae || "").trim() || null,
      cartao_sus: this.limparCartaoSus(dados.cartao_sus) || null,
      data_nascimento: dados.data_nascimento || null,
      sexo: dados.sexo || null,
      raca: dados.raca || null,
      escolaridade: dados.escolaridade || null,
      ocupacao_atual: (dados.ocupacao_atual || "").trim() || null,
      telefone: (dados.telefone || "").trim() || null,
      endereco: (dados.endereco || "").trim() || null,
      cidade: (dados.cidade || "Teresina").trim(),
      estado: (dados.estado || "PI").trim().toUpperCase(),
      renda_familiar: dados.renda_familiar || null,
      procedencia: dados.procedencia || null,
      situacao_conjugal: dados.situacao_conjugal || null,
      observacoes_gerais: (dados.observacoes_gerais || "").trim() || null
    };

    let resultado;

    if (dados.id) {
      const { data, error } = await window.sb
        .from(TABELAS_DB.pacientes)
        .update(payload)
        .eq("id", dados.id)
        .select()
        .single();

      if (error) {
        console.error("Erro ao atualizar paciente:", error.message);
        throw new Error("Não foi possível atualizar os dados do paciente.");
      }
      resultado = data;
    } else {
      payload.criado_por = userId || null;

      const { data, error } = await window.sb
        .from(TABELAS_DB.pacientes)
        .insert(payload)
        .select()
        .single();

      if (error) {
        console.error("Erro ao cadastrar paciente:", error.message);
        throw new Error("Não foi possível cadastrar o paciente.");
      }
      resultado = data;
    }

    this.selecionarPaciente(resultado);
    return resultado;
  },

  selecionarPaciente(paciente) {
    this.pacienteSelecionado = paciente;

    const camposPaciente = [
      "id",
      "nome_completo",
      "nome_mae",
      "cartao_sus",
      "data_nascimento",
      "sexo",
      "raca",
      "escolaridade",
      "ocupacao_atual",
      "telefone",
      "endereco",
      "cidade",
      "estado",
      "renda_familiar",
      "procedencia",
      "situacao_conjugal",
      "observacoes_gerais"
    ];

    camposPaciente.forEach((campo) => {
      document.querySelectorAll(`[data-paciente-campo="${campo}"]`).forEach((el) => {
        el.value = paciente && paciente[campo] != null ? paciente[campo] : "";
      });
    });

    const resumo = document.getElementById("paciente-selecionado-resumo");
    if (resumo && paciente) {
      resumo.textContent = `Paciente selecionado: ${paciente.nome_completo} — SUS: ${paciente.cartao_sus || "Não informado"}`;
    }
  },

  novoPaciente() {
    this.selecionarPaciente({
      cidade: "Teresina",
      estado: "PI"
    });
    this.pacienteSelecionado = null;
    const resumo = document.getElementById("paciente-selecionado-resumo");
    if (resumo) {
      resumo.textContent = "Novo cadastro de paciente (ainda não salvo)";
    }
  }
};

window.PacientesService = PacientesService;
