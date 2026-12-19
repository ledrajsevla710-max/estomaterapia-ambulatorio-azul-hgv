(async function(){
"use strict";
const $=id=>document.getElementById(id), el=k=>$("decl-"+k), admin=$("tecnico-admin"), form=$("tecnico-form"), list=$("tecnico-lista"), status=$("tecnico-status");
if(!admin||!form||!window.sb)return;
let pagina=0,termo="",paciente=null,contexto=null,grupos=[],busy=false,ticket=0,temMais=false,carregandoDecl=false,imprimindoDecl=false;
const campos=[...form.querySelectorAll("[data-tecnico-campo]")];
const msg=t=>status.textContent=t;
const dmsg=t=>el("status").textContent=t;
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
 form.hidden=false;$("tecnico-form-titulo").textContent=p?.id?"Cadastro de "+p.nome_completo:"Novo paciente";$("tecnico-declaracao").hidden=!p?.id;
}
function fechar(){paciente=null;form.reset();form.hidden=true;encerrarDecl();}
async function carregar(){
 const rows=await rpc("listar",{termo,pagina});list.replaceChildren();
 for(const p of rows.slice(0,20)){
  const row=element("article","","request-row");
  row.append(element("strong",p.nome_completo),element("p","Nascimento: "+(p.data_nascimento?p.data_nascimento.split("-").reverse().join("/"):"não informado")+" · SUS: "+(p.sus_parcial||"não informado")+" · "+(p.situacao_atendimento==="alta"?"Alta":"Em atendimento")));
  const b=element("button","Abrir cadastro","btn btn-secundario");b.type="button";b.onclick=()=>executar(async()=>{encerrarDecl();preencher(await rpc("obter",{id:p.id}));msg("Cadastro selecionado.");});const actions=element("div","","equipe-actions");actions.append(b);if(p.situacao_atendimento!=="alta"){const atender=element("button","Selecionar para atendimento","btn btn-primario");atender.type="button";atender.onclick=()=>executar(async()=>{if(!window.EquipeAtendimento)throw Error("Aguarde a inicialização da área de atendimento e tente novamente.");const ok=await window.EquipeAtendimento.selecionar(p);msg(ok?"Paciente selecionado. Confira a supervisão na área de atendimento.":"Não foi possível selecionar agora. Confira a área de atendimento e tente novamente.");});actions.prepend(atender);}row.append(actions);list.append(row);
 }
 if(!rows.length)list.append(element("p","Nenhum paciente encontrado."));
 temMais=rows.length>20;$("tecnico-anterior").disabled=pagina===0;$("tecnico-proximo").disabled=!temMais;
}
$("tecnico-buscar").onsubmit=e=>{e.preventDefault();executar(async()=>{termo=$("tecnico-termo").value.trim();pagina=0;fechar();await carregar();msg("");});};
$("tecnico-anterior").onclick=()=>executar(async()=>{pagina=Math.max(0,pagina-1);fechar();await carregar();});
$("tecnico-proximo").onclick=()=>executar(async()=>{pagina++;fechar();await carregar();});
$("tecnico-novo").onclick=()=>{encerrarDecl();preencher(null);msg("Preencha o nome e os dados disponíveis. Verifique se o paciente já tem cadastro.");};
$("tecnico-cancelar").onclick=()=>{fechar();msg("");};
form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;executar(async()=>{
 const dados=Object.fromEntries(campos.map(c=>[c.dataset.tecnicoCampo,c.value.trim()]));
 const salvo=await rpc("salvar",{id:paciente?.id||null,updated_at:paciente?.updated_at||null,campos:dados});
 preencher(salvo);termo=salvo.nome_completo;$("tecnico-termo").value=termo;pagina=0;await carregar();msg("Cadastro salvo. Disponível também no painel da enfermeira.");
});};
// Declarações: o técnico prepara; a enfermeira escolhida assina fisicamente.
const dlg=el("dialog"), svc=window.DeclaracaoService;
function encerrarDecl(){window.DeclaracaoPDF?.limpar();el("enfermeiros-opcoes").replaceChildren();ticket++;contexto=null;grupos=[];carregandoDecl=false;imprimindoDecl=false;if(dlg.open)dlg.close();el("form").reset();el("previa").replaceChildren();document.getElementById("documento-declaracao")?.remove();document.body.classList.remove("ca-declaracao-imprimir");}
function hoje(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function options(select,values,format=x=>x,prefer=""){select.replaceChildren(new Option("Selecione",""));for(const v of values)select.add(new Option(format(v),String(v)));if(values.map(String).includes(String(prefer)))select.value=String(prefer);}
const grupo=()=>grupos.find(g=>String(g.ciclo)===el("ciclo").value);
const enfermeiro=()=>contexto?.enfermeiros.find(n=>n.id===el("enfermeiro").value);
function botoesDecl(){el("previa-btn").disabled=carregandoDecl||imprimindoDecl;el("imprimir").disabled=carregandoDecl||imprimindoDecl;}
function invalidar(){window.DeclaracaoPDF?.limpar();el("previa").replaceChildren();el("confirmado").checked=false;botoesDecl();}
function atualizarDatas(){const g=grupo()||{admissoes:[],curativos:[]},a=g.admissoes.filter(d=>d<=hoje()),c=g.curativos.filter(d=>d<=hoje()),dias=[...new Set([...a,...c])].sort();options(el("admissao"),a,svc.extenso,a[0]);options(el("final"),c,svc.extenso,c.at(-1));options(el("data"),dias,svc.extenso,dias.includes(hoje())?hoje():dias.at(-1));}
function atualizarEnfermeiro(){const n=enfermeiro();el("assinante").value=n?.nome_completo||"";el("cargo").value=n?.cargo||"";el("coren").value=n?.coren||"";for(const b of el("enfermeiros-opcoes").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.enfermeiro===n?.id));}
function selecionarEnfermeira(id){el("enfermeiro").value=id;atualizarEnfermeiro();invalidar();dmsg("Enfermeira selecionada. Confira as demais informações.");}
function listarEnfermeiras(rows){const select=el("enfermeiro"),lista=el("enfermeiros-opcoes");select.replaceChildren(new Option("Selecione a enfermeira responsável",""));lista.replaceChildren();for(const n of rows){select.add(new Option(n.nome_completo+" — "+n.coren,n.id));const b=element("button","","");b.type="button";b.dataset.enfermeiro=n.id;b.setAttribute("aria-pressed","false");b.append(element("strong",n.nome_completo),element("small","COREN: "+n.coren));b.onclick=()=>selecionarEnfermeira(n.id);lista.append(b);}if(!rows.length)lista.append(element("p","Nenhuma enfermeira autorizada com registro profissional disponível."));}
function alternar(){const tipo=el("tipo").value;el("dia").hidden=tipo==="periodo";el("acomp").hidden=tipo!=="acompanhante";el("periodo").hidden=tipo!=="periodo";for(const k of ["cpf","cns"])el(k+"-campo").hidden=!el("incluir"+k).checked;invalidar();}
function ler(){
 const d={};for(const k of ["tipo","paciente","data","chegada","saida","atendimento","acompanhante","parentesco","admissao","final","frequencia","assinante","coren","cargo","emissao","cpf","cns","cid"])d[k]=el(k).value;
 for(const k of ["confirmado","necessidade","incluirDatas","incluirCpf","incluirCns"])d[k]=el(k.toLowerCase()).checked;
 d.incluirCid=false;d.consentimentoCid=false;return d;
}
function conferir(){if(carregandoDecl)throw Error("Aguarde a consulta das datas e enfermeiras.");if(!contexto||contexto.paciente.id!==paciente?.id)throw Error("Abra novamente a declaração para consultar o paciente.");if(!enfermeiro()){el("responsavel")?.scrollIntoView?.({block:"start",behavior:"smooth"});el("enfermeiros-opcoes")?.querySelector?.("button")?.focus?.();throw Error("Selecione a enfermeira responsável no início da declaração.");}const d=ler();svc.validar(d,grupo(),enfermeiro(),contexto.paciente,hoje());return d;}
$("tecnico-declaracao").onclick=async()=>{
 if(!paciente?.id||busy)return;
 encerrarDecl();const id=paciente.id, tok=++ticket;
 dlg.showModal();dlg.scrollTop=0;el("enfermeiros-opcoes").append(element("p","Consultando enfermeiras autorizadas…"));dmsg("Consultando datas e enfermeiras autorizadas…");carregandoDecl=true;botoesDecl();
 try{
  const c=await rpc("declaracao",{id});if(tok!==ticket||paciente?.id!==id||!dlg.open)return;
  contexto=c;grupos=svc.grupos(c.historico,c.curativos);
  el("paciente").value=c.paciente.nome_completo;el("emissao").value=hoje();el("cns").value=c.paciente.cartao_sus||"";
  el("atendimento").value="atendimento de estomaterapia / realização de curativo";el("frequencia").value="Conforme os registros de atendimento";el("tipo").value="paciente";
  options(el("ciclo"),grupos.map(g=>g.ciclo),v=>"Ciclo "+v,grupos[0]?.ciclo);
  listarEnfermeiras(c.enfermeiros||[]);
  atualizarDatas();atualizarEnfermeiro();alternar();
  dmsg(!c.enfermeiros.length?"Nenhuma enfermeira com identificação aprovada disponível.":!grupos.length?"Não há atendimento ou admissão registrada. A declaração precisa de uma data salva.":"Selecione a enfermeira responsável e confira os dados.");
 }catch(e){if(tok===ticket)dmsg(e.message);}finally{if(tok===ticket){carregandoDecl=false;botoesDecl();}}
};
el("fechar").onclick=()=>encerrarDecl();dlg.addEventListener("close",()=>{if(!dlg.open&&contexto)encerrarDecl();});
el("tipo").onchange=alternar;el("ciclo").onchange=()=>{atualizarDatas();invalidar();};el("enfermeiro").onchange=()=>{atualizarEnfermeiro();invalidar();};for(const k of ["cpf","cns"])el("incluir"+k).onchange=alternar;
el("form").addEventListener("input",e=>{window.DeclaracaoPDF?.limpar();if(e.target!==el("confirmado"))invalidar();});
el("form").onsubmit=e=>{e.preventDefault();try{const d=conferir();el("previa").innerHTML=svc.render(d,grupo());dmsg("Prévia pronta. A enfermeira selecionada deverá conferir, carimbar e assinar.");}catch(e){el("previa").replaceChildren();dmsg(e.message);}finally{botoesDecl();}};
el("imprimir").onclick=async()=>{
 if(carregandoDecl||imprimindoDecl)return;imprimindoDecl=true;botoesDecl();window.DeclaracaoPDF?.limpar();
 try{
  const d=conferir(), id=paciente.id, ass=enfermeiro().id, tok=ticket;
  const c=await rpc("preparar_declaracao",{id,enfermeiro_id:ass});if(tok!==ticket||paciente?.id!==id||!dlg.open)return;
  contexto=c;grupos=svc.grupos(c.historico,c.curativos);
  const atual=conferir();if(JSON.stringify(d)!==JSON.stringify(atual)||enfermeiro().id!==ass)throw Error("Os dados foram alterados; confira e imprima novamente.");
  document.getElementById("documento-declaracao")?.remove();
  const host=document.createElement("div");host.id="documento-declaracao";host.innerHTML=svc.render(atual,grupo());document.body.append(host);
  if(!window.DeclaracaoPDF)throw Error("Atualize o aplicativo para gerar o PDF.");dmsg("Preparando PDF...");const pdf=await window.DeclaracaoPDF.gerar(host);if(tok!==ticket||!dlg.open||paciente?.id!==id||enfermeiro()?.id!==ass||JSON.stringify(atual)!==JSON.stringify(conferir()))throw Error("Contexto alterado. Confira os dados e gere o PDF novamente.");
  window.DeclaracaoPDF.mostrar(pdf);host.remove();dmsg("PDF pronto. Abra para imprimir ou baixe o documento.");
 }catch(e){document.getElementById("documento-declaracao")?.remove();document.body.classList.remove("ca-declaracao-imprimir");dmsg(e.message||"Não foi possível imprimir.");}
 finally{imprimindoDecl=false;botoesDecl();}
};
window.addEventListener("afterprint",()=>{document.getElementById("documento-declaracao")?.remove();document.body.classList.remove("ca-declaracao-imprimir");});
window.sb.auth.onAuthStateChange?.((event)=>{if(event==="SIGNED_OUT"){fechar();admin.hidden=true;list.replaceChildren();}});
try{
 const {data,error}=await window.sb.auth.getUser();if(error||!data?.user)return;
 const {data:c,error:err}=await window.sb.rpc("hgv_equipe_contexto",{p_paciente:null});if(err||c?.categoria!=="tecnico")return;
 admin.hidden=false;await carregar();
}catch(e){if(!admin.hidden)msg(e.message);}
})();
