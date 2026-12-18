/* Verifica versão pública sem dados pessoais, sem recarregar formulários automaticamente. */
(function () {
  "use strict";
  const script = document.currentScript;
  const local = script && script.dataset.versao;
  if (!local) return;
  const url = new URL("../versao.json", script.src);
  const chave = "curativo-azul:versao-lida";
  const section = document.createElement("section");
  section.className = "ca-atualizacao no-print";
  section.hidden = true;
  section.setAttribute("aria-label", "Atualização do Curativo Azul");
  const texto = document.createElement("div");
  texto.className = "ca-atualizacao-texto";
  texto.setAttribute("role", "status");
  texto.setAttribute("aria-live", "polite");
  const titulo = document.createElement("strong");
  const detalhe = document.createElement("p");
  texto.append(titulo, detalhe);
  const acoes = document.createElement("div");
  acoes.className = "ca-atualizacao-acoes";
  const acao = document.createElement("button");
  acao.type = "button";
  const depois = document.createElement("button");
  depois.type = "button";
  depois.className = "ca-secundario";
  depois.textContent = "Depois";
  acoes.append(acao, depois);
  section.append(texto, acoes);
  const header = document.querySelector("header.topbar");
  if (header) header.after(section); else document.body.prepend(section);
  let lida = null, adiada = null, release = null, consultando = false;
  try { lida = localStorage.getItem(chave); } catch (_) { /* Navegação privada. */ }
  function valida(v) {
    return v && typeof v.versao === "string" && /^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(v.versao)
      && typeof v.titulo === "string" && typeof v.mensagem === "string";
  }
  function compare(a,b) {
    const aa=a.split(".").map(Number), bb=b.split(".").map(Number);
    for(let i=0;i<4;i++) if(aa[i]!==bb[i]) return aa[i]-bb[i];
    return 0;
  }
  function render(v) {
    if (!valida(v) || compare(v.versao,local)<0) return;
    release = v;
    const nova = compare(v.versao, local)>0;
    if (nova && adiada === v.versao || !nova && lida === v.versao) { section.hidden = true; return; }
    titulo.textContent = nova ? "Nova atualização disponível!" : v.titulo;
    detalhe.textContent = v.mensagem + (nova ? " Salve o atendimento ou formulário antes de atualizar." : "");
    acao.textContent = nova ? "Atualizar agora" : "Entendi";
    depois.hidden = !nova;
    section.hidden = false;
  }
  acao.addEventListener("click", function () {
    if (!release) return;
    if (compare(release.versao, local)>0) {
      if (!window.confirm("Já salvou os dados que estava preenchendo? A página será recarregada.")) return;
      const destino = new URL(location.href);
      destino.searchParams.set("versao", release.versao);
      location.replace(destino.href);
      return;
    }
    lida = release.versao;
    try { localStorage.setItem(chave,lida); } catch (_) {}
    section.hidden = true;
  });
  depois.addEventListener("click", function () {
    if (release) adiada = release.versao;
    section.hidden = true;
  });
  async function verificar() {
    if (consultando || document.visibilityState === "hidden") return;
    consultando = true;
    try {
      const resposta = await fetch(url, {cache:"no-store", credentials:"same-origin"});
      if (resposta.ok) render(await resposta.json());
    } catch (_) { /* Sem rede: não interfere no uso do aplicativo. */ }
    finally { consultando = false; }
  }
  window.addEventListener("focus", verificar);
  window.addEventListener("online", verificar);
  document.addEventListener("visibilitychange", verificar);
  window.setInterval(verificar, 120000);
  verificar();
})();
