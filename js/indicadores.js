window.Indicadores = (() => {
  const campo = id => document.getElementById("indicadores-"+id);
  const mes = campo("mes"), csv = campo("csv"), status = campo("status");
  const resumo = campo("resumo"), lista = campo("lista");
  let versao = 0, exportacao = null;
  mes.value = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Fortaleza"}).format(new Date()).slice(0,7);
  function limpar() {
    versao++;
    resumo.replaceChildren();
    lista.replaceChildren();
    status.textContent = "";
    csv.hidden = true;
    exportacao = null;
  }
  function incluir(pai,tag,valor) {
    const item = document.createElement(tag);
    item.textContent = valor;
    pai.append(item);
    return item;
  }
  function total(titulo,valor) {
    const cartao = incluir(resumo,"div",titulo);
    cartao.className = "seguimento";
    incluir(cartao,"b",valor ?? "Sem dados");
  }
  function exibir(r) {
    total("Em acompanhamento hoje",r.ativos);
    total("Pacientes no mês",r.pacientes);
    total("Fichas registradas",r.fichas);
    total("Altas",r.altas);
    total("Readmissões",r.readmissoes);
    total("Com reincidência",r.readmissoes ? r.reincidencias+" de "+r.readmissoes+" ("+
      (r.reincidencias/r.readmissoes).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})+")" : null);
    total("Ciclos com cicatrização",r.ciclos);
    total("Dias até confirmação (média)",r.dias?.toLocaleString("pt-BR"));
    for (const [titulo,dados] of [["Pacientes por município atual",r.municipios],["Fichas por profissional",r.equipe]]) {
      incluir(lista,"h3",titulo);
      for (const linha of dados || []) incluir(lista,"p",linha.rotulo+" · "+linha.total);
      if (!dados?.length) incluir(lista,"p","Sem registros no mês.");
    }
  }
  function gerarCSV(periodo,r) {
    if (!/^\d{4}-\d{2}$/.test(periodo) || !Number.isSafeInteger(r.pacientes) ||
        r.pacientes<10 || !Number.isSafeInteger(r.fichas) || r.fichas<r.pacientes) return null;
    return "Mes;Pacientes;Fichas\r\n"+[periodo,r.pacientes,r.fichas].join(";")+"\r\n";
  }
  mes.oninput = limpar;
  campo("form").onsubmit = async e => {
    e.preventDefault();
    limpar();
    const token = versao, periodo = mes.value;
    status.textContent = "Consultando…";
    try {
      const {data,error} = await window.sb.rpc("hgv_indicadores",{p_mes:periodo+"-01"});
      if (token!==versao) return;
      if (error || !data) throw error;
      exibir(data);
      exportacao = gerarCSV(periodo,data);
      csv.hidden = !exportacao;
      status.textContent = periodo.split("-").reverse().join("/")+(exportacao?"":" · CSV indisponível para grupos pequenos.");
    } catch {
      if (token===versao) {
        limpar();
        status.textContent="Consulta indisponível. Confira a permissão de enfermagem, a conexão e a migração 17.";
      }
    }
  };
  csv.onclick = () => {
    if (!exportacao) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff",exportacao],{type:"text/csv;charset=utf-8"}));
    link.download = "totais-"+mes.value+".csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  window.addEventListener("pagehide",limpar);
  return {limpar,gerarCSV};
})();
