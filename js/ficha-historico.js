// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/ficha-historico.js
// Lógica da ficha "Histórico de Enfermagem para Pacientes com Feridas"
// ============================================================================

const FichaHistoricoService = {
  fichaAtualId: null,
  cicloAtual: 1,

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
      data_admissao: getVal("hist-data-admissao") || dataLocal(),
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
      numero_feridas: Number.isNaN(numFeridas) ? null : numFeridas,
      recebe_material_esf: getBool("hist-recebe-material-esf"),
      localizacao_ferida: this.coletarValoresMarcados('input[name="hist_localizacao"]'),
      etiologia_ferida: this.coletarValoresMarcados('input[name="hist_etiologia"]'),
      observacoes: getVal("hist-observacoes").trim() || null,

      profissional_nome: getVal("hist-profissional-nome").trim() || (perfilProfissional && perfilProfissional.nome_completo) || null,
      profissional_coren: getVal("hist-profissional-coren").trim() || (perfilProfissional && perfilProfissional.coren) || null
    };
  },

  async salvarFicha(pacienteId, userId, perfilProfissional) {
    if (!pacienteId) {
      throw new Error("Selecione ou cadastre um paciente antes de salvar o Histórico de Enfermagem.");
    }

    if(this.pacienteAtualId && this.pacienteAtualId!==pacienteId) throw new Error("A ficha pertence a outro paciente. Selecione o cadastro correto.");
    const dados = this.coletarDadosFormulario(pacienteId, userId, perfilProfissional);
    dados.ciclo_atendimento=this.cicloAtual || 1;
    let resposta;

    if (dados.id) {
      if (this.pacienteAtualId !== pacienteId || this.profissionalAtualId !== userId) throw new Error("Este registro pertence a outro paciente ou profissional. Inicie um novo atendimento.");
      if (!this.versaoFicha) throw Error("Reabra a ficha antes de editar.");
      const { id, ...atualizacao } = dados;
      const { data, error } = await window.sb
        .from(TABELAS_DB.historico)
        .update(atualizacao)
        .eq("id", id)
        .eq("paciente_id", pacienteId)
        .eq("profissional_id", userId)
        .eq("updated_at", this.versaoFicha)
        .select()
        .single();

      if (error?.code === "PGRST116" || (!error && !data))
        throw Error("Ficha alterada ou indisponível. Suas mudanças não foram gravadas. Confira a ficha atualizada.");
      if (error) {
        console.error("Erro ao atualizar histórico:", error.message);
        throw new Error(error.code==="P0001"?"Atendimento encerrado ou desatualizado. Selecione o paciente novamente.":"Não foi possível atualizar o Histórico de Enfermagem.");
      }
      resposta = data;
    } else {
      const { id, ...novo } = dados;
      const { data, error } = await window.sb.from(TABELAS_DB.historico)
        .insert(novo).select().single();
      if (error) throw new Error(error.code==="P0001"?"Atendimento encerrado ou desatualizado. Selecione o paciente novamente.":"Não foi possível salvar o Histórico de Enfermagem.");
      resposta = data;
    }
    this.versaoFicha = resposta.updated_at;
    this.fichaAtualId = resposta.id;
    this.pacienteAtualId = resposta.paciente_id;
    this.profissionalAtualId = resposta.profissional_id;
    this.cicloAtual = resposta.ciclo_atendimento || 1;
    return resposta;
  },

  async carregarUltimoHistoricoDoPaciente(pacienteId) {
    if (!pacienteId) return null;
    const {data,error} = await window.sb.from(TABELAS_DB.historico).select("*")
      .eq("paciente_id", pacienteId).order("data_admissao",{ascending:false})
      .order("created_at",{ascending:false}).limit(1).maybeSingle();
    if (error) throw new Error("Não foi possível carregar o histórico.");
    if (data) this.preencherFormulario(data);
    else this.limparFormulario();
    return data;
  },

  preencherFormulario(ficha) {
    this.limparFormulario(false);
    this.versaoFicha = ficha.updated_at;
    this.fichaAtualId = ficha.id;
    this.pacienteAtualId = ficha.paciente_id;
    this.profissionalAtualId = ficha.profissional_id;
    this.cicloAtual = ficha.ciclo_atendimento || 1;
    const campos = {
      "data-admissao":"data_admissao", "hora-admissao":"hora_admissao",
      "estado-mental":"estado_mental", "outras-doencas":"outras_doencas",
      "medicacoes-uso":"medicacoes_uso", "medicacoes-descricao":"medicacoes_descricao",
      "alergia":"alergia", "alergia-descricao":"alergia_descricao",
      "estado-nutricional":"estado_nutricional","hidratacao":"hidratacao","higiene":"higiene","mobilidade":"mobilidade",
      "plegia":"plegia_deficit_motor","plegia-descricao":"plegia_descricao",
      "edema-mmii":"edema_mmii","edema-descricao":"edema_descricao","antecedentes-familiares":"antecedentes_familiares",
      "peso":"peso","altura":"altura","imc":"imc","classificacao-imc":"classificacao_imc",
      "pa":"pa","fc":"fc","fr":"fr","temperatura":"temperatura","glicemia":"glicemia_capilar",
      "exames-anteriores":"exames_anteriores","exames-solicitados":"exames_solicitados",
      "perilesao-preservada":"perilesao_preservada","perilesao-detalhes":"perilesao_detalhes",
      "dor":"dor","infeccao":"infeccao","bordas":"bordas","perilesao-avaliacao":"perilesao_avaliacao","cultura":"cultura",
      "desbridamento-anterior":"desbridamento_anterior","tratamento-anterior":"tratamento_anterior",
      "realizado-por":"realizado_por","tempo-trat-anterior":"tempo_tratamento_anterior",
      "freq-anterior":"frequencia_anterior","tratamento-atual":"tratamento_atual","freq-atual":"frequencia_atual",
      "tempo-ferida":"tempo_ferida","numero-feridas":"numero_feridas","recebe-material-esf":"recebe_material_esf",
      "observacoes":"observacoes","profissional-nome":"profissional_nome","profissional-coren":"profissional_coren"
    };
    Object.entries(campos).forEach(([id,chave])=>{
      const el=document.getElementById("hist-"+id);
      if (!el) return;
      const valor=ficha[chave];
      if(el.type==="checkbox") el.checked=valor===true;
      else if(chave==="perilesao_preservada") el.value=valor==null?"":valor?"sim":"nao";
      else el.value=valor??"";
    });
    const grupos={doencas:"doencas_preexistentes",drogas:"drogas",incontinencia:"incontinencia",
      tecido:"tecido",localizacao:"localizacao_ferida",etiologia:"etiologia_ferida"};
    for(const [nome,chave] of Object.entries(grupos)) this.marcarValores('input[name="hist_'+nome+'"]',ficha[chave]);
    window.AssinaturaService?.carregarImagem("hist",ficha.assinatura_data_url || null);
  },

  limparFormulario() {
    this.fichaAtualId=null; this.pacienteAtualId=null; this.profissionalAtualId=null; this.cicloAtual=1;
    const form=document.getElementById("form-ficha-historico");
    form?.reset();
    form?.querySelectorAll("input,select,textarea").forEach(el=>{
      if(el.type==="checkbox"||el.type==="radio")el.checked=false;
      else el.value="";
    });
    const data=document.getElementById("hist-data-admissao");
    if(data) data.value=dataLocal();
    const cls=document.getElementById("hist-classificacao-imc"); 
    if(cls) delete cls.dataset.editadoManualmente;
    const perfil=window.PerfilProfissionalService?.perfilAtual;
    if(perfil) window.PerfilProfissionalService.aplicarNaInterface(perfil);
    window.AssinaturaService?.limpar("hist");
  }
};
window.FichaHistoricoService=FichaHistoricoService;

