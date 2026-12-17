/* Regressão do painel: execução de seus manipuladores reais em DOM sintético, sem rede. */
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const els=[];const find=id=>els.find(e=>e.id===id);
function matches(el,sel){
 if(sel==="input,select,textarea,button"||sel==="input,select,textarea")return sel.split(",").includes(el.tagName.toLowerCase());
 if(sel===".aba-btn")return el.classList.contains("aba-btn");
 const attr=sel.match(/\[([\w-]+)(?:="([^"]*)")?\]/);
 if(!attr)return false;
 return el.attrs[attr[1]]!==undefined&&(attr[2]===undefined||el.attrs[attr[1]]===attr[2])&&(!sel.endsWith(":checked")||el.checked);
}
class El{
 constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.id=attrs.id||"";this.type=attrs.type||"";this.value=attrs.value||"";this.checked=false;this.disabled=false;this.hidden=false;this.dataset={};this.style={};this.children=[];this.events={};this.textContent="";this.classes=new Set((attrs.class||"").split(/\s+/));this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),contains:x=>this.classes.has(x),toggle:x=>this.classes.has(x)?this.classes.delete(x):this.classes.add(x)};for(const [k,v] of Object.entries(attrs))if(k.startsWith("data-"))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v; }
 addEventListener(name,fn){(this.events[name]||=[]).push(fn);}
 fire(name){for(const f of this.events[name]||[])f({target:this,preventDefault(){},stopImmediatePropagation(){}});}
 click(){this.fire("click");}
 getAttribute(k){return this.attrs[k];}
 setAttribute(k,v){this.attrs[k]=v;}
 append(...x){this.children.push(...x);}
 replaceChildren(){this.children=[];}
 querySelectorAll(sel){return this.children.filter(e=>matches(e,sel));}
 reset(){for(const e of this.children){e.value=e.attrs.value||"";e.checked=false;}}
 scrollIntoView(){}
 focus(){}
}
let form=null;
for(const m of read("ambulatorio.html").matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*?)>/gi)){
 const [_,closing,tag,raw]=m;if(closing){if(tag==="form")form=null;continue;}
 const attrs=Object.fromEntries([...raw.matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g)].map(a=>[a[1],a[2]]));
 if(!attrs.id&&!["input","select","textarea","button"].includes(tag))continue;
 const el=new El(tag,attrs);els.push(el);
 if(tag==="form")form=el;else if(form)form.children.push(el);
}
const document={getElementById:find,querySelectorAll:s=>els.filter(e=>matches(e,s)),createElement:t=>new El(t)};
const window={addEventListener(){},dispatchEvent(){},confirm:()=>true,AssinaturaService:{imagens:{hist:null,cur:null},registrarCanvas(){},limpar(k){this.imagens[k]=null;},carregarImagem(k,v){this.imagens[k]=v;},obterImagem(k){return this.imagens[k];}}};
const ctx=vm.createContext({window,document,console,Date,Map,Set,JSON,Number,String,Object,Boolean,Array,Error,setTimeout,clearTimeout,Event:class{},TABELAS_DB:{perfis:"perfis_profissionais",pacientes:"pacientes",historico:"historico_feridas",curativo:"fichas_curativo"},dataLocal:()=>"2026-12-16",
 AuthService:{exigirAutenticacaoNoPainel:async()=>({id:"test-prof",email:"teste@example.invalid"})},
 ImpressaoService:{fichaAtiva:"historico",cancelamentos:0,cancelarPendente(){this.cancelamentos++;},definirFichaAtiva(tipo){this.fichaAtiva=tipo;}}
});
ctx.AssinaturaService=window.AssinaturaService;
for(const f of ["tests/mock-supabase.js","js/perfil-profissional.js","js/pacientes.js","js/ficha-historico.js","js/ficha-curativo.js"])vm.runInContext(read(f),ctx,{filename:f});
window.sb=window.supabase.createClient();
window.__testDb.perfis_profissionais.length=0;
window.__testDb.solicitacoes_profissionais=[];
const wait=()=>new Promise(r=>setTimeout(r,15));
(async()=>{
 await vm.runInContext(read("js/painel.js"),ctx,{filename:"js/painel.js"});await wait();
 assert.equal(find("hist-data-admissao").disabled,true);
 find("btn-novo-paciente").click();find("pac-nome").value="Paciente sintético novo";find("pac-sus").value="000000000000009";find("form-paciente").fire("submit");await wait();
 assert.equal(find("hist-data-admissao").disabled,false,"data de admissão deve estar disponível sem perfil");
 assert.equal(find("hist-estado-mental").disabled,false,"seleção da ficha deve estar disponível");
 assert.equal(find("btn-salvar-hist").disabled,false,"botão salvar deve explicar a pendência, não ficar bloqueado");
 find("hist-data-admissao").value="2026-12-10";find("hist-estado-mental").value="Consciente";find("hist-observacoes").value="Somente teste";find("hist-medicacoes-uso").checked=true;find("hist-peso").value="70";find("hist-numero-feridas").value="3";
 find("form-ficha-historico").fire("input");find("form-ficha-historico").fire("submit");await wait();
 assert.equal(find("painel-perfil").classList.contains("oculto"),false);
 assert.equal(window.__testDb.historico_feridas.length,0,"não pode salvar sem identificação");
 assert.equal(find("hist-data-admissao").value,"2026-12-10");
 find("perfil-nome").value="Profissional sintético";find("perfil-coren").value="TESTE";find("perfil-cargo").value="Teste";
 find("form-perfil-profissional").fire("submit");await wait();
 assert.equal(window.__testDb.perfis_profissionais.length,1);
 assert.equal(find("perfil-pendente").hidden,true);
 assert.equal(find("hist-observacoes").value,"Somente teste");
 window.AssinaturaService.imagens.hist="assinatura-sintetica-hist";
 find("form-ficha-historico").fire("submit");await wait();
 assert.equal(window.__testDb.historico_feridas.length,1);
 assert.equal(find("alerta-global").textContent,"");
 assert.equal(find("estado-ficha").textContent,"Paciente: Paciente sintético novo");
 assert.equal(find("btn-imprimir-hist").disabled,false);
 assert.equal(window.__testDb.historico_feridas[0].data_admissao,"2026-12-10");
 assert.equal(window.__testDb.historico_feridas[0].profissional_coren,"TESTE");
 find("btn-novo-curativo").click();find("cur-data-atendimento").value="2026-12-16";find("cur-avaliacao-enfermagem").value="Teste curativo";
 find("form-ficha-curativo").fire("input");window.AssinaturaService.imagens.cur="assinatura-sintetica-cur";els.find(e=>e.attrs["data-material-chave"]==="gaze_esteril").value="3 pacotes";find("form-ficha-curativo").fire("submit");await wait();
 assert.equal(window.__testDb.fichas_curativo.length,2);
 assert.equal(window.__testDb.fichas_curativo.at(-1).paciente_id,window.__testDb.historico_feridas[0].paciente_id);
 const idAntigo=window.__testDb.historico_feridas[0].paciente_id;
 const original=JSON.stringify(window.__testDb.historico_feridas[0]);
 const originalCur=JSON.stringify(window.__testDb.fichas_curativo.at(-1));
 const idOutro="pac-sem-atendimento";
 window.__testDb.pacientes.push({id:idOutro,nome_completo:"Outro paciente sintético",cartao_sus:"000000000000008"});
 find("btn-ver-todos").click();await wait();
 const row=find("resultados-busca").children.find(r=>r.children[0]?.children[0]?.textContent==="Outro paciente sintético");
 assert(row);row.children[1].click();await wait();
 assert.equal(window.PacientesService.pacienteSelecionado.id,idOutro);
 assert.equal(find("estado-ficha").textContent,"Paciente: Outro paciente sintético · Novo atendimento");
 assert.equal(find("alerta-global").textContent,"");
 assert.equal(find("atendimentos-status").textContent,"Nenhuma ficha.");
 assert.equal(find("hist-observacoes").value,"");
 assert.equal(find("hist-estado-mental").value,"");
 assert.equal(find("hist-medicacoes-uso").checked,false);
 assert.equal(find("hist-peso").value,"");
 assert.equal(find("hist-numero-feridas").value,"");
 assert.equal(find("cur-avaliacao-enfermagem").value,"");
 assert.equal(els.find(e=>e.attrs["data-material-chave"]==="gaze_esteril").value,"");
 assert.equal(window.AssinaturaService.imagens.hist,null);
 assert.equal(window.AssinaturaService.imagens.cur,null);
 assert.equal(window.FichaHistoricoService.fichaAtualId,null);
 assert.equal(window.FichaCurativoService.fichaAtualId,null);
 assert.equal(window.FichaHistoricoService.pacienteAtualId,idOutro);
 assert.equal(find("btn-imprimir-hist").disabled,true);
 assert.equal(find("btn-imprimir-cur").disabled,true);
 await assert.rejects(()=>window.FichaHistoricoService.salvarFicha(idAntigo,"test-prof",window.PerfilProfissionalService.perfilAtual),/outro paciente/);
 assert.equal(JSON.stringify(window.__testDb.historico_feridas[0]),original);
 assert.equal(JSON.stringify(window.__testDb.fichas_curativo.at(-1)),originalCur);
 // Abrir novamente o paciente antigo não carrega uma ficha passada sem ação explícita.
 const oldRow=find("resultados-busca").children.find(r=>r.children[0]?.children[0]?.textContent==="Paciente sintético novo");
 oldRow.children[1].click();await wait();
 assert.equal(find("hist-observacoes").value,"");assert.equal(find("atendimentos-status").textContent,"2 fichas");
 const abrir=find("lista-atendimentos").children.find(r=>r.children[1]?.textContent==="Abrir ficha");
 abrir.children[1].click();await wait();
 assert.equal(find("hist-observacoes").value,"Somente teste");
 assert.equal(window.FichaHistoricoService.pacienteAtualId,idAntigo);
 console.log("PASS — troca entre pacientes, limpeza das duas fichas e assinaturas, impressão bloqueada, histórico antigo preservado e aberto apenas sob demanda.");
 if(process.env.HGV_TEST_PAYLOAD==="1") console.log(JSON.stringify({perfil:window.__testDb.perfis_profissionais[0],historico:window.__testDb.historico_feridas[0],curativo:window.__testDb.fichas_curativo.at(-1)}));
 console.log("PASS — perfil ausente não trava campos; identificação exigida ao salvar; dados preservados; histórico e curativo salvos.");
 const cadastro=window.__testDb.pacientes.find(p=>p.id===idAntigo);
 cadastro.situacao_atendimento="alta";cadastro.ciclo_atendimento=1;cadastro.reincidencias=0;
 find("btn-ver-todos").click();await wait();
 const selecionarAntigo=()=>find("resultados-busca").children.find(r=>r.children[0]?.children[0]?.textContent==="Paciente sintético novo").children[1].click();
 selecionarAntigo();await wait();
 assert.equal(find("btn-novo-historico").disabled,true);
 assert.equal(find("btn-novo-curativo").disabled,true);
 assert.match(find("estado-ficha").textContent,/Alta · somente leitura/);
 find("lista-atendimentos").children.find(r=>r.children[1]?.textContent==="Abrir ficha").children[1].click();await wait();
 assert.equal(find("hist-observacoes").value,"Somente teste");
 assert.equal(find("hist-observacoes").disabled,true);
 assert.equal(find("btn-imprimir-hist").disabled,false);
 cadastro.situacao_atendimento="em_atendimento";cadastro.ciclo_atendimento=2;cadastro.reincidencias=1;
 selecionarAntigo();await wait();
 assert.equal(find("btn-novo-historico").disabled,false);
 assert.equal(find("hist-observacoes").value,"");
 find("lista-atendimentos").children.find(r=>r.children[1]?.textContent==="Abrir ficha").children[1].click();await wait();
 assert.equal(find("hist-observacoes").disabled,true,"Ficha de ciclo anterior deve ficar somente leitura");
 find("btn-novo-historico").click();
 assert.equal(find("hist-observacoes").disabled,false);
 assert.equal(find("hist-observacoes").value,"");
 find("hist-observacoes").value="Ciclo sintético 2";find("form-ficha-historico").fire("input");find("form-ficha-historico").fire("submit");await wait();
 assert.equal(window.__testDb.historico_feridas.at(-1).ciclo_atendimento,2);
 assert.equal(JSON.stringify(window.__testDb.historico_feridas[0]),original);
 console.log("PASS — alta bloqueia novas fichas, permite impressão antiga; readmissão cria ficha em novo ciclo.");

})().catch(e=>{console.error(e);process.exitCode=1;});

