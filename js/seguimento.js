// Não grava dados clínicos no armazenamento do navegador.
window.Acompanhamento = (() => {
  const $ = id => document.getElementById(id);
  const criar = (tag, texto) => {
    const el = document.createElement(tag);
    el.textContent = texto;
    return el;
  };
  const br = data => data ? data.slice(0,10).split("-").reverse().join("/") : "Sem data";
  const dia = valor => new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Fortaleza"}).format(new Date(valor));
  let ativo = false, geracao = 0;
  const rascunhos = new Map();
  const chaves = {};
  function aposSalvar(tipo) {
    const chave = chaves[tipo]();
    return () => {
      if (rascunhos.get(tipo)?.chave === chave) rascunhos.delete(tipo);
    };
  }
  function invalidar() {
    geracao++;
    $("evolucao-dados").replaceChildren();
    $("agenda-lista").replaceChildren();
  }
  function encerrar() {
    rascunhos.clear();
    invalidar();
  }
  function rascunho(tipo, servico, ctx) {
    const form = $("form-ficha-"+tipo);
    const barra = criar("div","");
    barra.className = "seguimento no-print";
    const campos = [...form.querySelectorAll("input,select,textarea")].filter(el =>
      !el.readOnly && !["file","hidden","password"].includes(el.type) && !el.id.includes("profissional"));
    const chave = () => JSON.stringify([ctx.pc(), servico.cicloAtual, servico.fichaAtualId,
      servico.fichaAtualId ? servico.versaoFicha : null]);
    chaves[tipo] = chave;
    function acao(nome, executar) {
      const b = criar("button",nome);
      b.className = "btn btn-secundario";
      b.type = "button";
      b.onclick = () => {
        if (ctx.pc() && ctx.podeEditar(tipo) && !ctx.ocupado()) executar();
      };
      barra.append(b);
    }
    acao("Guardar rascunho", () => {
      if (rascunhos.has(tipo) && !confirm("Substituir o rascunho anterior deste tipo de ficha?")) return;
      rascunhos.set(tipo, {chave:chave(), valores:campos.map(el=>[el.value,el.checked,el.dataset.editadoManualmente])});
      ctx.alerta("Rascunho guardado nesta aba. Salve a ficha para registrar o atendimento.","aviso");
    });
    acao("Restaurar", () => {
      const r = rascunhos.get(tipo);
      if (r?.chave !== chave()) return ctx.alerta("Nenhum rascunho para este paciente, ciclo e versão da ficha.","aviso");
      if (!confirm("Substituir o preenchimento atual pelo rascunho?")) return;
      campos.forEach((el,i) => {
        const [valor,marcado,manual] = r.valores[i];
        el.value = valor;
        if (["checkbox","radio"].includes(el.type)) el.checked = marcado;
        if (manual) el.dataset.editadoManualmente = manual;
        else delete el.dataset.editadoManualmente;
      });
      ctx.fichaDirty[tipo] = true;
      ctx.atualizarEstado();
      ctx.alerta("Rascunho restaurado. Revise os campos antes de salvar.","aviso");
    });
    acao("Excluir rascunho", () => {
      if (rascunhos.get(tipo)?.chave === chave()) rascunhos.delete(tipo);
      ctx.alerta("Não há rascunho para esta ficha.","aviso");
    });
    barra.append(criar("small","Um rascunho por tipo de ficha, só nesta aba. Expira ao recarregar, sair ou salvar a ficha correspondente."));
    form.prepend(barra);
  }
  function numero(valor) {
    const v = String(valor ?? "").trim();
    if (!/^\d+(?:[.,]\d+)?$/.test(v)) return null;
    const n = Number(v.replace(",","."));
    return Number.isFinite(n) ? n : null;
  }
  function series(fichas, medida) {
    const grupos = new Map();
    for (const f of fichas) {
      for (const pos of ["01","02","03"]) {
        const m = f["mensuracao_ferida_"+pos];
        const local = String(m?.local || "").trim().toLocaleLowerCase("pt-BR");
        const valor = numero(m?.[medida]);
        if (!f.data_atendimento || !local || valor === null) continue;
        const chave = "Ciclo "+f.ciclo_atendimento+" · Ferida "+pos+" · "+local;
        if (!grupos.has(chave)) grupos.set(chave,[]);
        grupos.get(chave).push({data:f.data_atendimento,valor});
      }
    }
    return grupos;
  }
  function exibir(box, curativos, historicos, transicoes) {
    box.replaceChildren();
    const seletor = criar("select","");
    seletor.setAttribute("aria-label","Dimensão em centímetros");
    for (const [id,nome] of [["c","Comprimento"],["l","Largura"],["p","Profundidade"]])
      seletor.add(new Option(nome+" (cm)",id));
    const grafico = criar("div","");
    box.append(criar("h3","Comparação de medidas"),seletor,criar("p",
      "Confira se é a mesma lesão. Agrupamento por ciclo, número e local informado. Apenas medidas numéricas em cm com data e local."),grafico);
    seletor.onchange = () => {
      grafico.replaceChildren();
      for (const [nome,linhas] of series(curativos,seletor.value)) {
        grafico.append(criar("strong",nome));
        const max = linhas.reduce((n,r)=>Math.max(n,r.valor),0) || 1;
        for (const r of linhas) {
          const linha = criar("div",br(r.data));
          linha.className = "medida";
          const barra = document.createElement("meter");
          barra.max = max;
          barra.value = r.valor;
          barra.setAttribute("aria-label",nome+" em "+br(r.data));
          linha.append(barra,criar("span",r.valor.toLocaleString("pt-BR",{maximumSignificantDigits:15})+" cm"));
          grafico.append(linha);
        }
      }
      if (!grafico.children.length) grafico.textContent = "Sem medidas comparáveis para esta dimensão.";
    };
    seletor.onchange();
    const eventos = [
      ...curativos.map(f=>[f.data_atendimento,"Curativo"+(f.cicatrizacao_completa?" · Cicatrização completa registrada":""),f.ciclo_atendimento]),
      ...historicos.map(f=>[f.data_admissao,"Histórico",f.ciclo_atendimento]),
      ...transicoes.map(t=>[dia(t.registrado_em),t.tipo==="alta"?"Alta":t.reincidencia?"Readmissão com reincidência":"Readmissão sem reincidência",t.ciclo])
    ];
    box.append(criar("h3","Linha do tempo · "+eventos.length+" registros"));
    for (const [data,titulo,ciclo] of eventos.sort((a,b)=>(b[0]||"").localeCompare(a[0]||"")))
      box.append(criar("p",br(data)+" · "+titulo+" · Ciclo "+ciclo));
  }
  async function ler(tabela,colunas,id,token) {
    const registros = [];
    for (let i=0;token===geracao;i+=200) {
      const {data,error} = await window.sb.from(tabela).select(colunas).eq("paciente_id",id)
        .order("id").range(i,i+199);
      if (error) throw error;
      registros.push(...data);
      if (data.length<200) break;
    }
    return registros;
  }
  function iniciar(ctx) {
    for (const [tipo,s] of Object.entries(ctx.servicos)) rascunho(tipo,s,ctx);
    window.addEventListener("ca-paciente-alterado",invalidar);
    window.addEventListener("pagehide",encerrar);
    $("evolucao-ler").onclick = async () => {
      const id = ctx.pc(), box = $("evolucao-dados"), token = geracao;
      if (!id) { box.textContent="Selecione um paciente."; return; }
      box.textContent="Consultando…";
      try {
        const dados = await Promise.all([
          ler(TABELAS_DB.curativo,"data_atendimento,ciclo_atendimento,mensuracao_ferida_01,mensuracao_ferida_02,mensuracao_ferida_03"+(ativo?",cicatrizacao_completa":""),id,token),
          ler(TABELAS_DB.historico,"data_admissao,ciclo_atendimento",id,token),
          ler("paciente_transicoes","tipo,ciclo,registrado_em,reincidencia",id,token)
        ]);
        if (token!==geracao || id!==ctx.pc()) return;
        dados[0].sort((a,b)=>(a.data_atendimento||"").localeCompare(b.data_atendimento||""));
        exibir(box,...dados);
      } catch {
        if(token===geracao) box.textContent="Não foi possível carregar a evolução.";
      }
    };
    $("agenda-atualizar").onclick = async () => {
      const box = $("agenda-lista"), token = geracao;
      box.textContent="Consultando…";
      try {
        const {data,error} = await window.sb.rpc("hgv_agenda");
        if (error) throw error;
        if (token!==geracao) return;
        const hoje = dia(Date.now());
        box.textContent = data.length ? "" : "Sem retornos agendados.";
        for (const r of data) {
          const b = criar("button",(r.dia<hoje?"Atrasado · ":r.dia===hoje?"Hoje · ":"")+br(r.dia)+" · "+r.nome+" · Nasc. "+br(r.nascimento));
          b.type="button";
          b.className="btn btn-secundario";
          b.onclick=()=>ctx.selecionar(r.id);
          box.append(b);
        }
      } catch {
        if(token===geracao) box.textContent="Não foi possível carregar a agenda.";
      }
    };
  }
  async function preparar() {
    try {
      const {error} = await window.sb.from(TABELAS_DB.curativo).select("retorno_em,cicatrizacao_completa",{head:true}).limit(1);
      ativo = !error;
    } catch { ativo=false; }
    $("agenda").hidden = $("seguimento-campos").hidden = !ativo;
  }
  return {iniciar,preparar,invalidar,encerrar,aposSalvar,series,get ativo(){return ativo;}};
})();
