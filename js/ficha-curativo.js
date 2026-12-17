// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/ficha-curativo.js
// Lógica da "Ficha de Avaliação e Faturamento de Curativo"
// ============================================================================

const FichaCurativoService = {
  fichaAtualId: null,
  colunasMensuracao: ["local", "c", "l", "p", "area", "t", "i", "m", "b", "perilesao", "cobertura"],

  coletarMensuracao(numeroFerida) {
    const obj = {};
    this.colunasMensuracao.forEach((col) => {
      const el = document.getElementById(`mens-f${numeroFerida}-${col}`);
      obj[col] = el ? el.value.trim() : "";
    });
    return obj;
  },

  preencherMensuracao(numeroFerida, dadosObj) {
    const dados = dadosObj && typeof dadosObj === "object" ? dadosObj : {};
    this.colunasMensuracao.forEach((col) => {
      const el = document.getElementById(`mens-f${numeroFerida}-${col}`);
      if (el) el.value = dados[col] != null ? dados[col] : "";
    });
  },

  coletarMapaInputs(prefixo) {
    const resultado = {};
    document.querySelectorAll(`[data-${prefixo}-chave]`).forEach((el) => {
      const chave = el.getAttribute(`data-${prefixo}-chave`);
      if (el.type === "checkbox") {
        resultado[chave] = el.checked;
      } else {
        resultado[chave] = el.value.trim();
      }
    });
    return resultado;
  },

  preencherMapaInputs(prefixo, mapa) {
    const dados = mapa && typeof mapa === "object" ? mapa : {};
    document.querySelectorAll(`[data-${prefixo}-chave]`).forEach((el) => {
      const chave = el.getAttribute(`data-${prefixo}-chave`);
      if (!(chave in dados)) {
        if (el.type === "checkbox") el.checked = false;
        else el.value = "";
        return;
      }
      if (el.type === "checkbox") {
        el.checked = Boolean(dados[chave]);
      } else {
        el.value = dados[chave] != null ? dados[chave] : "";
      }
    });
  },

  coletarDadosFormulario(pacienteId, profissionalId, perfilProfissional) {
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? el.value : "";
    };

    return {
      id: this.fichaAtualId || undefined,
      paciente_id: pacienteId,
      profissional_id: profissionalId,
      procedimento: getVal("cur-procedimento").trim() || "04.01.01.001-5 Curativo grau II com ou sem desbridamento",
      data_atendimento: getVal("cur-data-atendimento") || dataLocal(),
      ...(window.HGV_FOTOS_ATIVADAS===true?{hora_atendimento:getVal("cur-hora-atendimento")||null}:{}),
      tipo_ferida: getVal("cur-tipo-ferida").trim() || null,
      estagio: getVal("cur-estagio").trim() || null,

      materiais_consumo: this.coletarMapaInputs("material"),
      coberturas_utilizadas: this.coletarMapaInputs("cobertura"),

      mensuracao_ferida_01: this.coletarMensuracao("01"),
      mensuracao_ferida_02: this.coletarMensuracao("02"),
      mensuracao_ferida_03: this.coletarMensuracao("03"),

      avaliacao_enfermagem: getVal("cur-avaliacao-enfermagem").trim() || null,
      profissional_nome: getVal("cur-profissional-nome").trim() || (perfilProfissional && perfilProfissional.nome_completo) || null,
      profissional_coren: getVal("cur-profissional-coren").trim() || (perfilProfissional && perfilProfissional.coren) || null,
      assinatura_data_url: window.AssinaturaService ? window.AssinaturaService.obterImagem("cur") : null
    };
  },

  async salvarFicha(pacienteId, userId, perfilProfissional) {
    if (!pacienteId) {
      throw new Error("Selecione ou cadastre um paciente antes de salvar a Ficha de Curativo.");
    }

    if(this.pacienteAtualId && this.pacienteAtualId!==pacienteId) throw new Error("A ficha pertence a outro paciente. Selecione o cadastro correto.");
    const dados = this.coletarDadosFormulario(pacienteId, userId, perfilProfissional);
    let resposta;

    if (dados.id) {
      if (this.pacienteAtualId !== pacienteId || this.profissionalAtualId !== userId) throw new Error("Este registro pertence a outro paciente ou profissional. Inicie um novo atendimento.");
      const { id, ...atualizacao } = dados;
      const { data, error } = await window.sb
        .from(TABELAS_DB.curativo)
        .update(atualizacao)
        .eq("id", id)
        .eq("paciente_id", pacienteId)
        .eq("profissional_id", userId)
        .select()
        .single();

      if (error) {
        console.error("Erro ao atualizar ficha de curativo:", error.message);
        throw new Error("Não foi possível atualizar a Ficha de Avaliação e Faturamento de Curativo.");
      }
      resposta = data;
    } else {
      const { data, error } = await window.sb
        .from(TABELAS_DB.curativo)
        .insert(dados)
        .select()
        .single();

      if (error) {
        console.error("Erro ao salvar ficha de curativo:", error.message);
        throw new Error("Não foi possível salvar a Ficha de Avaliação e Faturamento de Curativo.");
      }
      resposta = data;
    }

    this.fichaAtualId = resposta.id;
    this.pacienteAtualId = resposta.paciente_id;
    this.profissionalAtualId = resposta.profissional_id;
    return resposta;
  },

  async carregarUltimaFichaDoPaciente(pacienteId) {
    this.limparFormulario(false);
    if (!pacienteId) return null;

    const { data, error } = await window.sb
      .from(TABELAS_DB.curativo)
      .select("*")
      .eq("paciente_id", pacienteId)
      .order("data_atendimento", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error("Não foi possível carregar a ficha de curativo.");
    }

    if (data) {
      this.preencherFormulario(data);
    }
    return data;
  },

  preencherFormulario(ficha) {
    this.limparFormulario(false);
    this.fichaAtualId = ficha.id || null;
    this.pacienteAtualId = ficha.paciente_id;
    this.profissionalAtualId = ficha.profissional_id;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val != null ? val : "";
    };

    setVal("cur-procedimento", ficha.procedimento);
    setVal("cur-data-atendimento", ficha.data_atendimento);
    setVal("cur-hora-atendimento", ficha.hora_atendimento?.slice(0,5));
    setVal("cur-tipo-ferida", ficha.tipo_ferida);
    setVal("cur-estagio", ficha.estagio);

    this.preencherMapaInputs("material", ficha.materiais_consumo);
    this.preencherMapaInputs("cobertura", ficha.coberturas_utilizadas);

    this.preencherMensuracao("01", ficha.mensuracao_ferida_01);
    this.preencherMensuracao("02", ficha.mensuracao_ferida_02);
    this.preencherMensuracao("03", ficha.mensuracao_ferida_03);

    setVal("cur-avaliacao-enfermagem", ficha.avaliacao_enfermagem);
    setVal("cur-profissional-nome", ficha.profissional_nome);
    setVal("cur-profissional-coren", ficha.profissional_coren);

    if (window.AssinaturaService) {
      window.AssinaturaService.carregarImagem("cur", ficha.assinatura_data_url || null);
    }
  },

  limparFormulario(manterAssinaturaPadrao = true) {
    this.fichaAtualId = null;
    this.pacienteAtualId = null;
    this.profissionalAtualId = null;
    const form = document.getElementById("form-ficha-curativo");
    if (form) {
      form.reset();
      form.querySelectorAll("input,select,textarea").forEach(el=>{
        if(el.type==="checkbox"||el.type==="radio")el.checked=false;
        else el.value="";
      });
    }

    const proc = document.getElementById("cur-procedimento");
    if (proc && !proc.value) {
      proc.value = "04.01.01.001-5 Curativo grau II com ou sem desbridamento";
    }

    const dataEl = document.getElementById("cur-data-atendimento");
    if (dataEl && !dataEl.value) {
      dataEl.value = dataLocal();
    }

    const hora=document.getElementById("cur-hora-atendimento");
    if(hora&&window.HGV_FOTOS_ATIVADAS===true)hora.value=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Fortaleza",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());

    if (window.PerfilProfissionalService && window.PerfilProfissionalService.perfilAtual) {
      window.PerfilProfissionalService.aplicarNaInterface(window.PerfilProfissionalService.perfilAtual);
    }

    if (window.AssinaturaService) {
      window.AssinaturaService.limpar("cur");
    }
  }
};

window.FichaCurativoService = FichaCurativoService;
