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

  async listarPacientes(termo="", pagina=0, tamanho=20) {
    const consulta=termo.trim();
    let query=window.sb.from(TABELAS_DB.pacientes)
      .select("id,nome_completo,cartao_sus,data_nascimento,situacao_atendimento,ciclo_atendimento,reincidencias",{count:"exact"})
      .order("nome_completo",{ascending:true}).order("id")
      .range(pagina*tamanho,(pagina+1)*tamanho-1);
    const numeros=this.limparCartaoSus(consulta);
    if(consulta && numeros.length>=4 && /^[0-9.\s-]+$/.test(consulta))
      query=query.ilike("cartao_sus","%"+numeros+"%");
    else if(consulta) query=query.ilike("nome_completo","%"+consulta.replace(/[\\%_]/g,"\\$&")+"%");
    const {data,error,count}=await query;
    if(error) throw new Error("Não foi possível consultar o catálogo. Verifique a conexão e seu acesso.");
    return {pacientes:data||[],total:count??0};
  },

  async buscarPacientes(termo) {
    return (await this.listarPacientes(termo)).pacientes;
  },

  async obterPaciente(id) {
    const {data,error}=await window.sb.from(TABELAS_DB.pacientes).select("*").eq("id",id).single();
    if(error||!data) throw new Error("Paciente não disponível.");
    return data;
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
      cidade: (dados.cidade || "").trim() || null,
      estado: (dados.estado || "").trim().toUpperCase() || null,
      renda_familiar: dados.renda_familiar || null,
      procedencia: dados.procedencia || null,
      situacao_conjugal: dados.situacao_conjugal || null,
      observacoes_gerais: (dados.observacoes_gerais || "").trim() || null
    };

    // Um campo ausente não significa que o usuário o apagou.
    if (dados.id) {
      if (this.pacienteSelecionado?.id !== dados.id || !this.pacienteSelecionado.updated_at)
        throw Error("Reabra o cadastro antes de editar.");
      for (const campo of Object.keys(payload))
        if (!Object.hasOwn(dados, campo)) delete payload[campo];
    }
    if(payload.cartao_sus) {
      let q=window.sb.from(TABELAS_DB.pacientes).select("id").eq("cartao_sus",payload.cartao_sus);
      if(dados.id) q=q.neq("id",dados.id);
      const {data,error}=await q.limit(1);
      if(error) throw new Error("Não foi possível verificar duplicidade do Cartão SUS.");
      if(data?.length) throw new Error("Este Cartão SUS já está cadastrado. Pesquise e selecione o paciente existente.");
    }
    let resultado;

    if (dados.id) {
      const { data, error } = await window.sb
        .from(TABELAS_DB.pacientes)
        .update(payload)
        .eq("id", dados.id)
        .eq("updated_at", this.pacienteSelecionado.updated_at)
        .select()
        .single();

      if (error?.code === "PGRST116" || (!error && !data))
        throw Error("Cadastro alterado ou indisponível. Suas mudanças não foram gravadas. Confira o cadastro atualizado.");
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
        throw new Error(error.code==="23505" ? "Cartão SUS já cadastrado. Selecione o registro existente." : "Não foi possível cadastrar o paciente.");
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
      cidade: "",
      estado: ""
    });
    this.pacienteSelecionado = null;
    const resumo = document.getElementById("paciente-selecionado-resumo");
    if (resumo) {
      resumo.textContent = "Novo cadastro de paciente (ainda não salvo)";
    }
  }
};

window.PacientesService = PacientesService;

