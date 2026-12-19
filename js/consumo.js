/* Todas as quantidades derivam das fichas persistidas, sem copiar dados de pacientes. */
const ConsumoPlanilha={
  interpretar(valor) {
    const bruto=String(valor??"").trim();
    if(!bruto)return null;
    // Não soma frações, intervalos, embalagens ambíguas ou valores não quantificados.
    const m=bruto.match(/^(\d+(?:[.,]\d+)?)\s*([\p{L}][\p{L}\s.]*|)$/u);
    if(!m)return {bruto,quantidade:null,unidade:"não quantificado"};
    const quantidade=Number(m[1].replace(",","."));
    const unidade=m[2].trim().toLocaleLowerCase("pt-BR")||"não informada";
    return {bruto,quantidade:Number.isFinite(quantidade)?quantidade:null,unidade};
  },
  consolidar(fichas,labels={}) {
    const totais=new Map(),linhas=[];
    for(const ficha of fichas){
      for(const [grupo,mapa] of [["Material",ficha.materiais_consumo],["Cobertura",ficha.coberturas_utilizadas]]){
        for(const [chave,valor] of Object.entries(mapa||{})){
          const v=this.interpretar(valor);
          if(!v)continue;
          const chaveLabel=grupo+":"+chave,nome=labels[chaveLabel]||chave;
          const k=JSON.stringify([grupo,chave,v.unidade]);
          const item=totais.get(k)||{grupo,nome,unidade:v.unidade,total:0,registros:0,validos:0};
          item.registros++;
          if(v.quantidade!==null){item.total+=v.quantidade;item.validos++;}
          totais.set(k,item);
          linhas.push({data:ficha.data_atendimento,grupo,nome,unidade:v.unidade,quantidade:v.quantidade,bruto:v.bruto});
        }
      }
    }
    const resumo=[...totais.values()].sort((a,b)=>a.grupo.localeCompare(b.grupo)||a.nome.localeCompare(b.nome,"pt-BR")||a.unidade.localeCompare(b.unidade));
    return {resumo,linhas,pendentes:linhas.filter(x=>x.quantidade===null).length};
  },
  csv(rows) {
    const cell=v=>{
      if(v==null)return '""';
      let s=typeof v==="number"?v.toLocaleString("pt-BR",{useGrouping:false,maximumFractionDigits:8}):String(v);
      // Neutraliza interpretação de fórmula ao abrir em uma planilha.
      if(typeof v!=="number"&&/^[\s\uFEFF]*[=+@-]/.test(s))s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    };
    return "\ufeff"+rows.map(r=>r.map(cell).join(";")).join("\r\n");
  }
};
window.ConsumoPlanilha=ConsumoPlanilha;
document.addEventListener("DOMContentLoaded",()=>{
 const root=document.getElementById("controle-consumo");if(!root)return;
 const $=id=>document.getElementById(id);
 const inicio=$("consumo-inicio"),fim=$("consumo-fim"),status=root.querySelector("[role=status]"),tbody=root.querySelector("tbody"),btn=$("consumo-consultar"),exportar=$("consumo-exportar"),detalhar=$("consumo-detalhar");
 const hoje=new Date();fim.value=dataLocal(hoje);inicio.value=dataLocal(new Date(hoje.getFullYear(),hoje.getMonth(),1));
 const labels={};
 document.querySelectorAll("[data-material-chave],[data-cobertura-chave]").forEach(el=>{
   const grupo=el.hasAttribute("data-material-chave")?"Material":"Cobertura",chave=el.getAttribute("data-"+grupo.toLowerCase()+"-chave");
   labels[grupo+":"+chave]=el.closest("tr")?.cells[0]?.textContent.trim()||chave;
 });
 let snapshot=null,token=0,escopo="geral";
 const imprimir=$("consumo-imprimir"), paciente=()=>window.PacientesService?.pacienteSelecionado;
 function atualizarEscopo(){const p=paciente();$("consumo-titulo").textContent=escopo==="individual"?"Consumo por paciente":"Controle geral de materiais";$("consumo-escopo").textContent=escopo==="individual"?(p?.id?p.nome_completo:"Selecione um paciente."):"Todos os pacientes no período.";}
 function invalidar(){token++;snapshot=null;tbody.replaceChildren();exportar.disabled=detalhar.disabled=imprimir.disabled=true;btn.disabled=false;}
 [inicio,fim].forEach(e=>e.addEventListener("change",()=>{invalidar();status.textContent="Consulte o novo período antes de exportar.";}));
 async function consultar(){
   invalidar();atualizarEscopo();const atual=token,a=inicio.value,b=fim.value,id=escopo==="individual"?paciente()?.id:null,modo=escopo;
   if(modo==="individual"&&!id){status.textContent="Selecione um paciente para consultar.";return;}
   if(!a||!b||a>b){status.textContent="Informe um período válido.";return;}
   btn.disabled=true;status.textContent="Consultando fichas salvas…";
   try{
     const usuario=await AuthService.obterUsuarioAtual();
     if(!usuario||!await AuthService.verificarAutorizacao(usuario.id))throw Error("Sem acesso.");
     const fichas=[];
     for(let offset=0;;offset+=500){
       let consulta=window.sb.from(TABELAS_DB.curativo).select("id,data_atendimento,materiais_consumo,coberturas_utilizadas").gte("data_atendimento",a).lte("data_atendimento",b);if(id)consulta=consulta.eq("paciente_id",id);const {data,error}=await consulta.order("id").range(offset,offset+499);
       if(error)throw error;if(atual!==token)return;
       fichas.push(...data);if(data.length<500)break;
     }
     if(atual!==token)return;
     snapshot={...ConsumoPlanilha.consolidar(fichas,labels),a,b,modo,id,nome:id?paciente()?.nome_completo:""};
     for(const item of snapshot.resumo){
       const tr=document.createElement("tr");
       for(const v of [item.grupo,item.nome,item.unidade,item.validos?item.total.toLocaleString("pt-BR",{maximumFractionDigits:8}):"—",item.registros]){
         const td=document.createElement("td");td.textContent=v;tr.append(td);
       }tbody.append(tr);
     }
     status.textContent=fichas.length+" ficha(s) no período. "+snapshot.pendentes+" item(ns) sem quantidade numérica. Unidades diferentes não são somadas.";
     exportar.disabled=detalhar.disabled=imprimir.disabled=false;
   }catch(e){if(atual===token){status.textContent="Falha ao consultar consumo. Verifique a conexão e as permissões.";}}
   finally{if(atual===token)btn.disabled=false;}
 }
 function baixar(tipo){
   if(!snapshot)return;
   const rows=tipo==="resumo"?[["Grupo","Material / cobertura","Unidade","Quantidade total","Registros"],...snapshot.resumo.map(i=>[i.grupo,i.nome,i.unidade,i.validos?i.total:null,i.registros])]:
   [["Data","Grupo","Material / cobertura","Unidade","Quantidade","Registro informado"],...snapshot.linhas.map(i=>[i.data,i.grupo,i.nome,i.unidade,i.quantidade,i.bruto])];
   if(snapshot.id){rows[0].unshift("Paciente");for(const row of rows.slice(1))row.unshift(snapshot.nome);}
   const blob=new Blob([ConsumoPlanilha.csv(rows)],{type:"text/csv;charset=utf-8;"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="consumo-"+snapshot.modo+"-"+tipo+"-"+snapshot.a+"_"+snapshot.b+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 btn.addEventListener("click",consultar);exportar.addEventListener("click",()=>baixar("resumo"));detalhar.addEventListener("click",()=>baixar("detalhado"));
 imprimir.addEventListener("click",()=>{
   if(!snapshot)return;
   const el=document.createElement("article");el.id="ca-consumo-relatorio";document.getElementById(el.id)?.remove();
   const add=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;el.append(node);};
   add("h1","Curativo Azul — Hospital Getúlio Vargas");
   add("h2",snapshot.modo==="individual"?"Consumo individual de materiais":"Controle geral de materiais");
   if(snapshot.id)add("p","Paciente: "+snapshot.nome);
   add("p","Período: "+snapshot.a.split("-").reverse().join("/")+" a "+snapshot.b.split("-").reverse().join("/"));
   add("p",status.textContent);
   const table=root.querySelector("table").cloneNode(true);el.append(table);document.body.append(el);document.body.classList.add("ca-consumo-imprimir");window.print();
 });
 window.addEventListener("afterprint",()=>{document.getElementById("ca-consumo-relatorio")?.remove();document.body.classList.remove("ca-consumo-imprimir");});
 window.addEventListener("ca-consumo-escopo",event=>{escopo=event.detail==="individual"?"individual":"geral";invalidar();atualizarEscopo();status.textContent="Escolha o período e consulte o consumo.";});
 window.addEventListener("ca-paciente-alterado",()=>{if(escopo==="individual"){invalidar();atualizarEscopo();status.textContent="Consulte o consumo do paciente selecionado.";}});
 window.addEventListener("consumo-atualizado",()=>{invalidar();status.textContent="Há novos registros. Consulte novamente.";});
 atualizarEscopo();
});
