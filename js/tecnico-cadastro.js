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
 form.hidden=false;$("tecnico-form-titulo").textContent=p?.id?"Cadastro de "+p.nome_completo:"Cadastrar paciente";form.scrollIntoView?.({behavior:"smooth",block:"start"});campos[0]?.focus?.({preventScroll:true});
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

window.sb.auth.onAuthStateChange?.((event)=>{if(event==="SIGNED_OUT"){fechar();admin.hidden=true;list.replaceChildren();}});
try{
 const {data,error}=await window.sb.auth.getUser();if(error||!data?.user)return;
 const {data:c,error:err}=await window.sb.rpc("hgv_equipe_contexto",{p_paciente:null});if(err||!["tecnico","auxiliar"].includes(c?.categoria))return;
 admin.hidden=false;await carregar();
}catch(e){if(!admin.hidden)msg(e.message);}
})();
