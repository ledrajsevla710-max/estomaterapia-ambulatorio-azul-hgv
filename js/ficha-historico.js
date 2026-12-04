// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/ficha-historico.js
// Lógica da ficha "Histórico de Enfermagem para Pacientes com Feridas"
// ============================================================================

const FichaHistoricoService = {
  fichaAtualId: null,

  coletarValoresMarcados(seletor) {
    return Array.from(document.querySelectorAll(`${seletor}:checked`)).map((el) => el.value);
  },

  marcarValores(seletor, valores) {
    const lista = Array.isArray(valores) ? valores : [];
    document.querySelectorAll(seletor).forEach((el) => {
      el.checked = lista.includes(el.value);
    });
  },

  calcularImc(peso, altura) {
    const p = parseFloat(peso);
    const a = parseFloat(altura);
    if (!p || !a || a <= 0) {
      return { imc: null, classificacao: "" };
    }
    const imc = Number((p / (a * a)).toFixed(2));
    let classificacao = "Eutrófico / Adequado";
    if (imc < 18.5) classificacao = "Baixo peso";
    else if (imc >= 25 && imc < 30) classificacao = "Sobrepeso";
    else if (imc >= 30) classificacao = "Obesidade";
    return { imc, classificacao };
  },

  atualizarImcNaTela() {
    const pesoEl = document.getElementById("hist-peso");
    const alturaEl = document.getElementById("hist-altura");
    const imcEl = document.getElementById("hist-imc");
    const classEl = document.getElementById("hist-classificacao-imc");
    if (!pesoEl || !alturaEl || !imcEl) return;

    const { imc, classificacao } = this.calcularImc(pesoEl.value, alturaEl.value);
    imcEl.value = imc !== null ? imc : "";
    if (classEl && !classEl.dataset.editadoManualmente) {
      classEl.value = classificacao;
    }
  },

  coletarDadosFormulario(pacienteId, profissionalId, perfilProfissional) {
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? el.value : "";
    };
    const getBool = (id) => {
      const el = document.getElementById(id);
      return el ? Boolean(el.checked) : false;
    };

    const pesoNum = parseFloat(getVal("hist-peso"));
    const alturaNum = parseFloat(getVal("hist-altura"));
    const imcNum = parseFloat(getVal("hist-imc"));
    const numFeridas = parseInt(getVal("hist-numero-feridas"), 10);

    return {
      id: this.fichaAtualId || undefined,
      paciente_id: pacienteId,
      profissional_id: profissionalId,
      data_admissao: getVal("hist-data-admissao") || new Date().toISOString().slice(0, 10),
      hora_admissao: getVal("hist-hora-admissao") || null,

      estado_mental: getVal("hist-estado-mental") || null,
      doencas_preexistentes: this.coletarValoresMarcados('input[name="hist_doencas"]'),
      outras_doencas: getVal("hist-outras-doencas").trim() || null,
      medicacoes_uso: getBool("hist-medicacoes-uso"),
      medicacoes_descricao: getVal("hist-medicacoes-descricao").trim() || null,
      alergia: getBool("hist-alergia"),
      alergia_descricao: getVal("hist-alergia-descricao").trim() || null,
      drogas: this.coletarValoresMarcados('input[name="hist_drogas"]'),
      estado_nutricional: getVal("hist-estado-nutricional") || null,
      hidratacao: getVal("hist-hidratacao") || null,
      higiene: getVal("hist-higiene") || null,
      mobilidade: getVal("hist-mobilidade") || null,
      plegia_deficit_motor: getBool("hist-plegia"),
      plegia_descricao: getVal("hist-plegia-descricao").trim() || null,
      incontinencia: this.coletarValoresMarcados('input[name="hist_incontinencia"]'),
      edema_mmii: getBool("hist-edema-mmii"),
      edema_descricao: getVal("hist-edema-descricao").trim() || null,
      antecedentes_familiares: getVal("hist-antecedentes-familiares").trim() || null,

      peso: Number.isNaN(pesoNum) ? null : pesoNum,
      altura: Number.isNaN(alturaNum) ? null : alturaNum,
      imc: Number.isNaN(imcNum) ? null : imcNum,
      classificacao_imc: getVal("hist-classificacao-imc").trim() || null,
      pa: getVal("hist-pa").trim() || null,
      fc: getVal("hist-fc").trim() || null,
      fr: getVal("hist-fr").trim() || null,
      temperatura: getVal("hist-temperatura").trim() || null,
      glicemia_capilar: getVal("hist-glicemia").trim() || null,
      exames_anteriores: getVal("hist-exames-anteriores").trim() || null,
      exames_solicitados: getVal("hist-exames-solicitados").trim() || null,

      perilesao_preservada: getVal("hist-perilesao-preservada") === ""
        ? null
        : getVal("hist-perilesao-preservada") === "sim",
      perilesao_detalhes: getVal("hist-perilesao-detalhes").trim() || null,
      dor: getVal("hist-dor") || null,
      tecido: this.coletarValoresMarcados('input[name="hist_tecido"]'),
      infeccao: getVal("hist-infeccao") || null,
      bordas: getVal("hist-bordas").trim() || null,
      perilesao_avaliacao: getVal("hist-perilesao-avaliacao").trim() || null,
      cultura: getBool("hist-cultura"),

      desbridamento_anterior: getBool("hist-desbridamento-anterior"),
      tratamento_anterior: getVal("hist-tratamento-anterior").trim() || null,
      realizado_por: getVal("hist-realizado-por") || null,
      tempo_tratamento_anterior: getVal("hist-tempo-trat-anterior").trim() || null,
      frequencia_anterior: getVal("hist-freq-anterior") || null,
      tratamento_atual: getVal("hist-tratamento-atual").trim() || null,
      frequencia_atual: getVal("hist-freq-atual") || null,
      tempo_ferida: getVal("hist-tempo-ferida").trim() || null,
      numero_feridas: Number.isNaN(numFeridas) ? 1 : numFeridas,
      recebe_material_esf: getBool("hist-recebe-material-esf"),
      localizacao_ferida: this.coletarValoresMarcados('input[name="hist_localizacao"]'),
      etiologia_ferida: this.coletarValoresMarcados('input[name="hist_etiologia"]'),
      observacoes: getVal("hist-observacoes").trim() || null,

      profissional_nome: getVal("hist-profissional-nome").trim() || (perfilProfissional && perfilProfissional.nome_completo) || null,
      profissional_coren: getVal("hist-profissional-coren").trim() || (perfilProfissional && perfilProfissional.coren) || null,
      assinatura_data_url: window.AssinaturaService ? window.AssinaturaService.obterImagem("hist") : null
    };
  },

  async salvarFicha(pacienteId, userId, perfilProfissional) {
    if (!pacienteId) {
      throw new Error("Selecione ou cadastre um paciente antes de salvar o Histórico de Enfermagem.");
    }

    const dados = this.coletarDadosFormulario(pacienteId, userId, perfilProfissional);
    let resposta;

    if (dados.id) {
      const { id, ...atualizacao } = dados;
      const { data, error } = await window.sb
        .from(TABELAS_DB.historico)
        .update(atualizacao)
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error("Erro ao atualizar histórico:", error.message);
        throw new Error("Não foi possível atualizar o Histórico de Enfermagem.");
