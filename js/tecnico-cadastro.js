(async function(){
"use strict";
const $=id=>document.getElementById(id), admin=$("tecnico-admin"), form=$("tecnico-form"), list=$("tecnico-lista"), status=$("tecnico-status");
if(!admin||!form||!window.sb)return;
let pagina=0,termo="",paciente=null,busy=false,temMais=false;
const campos=[...form.querySelectorAll("[data-tecnico-campo]")];
const msg=t=>status.textContent=t;
function element(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
async function rpc(acao,dados={}){
 const {data,error}=await window.sb.rpc("hgv_tecnico_cadastro",{p_acao:acao,p_dados:dados});
 if(error){
  if(error.code==="23505")throw Error("O Cartão SUS já está cadastrado. Pesquise e selecione o cadastro existente.");
  if((error.message||"").includes("desatualizado"))throw Error("O cadastro mudou. Abra novamente o registro para não sobrescrever informações.");
  if((error.message||"").includes("CNS deve"))throw Error("Informe um Cartão SUS com 15 dígitos.");
  if((error.message||"").includes("Data de nascimento"))throw Error("Confira a data de nascimento.");
  throw Error("Não foi possível concluir. Confira a autorização, conexão e campos.");
 }
 return data;
}
async function executar(fn){if(busy)return;busy=true;
 const nodes=[...admin.querySelectorAll("button,input,select")];const old=nodes.map(n=>n.disabled);nodes.forEach(n=>n.disabled=true);
 try{await fn();}catch(e){msg(e.message||"Falha na operação.");}finally{busy=false;nodes.forEach((n,i)=>{if(n!==$("tecnico-anterior")&&n!==$("tecnico-proximo"))n.disabled=old[i]});$("tecnico-anterior").disabled=pagina===0;$("tecnico-proximo").disabled=!temMais;}
}
function preencher(p){paciente=p;form.reset();for(const campo of campos){
 const k=campo.dataset.tecnicoCampo, v=p?.[k]??(k==="cidade"?"Teresina":k==="estado"?"PI":"");
 if(campo.tagName==="SELECT"&&v&&!Array.from(campo.options).some(o=>o.value===v))campo.add(new Option(v,v));
 campo.value=v;
 }
 form.hidden=false;$("tecnico-form-titulo").textContent=p?.id?"Cadastro de "+p.nome_completo:"Novo paciente";
}
function fechar(){paciente=null;form.reset();form.hidden=true;}
async function carregar(){
 const rows=await rpc("listar",{termo,pagina});list.replaceChildren();
 for(const p of rows.slice(0,20)){
  const row=element("article","","request-row");
  row.append(element("strong",p.nome_completo),element("p","Nascimento: "+(p.data_nascimento?p.data_nascimento.split("-").reverse().join("/"):"não informado")+" · SUS: "+(p.sus_parcial||"não informado")+" · "+(p.situacao_atendimento==="alta"?"Alta":"Em atendimento")));
  const b=element("button","Abrir cadastro","btn btn-secundario");b.type="button";b.onclick=()=>executar(async()=>{preencher(await rpc("obter",{id:p.id}));msg("Cadastro selecionado.");});const actions=element("div","","equipe-actions");actions.append(b);if(p.situacao_atendimento!=="alta"){const atender=element("button","Selecionar para atendimento","btn btn-primario");atender.type="button";atender.onclick=()=>executar(async()=>{if(!window.EquipeAtendimento)throw Error("Aguarde a inicialização da área de atendimento e tente novamente.");const ok=await window.EquipeAtendimento.selecionar(p);msg(ok?"Paciente selecionado. Confira a supervisão na área de atendimento.":"Não foi possível selecionar agora. Confira a área de atendimento e tente novamente.");});actions.prepend(atender);}row.append(actions);list.append(row);
 }
 if(!rows.length)list.append(element("p","Nenhum paciente encontrado."));
 temMais=rows.length>20;$("tecnico-anterior").disabled=pagina===0;$("tecnico-proximo").disabled=!temMais;
}
$("tecnico-buscar").onsubmit=e=>{e.preventDefault();executar(async()=>{termo=$("tecnico-termo").value.trim();pagina=0;fechar();await carregar();msg("");});};
$("tecnico-anterior").onclick=()=>executar(async()=>{pagina=Math.max(0,pagina-1);fechar();await carregar();});
$("tecnico-proximo").onclick=()=>executar(async()=>{pagina++;fechar();await carregar();});
$("tecnico-novo").onclick=()=>{preencher(null);msg("Preencha o nome e os dados disponíveis. Verifique se o paciente já tem cadastro.");};
$("tecnico-cancelar").onclick=()=>{fechar();msg("");};
form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;executar(async()=>{
 const dados=Object.fromEntries(campos.map(c=>[c.dataset.tecnicoCampo,c.value.trim()]));
 const salvo=await rpc("salvar",{id:paciente?.id||null,updated_at:paciente?.updated_at||null,campos:dados});
 preencher(salvo);termo=salvo.nome_completo;$("tecnico-termo").value=termo;pagina=0;await carregar();msg("Cadastro salvo. Disponível também no painel da enfermeira.");
});};

// Relatórios de materiais agregados pelo servidor, sem prontuário ou texto livre.
const consumo=$("equipe-consumo");
function configurarConsumo(){
 if(!consumo)return;
 const inicio=$("equipe-consumo-inicio"),fim=$("equipe-consumo-fim"),escopo=$("equipe-consumo-escopo"),status=$("equipe-consumo-status"),linhas=$("equipe-consumo-linhas"),csv=$("equipe-consumo-csv"),print=$("equipe-consumo-imprimir"),btn=$("equipe-consumo-consultar"),form=$("equipe-consumo-form");
 const nomes={sf_09:"Soro fisiológico 0,9%",gaze_esteril:"Gaze estéril",luva_procedimento:"Luva de procedimento",luva_esteril:"Luva estéril",atadura:"Atadura",outros_materiais:"Outros materiais",hidrogel_colagenase:"Hidrogel / colagenase",alginato_calcio:"Alginato de cálcio",hidrocoloide:"Hidrocoloide",espuma_antimicrobiana:"Espuma antimicrobiana",age:"AGE",urgotul:"UrgoTul",urgoclean:"UrgoClean",urgoclean_ag:"UrgoClean Ag",urgostart:"UrgoStart",urgotul_ag:"UrgoTul Ag",dac:"DAC",aquacel_ag_extra:"Aquacel Ag+ Extra",hidrofibra:"Hidrofibra",espuma_poliuretano:"Espuma de poliuretano",carvao_prata:"Carvão ativado com prata",outras_coberturas:"Outras coberturas"};
 const date=new Date();fim.value=dataLocal(date);inicio.value=dataLocal(new Date(date.getFullYear(),date.getMonth(),1));
 let versao=0,snapshot=null;
 function limpar(){versao++;snapshot=null;linhas.replaceChildren();csv.disabled=print.disabled=true;btn.disabled=false;status.textContent="";}
 [inicio,fim,escopo].forEach(n=>n.addEventListener("change",limpar));
 window.addEventListener("ca-equipe-paciente-alterado",()=>{if(escopo.value==="individual")limpar();});
 form.addEventListener("submit",async ev=>{
  ev.preventDefault();limpar();const token=versao,modo=escopo.value, id=modo==="individual"?$("paciente").value:null;
  if(modo==="individual"&&!id){status.textContent="Selecione um paciente no atendimento.";return;}
  if(!inicio.value||!fim.value||inicio.value>fim.value){status.textContent="Informe um período válido.";return;}
  const a=inicio.value,b=fim.value;
  btn.disabled=true;status.textContent="Consultando consumo…";
  try{
   const dados=await rpc("consumo",{id,inicio:a,fim:b});if(token!==versao)return;
   if(!Array.isArray(dados))throw Error("Resposta inválida.");
   snapshot={modo,a,b,nome:id?$("paciente").selectedOptions[0]?.textContent||"":null,rows:dados.map(x=>[x.grupo,nomes[x.chave]||x.chave,x.unidade,x.total==null?"—":Number(x.total).toLocaleString("pt-BR",{maximumFractionDigits:6}),x.registros])};
   for(const row of snapshot.rows){const tr=element("tr","");for(const value of row)tr.append(element("td",String(value)));linhas.append(tr);}
   status.textContent=dados.length?dados.length+" item(ns) agrupados. Itens sem unidade reconhecível não são somados.":"Nenhum consumo registrado no período.";
   csv.disabled=print.disabled=false;
  }catch(e){if(token===versao)status.textContent=modo==="individual"?"Não foi possível consultar. Confira a supervisão ativa e o período (até 366 dias).":"Não foi possível consultar. Confira a autorização, conexão e o período (até 366 dias).";}
  finally{if(token===versao)btn.disabled=false;}
 });
 const cab=["Grupo","Material / cobertura","Unidade","Quantidade total","Registros"];
 csv.addEventListener("click",()=>{
  if(!snapshot)return;const rows=[cab,...snapshot.rows],cell=v=>{let s=String(v??"");if(/^[\s\uFEFF]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const blob=new Blob(["\uFEFF"+rows.map(r=>r.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),a=element("a","");
  a.href=url;a.download="consumo-"+snapshot.modo+"-"+snapshot.a+"_"+snapshot.b+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 print.addEventListener("click",()=>{
  if(!snapshot)return;const out=$("imprimir-nota");out.replaceChildren(element("h2","Curativo Azul — Controle de materiais"),element("p",snapshot.modo==="individual"?"Consumo individual · "+snapshot.nome:"Controle geral"),element("p","Período: "+snapshot.a+" a "+snapshot.b),consumo.querySelector("table").cloneNode(true));out.hidden=false;window.print();
 });
 window.addEventListener("afterprint",()=>{const out=$("imprimir-nota");out.hidden=true;out.replaceChildren();});
 window.sb.auth.onAuthStateChange?.(event=>{if(event==="SIGNED_OUT"){limpar();consumo.hidden=true;}});
 consumo.hidden=false;
}
window.sb.auth.onAuthStateChange?.((event)=>{if(event==="SIGNED_OUT"){fechar();admin.hidden=true;list.replaceChildren();}});
try{
 const {data,error}=await window.sb.auth.getUser();if(error||!data?.user)return;
 const {data:c,error:err}=await window.sb.rpc("hgv_equipe_contexto",{p_paciente:null});if(err||!["tecnico","auxiliar"].includes(c?.categoria))return;
 admin.hidden=false;configurarConsumo();await carregar();
}catch(e){if(!admin.hidden)msg(e.message);}
})();
