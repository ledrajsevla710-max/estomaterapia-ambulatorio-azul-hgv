/* Relatórios administrativos: servidor valida o papel em cada operação. */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id),root=$("admin-materiais");if(!root)return;
 const inicio=$("adm-consumo-inicio"),fim=$("adm-consumo-fim"),escopo=$("adm-consumo-escopo"),status=$("adm-consumo-status"),linhas=$("adm-consumo-linhas"),csv=$("adm-consumo-csv"),print=$("adm-consumo-imprimir"),btn=$("adm-consumo-consultar"),form=$("adm-consumo-form"),pac=$("adm-paciente"),termo=$("adm-paciente-termo"),buscar=$("adm-paciente-buscar");
 const nomes={sf_09:"Soro fisiológico 0,9%",gaze_esteril:"Gaze estéril",luva_procedimento:"Luva de procedimento",luva_esteril:"Luva estéril",atadura:"Atadura",outros_materiais:"Outros materiais",hidrogel_colagenase:"Hidrogel / colagenase",alginato_calcio:"Alginato de cálcio",hidrocoloide:"Hidrocoloide",espuma_antimicrobiana:"Espuma antimicrobiana",age:"AGE",urgotul:"UrgoTul",urgoclean:"UrgoClean",urgoclean_ag:"UrgoClean Ag",urgostart:"UrgoStart",urgotul_ag:"UrgoTul Ag",dac:"DAC",aquacel_ag_extra:"Aquacel Ag+ Extra",hidrofibra:"Hidrofibra",espuma_poliuretano:"Espuma de poliuretano",carvao_prata:"Carvão ativado com prata",outras_coberturas:"Outras coberturas"};
 const cab=["Grupo","Material / cobertura","Unidade","Quantidade total","Registros"];
 const el=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
 const hoje=new Date();fim.value=dataLocal(hoje);inicio.value=dataLocal(new Date(hoje.getFullYear(),hoje.getMonth(),1));
 let versao=0,buscaVersao=0,snapshot=null;
 async function rpc(acao,dados){const {data,error}=await window.sb.rpc("hgv_admin_operacao",{p_acao:acao,p_dados:dados});if(error)throw Error("Acesso administrativo ou consulta indisponível.");return data;}
 function limparRelatorio(){versao++;snapshot=null;linhas.replaceChildren();csv.disabled=print.disabled=true;btn.disabled=false;status.textContent="";}
 function limpar(){++buscaVersao;limparRelatorio();pac.replaceChildren(new Option("Selecione um paciente",""));termo.value="";buscar.disabled=false;}
 window.AdminMateriais={limpar};
 escopo.addEventListener("change",()=>{limpar();$("adm-paciente-area").hidden=escopo.value!=="individual";});
 [inicio,fim,pac].forEach(x=>x.addEventListener("change",limparRelatorio));
 termo.addEventListener("input",()=>{++buscaVersao;buscar.disabled=false;pac.replaceChildren(new Option("Selecione um paciente",""));limparRelatorio();});
 buscar.addEventListener("click",async()=>{
  const q=termo.value.trim();limparRelatorio();pac.replaceChildren(new Option("Selecione um paciente",""));if(q.length<2){status.textContent="Digite pelo menos duas letras.";return;}
  const token=++buscaVersao;buscar.disabled=true;
  try{const rows=await rpc("listar_pacientes",{termo:q});if(token!==buscaVersao)return;for(const p of rows)pac.add(new Option(p.nome_completo,p.id));status.textContent=rows.length?rows.length+" resultado(s); selecione o paciente.":"Nenhum paciente encontrado.";}
  catch{if(token===buscaVersao)status.textContent="Não foi possível buscar pacientes.";}finally{if(token===buscaVersao)buscar.disabled=false;}
 });
 form.addEventListener("submit",async e=>{
  e.preventDefault();limparRelatorio();const token=versao,modo=escopo.value,id=modo==="individual"?pac.value:null,a=inicio.value,b=fim.value;
  if(modo==="individual"&&!id){status.textContent="Escolha um paciente.";return;}
  if(!a||!b||a>b){status.textContent="Informe um período válido.";return;}
  btn.disabled=true;status.textContent="Consultando materiais…";
  try{
   const data=await rpc("consumo",{id,inicio:a,fim:b});if(token!==versao)return;
   snapshot={modo,a,b,nome:id?pac.selectedOptions[0]?.textContent:null,rows:data.map(x=>[x.grupo,nomes[x.chave]||x.chave,x.unidade,x.total==null?"—":Number(x.total).toLocaleString("pt-BR",{maximumFractionDigits:6}),x.registros])};
   for(const row of snapshot.rows){const tr=el("tr","");row.forEach(v=>tr.append(el("td",String(v))));linhas.append(tr);}
   status.textContent=data.length?data.length+" item(ns) agrupados. Itens não quantificados não são somados.":"Nenhum consumo no período.";csv.disabled=print.disabled=false;
  }catch{if(token===versao)status.textContent="Não foi possível consultar. Confira as permissões e o período (até 366 dias).";}finally{if(token===versao)btn.disabled=false;}
 });
 async function validar(){try{await rpc("papeis",{ids:[]});return !!snapshot;}catch{limpar();status.textContent="Acesso administrativo indisponível.";return false;}}
 csv.addEventListener("click",async()=>{
  const atual=snapshot;if(!atual||!await validar()||atual!==snapshot)return;
  const rows=[["Tipo",atual.modo],["Período",atual.a+" a "+atual.b],...(atual.nome?[["Paciente",atual.nome]]:[]),cab,...atual.rows],cell=v=>{let s=String(v??"");if(/^[\s\uFEFF]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const blob=new Blob(["\uFEFF"+rows.map(row=>row.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),link=el("a","");
  link.href=url;link.download="consumo-"+atual.modo+"-"+atual.a+"_"+atual.b+".csv";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 print.addEventListener("click",async()=>{
  const atual=snapshot;if(!atual||!await validar()||snapshot!==atual)return;
  document.querySelector(".adm-relatorio")?.remove();const out=el("article","");out.className="adm-relatorio";out.append(el("h1","Curativo Azul — Controle de materiais"),el("p",atual.nome?"Paciente: "+atual.nome:"Consumo geral"),el("p","Período: "+atual.a+" a "+atual.b),root.querySelector("table").cloneNode(true));document.body.append(out);document.body.classList.add("adm-imprimindo");window.print();
 });
 window.addEventListener("afterprint",()=>{document.querySelector(".adm-relatorio")?.remove();document.body.classList.remove("adm-imprimindo");});
 window.sb.auth.onAuthStateChange?.((event)=>{if(event==="SIGNED_OUT")limpar()});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&snapshot)validar();});
})();
