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
      span.className="valor-impresso";
      if(original.type==="checkbox"||original.type==="radio"){
        span.className="marca-impresso";span.textContent=original.checked?"☑":"☐";
      }else if(original.tagName==="SELECT"){
        span.textContent=original.value?original.selectedOptions[0]?.textContent||original.value:"—";
      }else if(original.type==="date"&&original.value){
        span.textContent=original.value.split("-").reverse().join("/");
      }else span.textContent=original.value||"—";
      el.replaceWith(span);
    });
    copia.querySelectorAll(".no-print,button,canvas,.oculto").forEach(el=>el.remove());
    copia.querySelectorAll("[id]").forEach(el=>el.removeAttribute("id"));
    copia.removeAttribute("id");copia.removeAttribute("hidden");
    copia.classList.remove("ficha-painel","ativa","card");
    return copia;
  },
  prepararDocumento(chave) {
    const curto=chave==="curativo"?"cur":"hist";
    window.AssinaturaService?.sincronizarPreviewImpressao(curto);
    const ficha=document.querySelector('[data-ficha-painel="'+chave+'"]');
    const id=document.getElementById("identificacao-paciente");
    if(!ficha||!id) throw new Error("Ficha não encontrada.");
    this.cancelarPendente();
    const raiz=document.createElement("article");raiz.id="documento-impressao";
    const header=document.createElement("header");header.className="timbre";
    const logo=document.createElement("img");logo.src="assets/timbre-sesapi.webp";logo.alt="SESAPI – Secretaria da Saúde do Piauí";logo.width=140;logo.height=60;
    const nomes=document.createElement("div");
    for(const [tag,label] of [["strong","GOVERNO DO ESTADO DO PIAUÍ"],["span","Secretaria de Estado da Saúde · SESAPI"],["span","Hospital Getúlio Vargas · Ambulatório Azul"],["span","Setor de Curativos — Estomaterapia"]]) {
      const el=document.createElement(tag);el.textContent=label;nomes.append(el);
    }
    header.append(logo,nomes);raiz.append(header);
    const titulo=document.createElement("h1");titulo.className="titulo-impresso";
    titulo.textContent=ficha.querySelector(".card-titulo").textContent;raiz.append(titulo);
    const identificacao=this.clonarPreenchido(id);identificacao.classList.add("identificacao-impressa");
    raiz.append(identificacao);
    const conteudo=this.clonarPreenchido(ficha);conteudo.querySelector(".card-titulo")?.remove();raiz.append(conteudo);
    const assinatura=document.createElement("section");assinatura.className="assinatura-paciente";
    const linha=document.createElement("div");linha.className="linha-paciente";
    const legend=document.createElement("p");legend.textContent="Assinatura do paciente ou responsável";
    const data=document.createElement("p");data.textContent="Data: ____ / ____ / ______";
    assinatura.append(linha,legend,data);raiz.append(assinatura);
    document.body.append(raiz);return raiz;
  },
  prepararEImprimir(chave=this.fichaAtiva) {
    this.definirFichaAtiva(chave);
    const raiz=this.prepararDocumento(chave);
    const img=raiz.querySelector(".timbre img");
    const geracao=this.geracao;
    const print=()=>{if(this.geracao===geracao&&raiz.isConnected)window.print();};
    if(img&&!img.complete){img.addEventListener("load",print,{once:true});img.addEventListener("error",print,{once:true});}
    else print();
  }
};
window.addEventListener("afterprint",()=>document.getElementById("documento-impressao")?.remove());
window.ImpressaoService=ImpressaoService;
