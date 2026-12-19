/* Gera uma impressão estática, com os valores completos das fichas antigas. */
const ImpressaoService = {
  fichaAtiva:"historico",
  geracao:0,
  cancelarPendente(){
    this.geracao++;
    document.getElementById("documento-impressao")?.remove();
  },
  definirFichaAtiva(chave) {
    this.fichaAtiva=chave;
    document.querySelectorAll(".aba-btn").forEach(btn=>{
      const ativo=btn.dataset.ficha===chave;
      btn.classList.toggle("ativa",ativo);btn.setAttribute("aria-selected",String(ativo));
    });
    document.querySelectorAll(".ficha-painel").forEach(p=>p.classList.toggle("ativa",p.dataset.fichaPainel===chave));
  },
  clonarPreenchido(origem) {
    const copia=origem.cloneNode(true);
    // Valores atuais não são necessariamente iguais aos atributos HTML.
    const originais=origem.querySelectorAll("input,select,textarea");
    const campos=copia.querySelectorAll("input,select,textarea");
    campos.forEach((el,i)=>{
      const original=originais[i];
      if(original.type==="hidden"){el.remove();return;}
      const span=document.createElement("span");
      span.className="valor-impresso"+(original.tagName==="TEXTAREA"?" valor-multilinha":"");
      if(original.type==="checkbox"||original.type==="radio"){
        span.className="marca-impresso";span.textContent=original.checked?"☑":"☐";
      }else if(original.tagName==="SELECT"){
        span.textContent=original.value?original.selectedOptions[0]?.textContent||original.value:"—";
      }else if(original.type==="date"&&original.value){
        span.textContent=original.value.split("-").reverse().join("/");
      }else span.textContent=original.value||"—";
      el.replaceWith(span);
    });
    copia.querySelectorAll(".no-print,button,canvas,.oculto,[hidden],#resultado-cadastro,.muted").forEach(el=>el.remove());
    copia.querySelectorAll("[id]").forEach(el=>el.removeAttribute("id"));
    copia.removeAttribute("id");copia.removeAttribute("hidden");
    copia.classList.remove("ficha-painel","ativa","card");
    return copia;
  },
  elemento(tag, classe, texto) {
    const el=document.createElement(tag);if(classe)el.className=classe;if(texto!=null)el.textContent=texto;return el;
  },
  // Cada linha da tabela original passa a ser uma coluna de mensuração.
  // O texto vem exclusivamente dos campos já preenchidos da ficha.
  mensuracoesEmColunas(secao) {
    if(!secao)return;
    const tabela=secao.querySelector("table");if(!tabela)return;
    const cabecalhos=[...tabela.querySelectorAll("thead th")].map(th=>th.textContent.trim());
    const linhas=[...tabela.querySelectorAll("tbody tr")];if(cabecalhos.length<2||!linhas.length)return;
    const grade=this.elemento("div","mensuracoes-colunas");
    for(const linha of linhas){
      const celulas=[...linha.querySelectorAll("td")];if(celulas.length!==cabecalhos.length)return;
      const card=this.elemento("section","mensuracao-coluna");
      card.append(this.elemento("h4",null,celulas[0].textContent.trim()));
      const campos=this.elemento("div","mensuracao-campos");
      for(let i=1;i<cabecalhos.length;i++){
        const compacto=i>=2&&i<=5;
        const campo=this.elemento("div",compacto?"mensuracao-item compacto":"mensuracao-item");
        campo.append(this.elemento("span","mensuracao-label",cabecalhos[i]),this.elemento("span","mensuracao-valor",celulas[i].textContent.trim()||"—"));
        campos.append(campo);
      }
      card.append(campos);grade.append(card);
    }
    const host=tabela.parentElement;host.replaceWith(grade);
  },
  mapaAnatomico() {
    const figure=this.elemento("figure","mapa-anatomico-impresso");
    const img=this.elemento("img");img.src="assets/mapa-anatomico-curativo.svg";img.alt="Vista anterior e posterior do corpo, dorso e planta dos pés direito e esquerdo";img.width=720;img.height=242;
    figure.append(img,this.elemento("figcaption",null,"Localização anatômica — D: direito · E: esquerdo. Marcação manual."));
    return figure;
  },
  prepararDocumento(chave) {
    const curto=chave==="curativo"?"cur":"hist";
    // A assinatura é exclusivamente manual no documento impresso.
    const ficha=document.querySelector('[data-ficha-painel="'+chave+'"]');
    const id=document.getElementById("identificacao-paciente");
    if(!ficha||!id) throw new Error("Ficha não encontrada.");
    this.cancelarPendente();
    const raiz=this.elemento("article","hgv-impresso "+(chave==="historico"?"hgv-historico":"hgv-curativo"));raiz.id="documento-impressao";
    const header=this.elemento("header","timbre");
    const logo=this.elemento("img","marca-governo");logo.src="assets/logotipo-governo-piaui.webp";logo.alt="Governo do Piauí";logo.width=1000;logo.height=603;
    const hospital=this.elemento("img","marca-hgv");hospital.src="assets/logotipo-hgv.webp";hospital.alt="Hospital Getúlio Vargas";hospital.width=611;hospital.height=650;
    const nomes=this.elemento("div");
    for(const [tag,label] of [["strong","GOVERNO DO ESTADO DO PIAUÍ"],["span","Secretaria de Estado da Saúde · SESAPI"],["span","Hospital Getúlio Vargas · Ambulatório Azul"],["span","Serviço de Estomaterapia"]]) nomes.append(this.elemento(tag,null,label));
    header.append(logo,nomes,hospital);raiz.append(header);
    const titulo=this.elemento("h1","titulo-impresso",ficha.querySelector(".card-titulo").textContent);raiz.append(titulo);
    if(document.body.dataset.demonstracao==="true")raiz.append(this.elemento("p","aviso-demonstracao","MODELO COM DADOS FICTÍCIOS — SEM VALOR CLÍNICO"));
    const identificacao=this.clonarPreenchido(id);identificacao.classList.add("identificacao-impressa");
    const idTitulo=identificacao.querySelector(".card-titulo");if(idTitulo)idTitulo.textContent="Identificação do paciente";
    const conteudo=this.clonarPreenchido(ficha);conteudo.querySelector(".card-titulo")?.remove();
    const secoes=[...conteudo.querySelectorAll(".secao-ficha")];
    const porTitulo=(texto)=>secoes.find(s=>s.querySelector("h3")?.textContent.trim().startsWith(texto));
    const assinaturaProf=secoes.find(s=>s.querySelector(".box-assinatura"));
    assinaturaProf?.querySelectorAll(".box-assinatura img, .box-assinatura canvas").forEach(el=>el.remove());
    if(chave==="historico"){
      const colunas=this.elemento("div","historico-colunas"),esq=this.elemento("div","historico-coluna"),dir=this.elemento("div","historico-coluna");
      esq.append(identificacao);
      for(const s of secoes){
        if(s===assinaturaProf)continue;
        const tituloSecao=s.querySelector("h3")?.textContent.trim()||"";
        if(tituloSecao.startsWith("Avaliação da Ferida")){s.querySelector("h3")?.after(this.mapaAnatomico());dir.append(s);}
        else if(tituloSecao.startsWith("História da Ferida"))dir.append(s);
        else esq.append(s);
      }
      colunas.append(esq,dir);raiz.append(colunas);
      // Evita uma grade de duas colunas extremamente longa; permite fluxo natural.
      const valores=[...raiz.querySelectorAll(".valor-impresso")].map(v=>v.textContent.trim());
      if(valores.some(v=>v.length>360)||valores.join("").length>2300)raiz.classList.add("historico-longo");
    }else{
      raiz.append(identificacao);
      this.mensuracoesEmColunas(porTitulo("Mensuração das Feridas"));
      for(const s of secoes)if(s!==assinaturaProf)raiz.append(s);
      // O relato de enfermagem precisa da largura total, como na ficha física.
      const avaliacao=assinaturaProf?.querySelector(".campo.col-12");
      if(avaliacao){
        const secao=this.elemento("section","secao-ficha avaliacao-impressa");
        const grid=this.elemento("div","grid");
        grid.append(avaliacao);
        secao.append(this.elemento("h3",null,"Avaliação de Enfermagem"),grid);
        raiz.append(secao);
      }
      const h=assinaturaProf?.querySelector("h3");if(h)h.textContent="Assinatura do profissional";
    }
    const rodape=this.elemento("div","assinaturas-impresso");
    if(assinaturaProf)rodape.append(assinaturaProf);
    const assinatura=this.elemento("section","assinatura-paciente");
    assinatura.append(this.elemento("div","linha-paciente"),this.elemento("p",null,"Assinatura do paciente ou responsável"),this.elemento("p",null,"Data: ____ / ____ / ______"));
    rodape.append(assinatura);raiz.append(rodape);
    document.body.append(raiz);return raiz;
  },
  prepararEImprimir(chave=this.fichaAtiva) {
    this.definirFichaAtiva(chave);
    const raiz=this.prepararDocumento(chave);
    const geracao=this.geracao;
    const print=()=>{if(this.geracao===geracao&&raiz.isConnected)window.print();};
    const imgs=[...raiz.querySelectorAll("img")].filter(img=>!img.complete);
    if(!imgs.length){print();return;}
    // Espera tanto o timbre quanto o mapa vetorial; não abre impressão sem o carregamento.
    Promise.all(imgs.map(img=>new Promise(resolve=>{
      const done=()=>resolve();img.addEventListener("load",done,{once:true});img.addEventListener("error",done,{once:true});
      if(img.complete)done();
    }))).then(print);

  }
};
window.addEventListener("afterprint",()=>document.getElementById("documento-impressao")?.remove());
window.ImpressaoService=ImpressaoService;
