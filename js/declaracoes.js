/* Declarações: rascunhos de comparecimento baseados em fichas salvas.
 * Não grava dados, não reaproveita assinaturas digitais, nem emite laudos. */
(function(root){
"use strict";
const M=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const limpo=v=>String(v??"").trim().replace(/\s+/g," ");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function dataValida(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||""))return false;const d=new Date(v+"T12:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function extenso(v){if(!dataValida(v))throw Error("Informe uma data válida.");const [a,m,d]=v.split("-").map(Number);return d+" de "+M[m-1]+" de "+a;}
const dataBR=v=>extenso(v);
const coren=v=>limpo(v).replace(/^COREN\s*[-–:]?\s*/i,"").replace(/^PI\s*[-–:]?\s*(?=\d)/i,"");
const normal=v=>limpo(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
function hoje(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function grupos(hist,cur){const map=new Map();for(const [rows,chave,tipo] of [[hist,"data_admissao","admissoes"],[cur,"data_atendimento","curativos"]])for(const r of rows||[]){if(!dataValida(r[chave]))continue;const ciclo=Number(r.ciclo_atendimento)||1;if(!map.has(ciclo))map.set(ciclo,{ciclo,admissoes:[],curativos:[]});map.get(ciclo)[tipo].push(r[chave]);}return [...map.values()].map(g=>({...g,admissoes:[...new Set(g.admissoes)].sort(),curativos:[...new Set(g.curativos)].sort()})).sort((a,b)=>b.ciclo-a.ciclo);}
const tempo=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v||"");
function validar(d,grupo,perfil,paciente,agora=hoje()){
  if(!["paciente","acompanhante","periodo"].includes(d.tipo))throw Error("Selecione o tipo de declaração.");
  if(!paciente?.id||!limpo(paciente.nome_completo)||normal(d.paciente)!==normal(paciente.nome_completo))throw Error("Selecione o cadastro salvo do paciente.");
  if(!perfil?.nome_completo||!perfil?.coren||normal(d.assinante)!==normal(perfil.nome_completo)||normal(coren(d.coren))!==normal(coren(perfil.coren)))throw Error("Confira a identificação do enfermeiro responsável e o COREN registrado.");
  if(!/^\d[\d. -]*(?:\s*[-/]?\s*[A-Z]{1,4})?$/i.test(coren(d.coren))||/^COREN\s*[-–]?\s*(?!PI\b)[A-Z]{2}\b/i.test(limpo(perfil.coren)))throw Error("O registro profissional deve corresponder ao COREN-PI cadastrado.");
  if(!limpo(d.cargo)||normal(d.cargo)!==normal(perfil.cargo||"Enfermeiro(a) Estomaterapeuta"))throw Error("O cargo deve corresponder ao perfil profissional.");
  if(!dataValida(d.emissao)||d.emissao!==agora)throw Error("A data de emissão deve ser a de hoje.");
  if(!grupo)throw Error("Não há datas de atendimento ou admissão registradas para este paciente. Salve o atendimento antes de imprimir.");
  if(!d.confirmado)throw Error("Marque a confirmação dos dados e horários antes de imprimir.");
  if(d.tipo==="periodo"){
    if(!dataValida(d.admissao)||!grupo.admissoes.includes(d.admissao))throw Error("Selecione uma data de admissão registrada neste ciclo.");
    if(!dataValida(d.final)||!grupo.curativos.includes(d.final)||d.final<d.admissao||d.final>d.emissao)throw Error("Selecione uma data final de curativo registrada, posterior ou igual à admissão e não futura.");
    if(!limpo(d.frequencia))throw Error("Informe a frequência conforme os registros.");
  }else{
    if(!dataValida(d.data)||d.data>d.emissao||![...grupo.admissoes,...grupo.curativos].includes(d.data))throw Error("Selecione um comparecimento registrado e não futuro.");
    if(!tempo(d.chegada)||!tempo(d.saida)||d.saida<d.chegada)throw Error("Informe horários válidos: a saída deve ser igual ou posterior à chegada.");
    if(!limpo(d.atendimento))throw Error("Informe o atendimento realizado.");
    if(d.tipo==="acompanhante"&&(!limpo(d.acompanhante)||!limpo(d.parentesco)||!d.necessidade))throw Error("Informe acompanhante, parentesco e confirme a necessidade de acompanhamento.");
  }
  if(d.incluirCpf&&!/^\d{11}$/.test(String(d.cpf||"").replace(/\D/g,"")))throw Error("Informe um CPF com 11 dígitos ou desmarque a inclusão.");
  if(d.incluirCns&&!/^\d{15}$/.test(String(d.cns||"").replace(/\D/g,"")))throw Error("Informe um CNS com 15 dígitos ou desmarque a inclusão.");
  if(d.incluirCid&&(!limpo(d.cid)||!d.consentimentoCid))throw Error("Informe o CID documentado e confirme a autorização para sua inclusão, ou desmarque.");
  if(d.tipo==="periodo"&&d.incluirDatas&&datasPeriodo(d,grupo).length>18)throw Error("Há mais de 18 datas neste período. Desmarque a lista para manter a declaração em uma página ou utilize os registros de atendimento como anexo separado.");
  for(const k of ["paciente","assinante","cargo","coren","acompanhante","parentesco","atendimento","frequencia","cid"])if(limpo(d[k]).length>140)throw Error("Reduza o comprimento dos campos de texto.");
  return true;
}
function datasPeriodo(d,g){return (g?.curativos||[]).filter(x=>x>=d.admissao&&x<=d.final);}
function render(d,g={},opts={}){
  const blank=opts.blank, sample=opts.sample, t=(v,n=24)=>blank?"_".repeat(n):esc(limpo(v)), date=v=>blank?"____ de ________________ de ______":esc(extenso(v));
  let texto;
  if(d.tipo==="acompanhante")texto="Declaro, para os devidos fins, que "+t(d.acompanhante,30)+", na condição de "+t(d.parentesco,16)+", compareceu a este serviço em "+date(d.data)+", das "+t(d.chegada,5)+" às "+t(d.saida,5)+", acompanhando o(a) paciente "+t(d.paciente,30)+", para "+t(d.atendimento,20)+", tendo sido necessário seu acompanhamento durante o atendimento.";
  else if(d.tipo==="periodo")texto="Declaro, para os devidos fins, que o(a) paciente "+t(d.paciente,30)+", admitido(a) neste serviço em "+date(d.admissao)+", esteve em acompanhamento com a equipe de estomaterapia desde essa data até "+date(d.final)+", para realização de curativos, no Ambulatório Integrado Gov. Dirceu Mendes Arcoverde – Ambulatório Azul – HGV. Frequência: "+t(d.frequencia,32)+".";
  else texto="Declaro, para os devidos fins, que o(a) paciente "+t(d.paciente,30)+" compareceu a este serviço em "+date(d.data)+", das "+t(d.chegada,5)+" às "+t(d.saida,5)+", para "+t(d.atendimento,24)+", no Ambulatório Integrado Gov. Dirceu Mendes Arcoverde – Ambulatório Azul – HGV.";
  const ids=blank?"": [["CPF",d.incluirCpf,d.cpf],["CNS",d.incluirCns,d.cns],["CID",d.incluirCid,d.cid]].filter(x=>x[1]).map(x=>esc(x[0])+": "+esc(limpo(x[2]))).join(" · ");
  const lista=d.tipo==="periodo"&&d.incluirDatas ? (blank?"Datas de comparecimento (opcional): __________________________________________": "Datas de comparecimento registradas: "+datasPeriodo(d,g).map(x=>esc(dataBR(x))).join("; ")+"."):"";
  const logo=(src,alt,cls)=>'<img class="'+cls+'" src="'+esc(src)+'" alt="'+esc(alt)+'">';
  const base=opts.assetBase||"assets/";
  return '<article class="ca-declaracao-folha" aria-label="Declaração de comparecimento"><header class="ca-declaracao-timbre">'+logo(base+"logotipo-governo-piaui.webp","Governo do Estado do Piauí","ca-logo-governo")+'<div><strong>GOVERNO DO ESTADO DO PIAUÍ</strong><span>SECRETARIA DE ESTADO DA SAÚDE</span><span>HOSPITAL GETÚLIO VARGAS - HGV</span><span>AMBULATÓRIO INTEGRADO GOV. DIRCEU MENDES ARCOVERDE</span></div>'+logo(base+"logotipo-hgv.webp","Hospital Getúlio Vargas","ca-logo-hgv")+'</header>'+
  (sample||blank?'<p class="ca-declaracao-exemplo">MODELO '+(blank?"EM BRANCO":"COM DADOS FICTÍCIOS")+' — SEM VALIDADE OFICIAL</p>':'')+
  '<div class="ca-declaracao-corpo"><h1>DECLARAÇÃO</h1><p class="ca-declaracao-subtipo">'+({"paciente":"Comparecimento do paciente","acompanhante":"Comparecimento do acompanhante / responsável","periodo":"Acompanhamento em período"}[d.tipo])+'</p><p class="ca-declaracao-texto">'+texto+'</p>'+
  (ids?'<p class="ca-declaracao-info">'+ids+'</p>':'')+(lista?'<p class="ca-declaracao-info">'+lista+'</p>':'')+(d.tipo==="periodo"?'<p class="ca-declaracao-texto">Esta declaração comprova o acompanhamento no serviço, não substitui laudo médico e não atesta incapacidade laboral.</p>':'')+
  '<p class="ca-declaracao-data">Teresina, PI, '+date(d.emissao)+'.</p></div><div class="ca-declaracao-assinatura"><div class="ca-declaracao-linha"></div><p class="ca-declaracao-nome">'+(blank?"":esc(limpo(d.assinante).toLocaleUpperCase("pt-BR")))+'</p><p>'+ (blank?"Enfermeira Estomaterapeuta":esc(limpo(d.cargo)))+'</p><p>COREN-PI '+(blank?"________________":esc(coren(d.coren)))+'</p><small>Assinatura manuscrita e carimbo</small></div><footer class="ca-declaracao-rodape"><div><strong>SECRETARIA DE ESTADO DA SAÚDE – SESAPI</strong><span>Teresina – Piauí</span></div><div><strong>HOSPITAL GETÚLIO VARGAS – HGV</strong><span>Ambulatório Azul · Serviço de Estomaterapia</span></div></footer></article>';
}
async function carregar(sb,tabelas,id){const ler=async(t,c)=>{let rows=[];for(let i=0;i<100;i++){const {data,error}=await sb.from(t).select(c+",ciclo_atendimento").eq("paciente_id",id).order(c,{ascending:true}).order("id").range(i*200,i*200+199);if(error)throw Error("Não foi possível consultar as datas registradas. Tente novamente.");rows.push(...(data||[]));if(!data||data.length<200)return rows;}throw Error("Há muitos registros. Solicite à administração a conferência do período.");};return grupos(...await Promise.all([ler(tabelas.historico,"data_admissao"),ler(tabelas.curativo,"data_atendimento")]));}
let contexto=null,geracao=0,gruposAtuais=[],idAtual=null,carregando=false,imprimindo=false;
const $=id=>document.getElementById(id), el=k=>$("decl-"+k);
function mensagem(s){el("status").textContent=s;}
function botoes(){el("previa-btn").disabled=carregando||imprimindo;el("imprimir").disabled=carregando||imprimindo;}
function apagar(){geracao++;idAtual=null;gruposAtuais=[];carregando=false;imprimindo=false;const dlg=el("dialog");if(dlg?.open)dlg.close();el("form")?.reset();el("previa")?.replaceChildren();document.getElementById("documento-declaracao")?.remove();document.body.classList.remove("ca-declaracao-imprimir");}
function opcoes(select,values,prefer,format=x=>extenso(x)){select.replaceChildren(new Option("Selecione…",""));for(const v of values)select.add(new Option(format(v),String(v)));if(values.map(String).includes(String(prefer)))select.value=String(prefer);}
function grupo(){return gruposAtuais.find(x=>String(x.ciclo)===el("ciclo").value);}
function atualizarDatas(prefer=""){let g=grupo()||{admissoes:[],curativos:[]};let a=g.admissoes.filter(x=>x<=hoje()),c=g.curativos.filter(x=>x<=hoje());opcoes(el("admissao"),a,a[0]);opcoes(el("final"),c,c.at(-1));let dias=[...new Set([...a,...c])].sort();opcoes(el("data"),dias,dias.includes(prefer)?prefer:diaDefault(dias));}
function diaDefault(dias){return dias.includes(hoje())?hoje():dias.at(-1);}
function alternar(){let tipo=el("tipo").value;for(const [id,visivel] of [["dia",tipo!=="periodo"],["acomp",tipo==="acompanhante"],["periodo",tipo==="periodo"]])el(id).hidden=!visivel;for(const k of ["cpf","cns","cid"])el(k+"-campo").hidden=!el("incluir"+k).checked;el("previa").replaceChildren();botoes();}
function dados(){let r={};for(let k of ["tipo","paciente","data","chegada","saida","atendimento","acompanhante","parentesco","admissao","final","frequencia","assinante","coren","cargo","emissao","cpf","cns","cid"])r[k]=el(k).value;for(let k of ["confirmado","necessidade","incluirDatas","incluirCpf","incluirCns","incluirCid","consentimentoCid"])r[k]=el(k.toLowerCase()).checked;return r;}
async function abrir(){
  apagar();let p=contexto.paciente(),prof=contexto.perfil();if(!contexto.pode()||!p?.id||!prof?.nome_completo||!prof?.coren){contexto.alerta("Selecione um paciente salvo e complete seu perfil profissional.");return;}
  idAtual=p.id;let tok=++geracao;el("paciente").value=p.nome_completo;el("assinante").value=prof.nome_completo;el("coren").value=coren(prof.coren);el("cargo").value=prof.cargo||"Enfermeiro(a) Estomaterapeuta";el("emissao").value=hoje();el("cns").value=p.cartao_sus||"";el("atendimento").value="atendimento de estomaterapia / realização de curativo";el("frequencia").value="Conforme os registros de atendimento";el("tipo").value="paciente";carregando=true;botoes();alternar();el("dialog").showModal();mensagem("Consultando as datas salvas…");
  try{if(!await contexto.autorizar())throw Error("Acesso profissional não autorizado.");if(tok!==geracao||idAtual!==p.id)return;let g=await carregar(root.sb,contexto.tabelas,p.id);if(tok!==geracao||contexto.paciente()?.id!==idAtual)return;gruposAtuais=g;opcoes(el("ciclo"),g.map(x=>x.ciclo),g.some(x=>x.ciclo===Number(p.ciclo_atendimento||1))?Number(p.ciclo_atendimento||1):g[0]?.ciclo,x=>"Ciclo "+x);atualizarDatas(contexto.dataPreferida());mensagem(g.length?"Confira os horários e os dados antes de imprimir.":"Nenhuma data de atendimento ou admissão salva para este paciente.");}catch(e){if(tok===geracao)mensagem(e.message);}finally{if(tok===geracao){carregando=false;botoes();}}
}
function conferir(){if(carregando)throw Error("Aguarde a consulta das datas.");if(!contexto.pode()||contexto.paciente()?.id!==idAtual)throw Error("O contexto do paciente mudou. Abra a declaração novamente.");const d=dados();validar(d,grupo(),contexto.perfil(),contexto.paciente());return d;}
function previa(){try{let d=conferir();el("previa").innerHTML=render(d,grupo());mensagem("Prévia pronta. Confira e imprima para assinatura e carimbo.");}catch(e){el("previa").replaceChildren();mensagem(e.message);}finally{botoes();}}
async function imprimir(){if(carregando||imprimindo)return;imprimindo=true;botoes();try{const d=conferir(),id=idAtual,tok=geracao;if(!await contexto.autorizar())throw Error("Acesso profissional não autorizado.");if(tok!==geracao||id!==idAtual||!el("dialog").open)throw Error("Paciente ou sessão alterada.");const atualizados=await carregar(root.sb,contexto.tabelas,id);if(contexto.paciente()?.id!==idAtual||!el("dialog").open)throw Error("Paciente ou sessão alterada.");gruposAtuais=atualizados;const atual=conferir();if(JSON.stringify(d)!==JSON.stringify(atual))throw Error("Os campos foram alterados. Confira os dados e imprima novamente.");document.getElementById("documento-declaracao")?.remove();const host=document.createElement("div");host.id="documento-declaracao";host.innerHTML=render(atual,grupo());document.body.append(host);await Promise.all([...host.querySelectorAll("img")].map(i=>i.decode().catch(()=>{throw Error("Não foi possível carregar o timbre. Tente novamente.");})));if(tok!==geracao||!host.isConnected||contexto.paciente()?.id!==id||!el("dialog").open)throw Error("Contexto alterado.");document.body.classList.add("ca-declaracao-imprimir");window.print();}catch(e){document.getElementById("documento-declaracao")?.remove();document.body.classList.remove("ca-declaracao-imprimir");mensagem(e.message);}finally{imprimindo=false;botoes();}}
function configurar(c){contexto=c;const dlg=el("dialog");if(!dlg)return;for(const id of ["btn-declaracao","btn-declaracao-ficha"])$(id)?.addEventListener("click",abrir);el("fechar").addEventListener("click",()=>dlg.close());dlg.addEventListener("close",()=>{if(!dlg.open)apagar();});el("tipo").addEventListener("change",alternar);el("ciclo").addEventListener("change",()=>atualizarDatas());for(const k of ["cpf","cns","cid"])el("incluir"+k).addEventListener("change",alternar);el("form").addEventListener("submit",e=>{e.preventDefault();previa();});el("form").addEventListener("input",e=>{if(e.target!==el("confirmado"))el("confirmado").checked=false;el("previa").replaceChildren();botoes();});el("imprimir").addEventListener("click",imprimir);window.addEventListener("afterprint",()=>{document.getElementById("documento-declaracao")?.remove();document.body.classList.remove("ca-declaracao-imprimir");});}
function atualizar(){if(!contexto)return;for(const id of ["btn-declaracao","btn-declaracao-ficha"]){const b=$(id);if(b)b.disabled=!contexto.pode();}}
const api={dataValida,extenso,grupos,validar,render,datasPeriodo,carregar,configurar,atualizar,apagar};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.DeclaracaoService=api;
})(typeof window!=="undefined"?window:globalThis);
