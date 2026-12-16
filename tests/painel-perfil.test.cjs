/* Regressão do painel: execução de seus manipuladores reais em DOM sintético, sem rede. */
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const els=[];const find=id=>els.find(e=>e.id===id);
function matches(el,sel){
 if(sel==="input,select,textarea,button")return ["INPUT","SELECT","TEXTAREA","BUTTON"].includes(el.tagName);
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
const window={addEventListener(){},dispatchEvent(){},confirm:()=>true,AssinaturaService:{registrarCanvas(){},limpar(){},carregarImagem(){},obterImagem(){return null;}}};
const ctx=vm.createContext({window,document,console,Date,Map,Set,JSON,Number,String,Object,Boolean,Array,Error,setTimeout,clearTimeout,Event:class{},TABELAS_DB:{perfis:"perfis_profissionais",pacientes:"pacientes",historico:"historico_feridas",curativo:"fichas_curativo"},dataLocal:()=>"2026-12-16",
 AuthService:{exigirAutenticacaoNoPainel:async()=>({id:"test-prof",email:"teste@example.invalid"})},
 ImpressaoService:{fichaAtiva:"historico",definirFichaAtiva(tipo){this.fichaAtiva=tipo;}}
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
 find("hist-data-admissao").value="2026-12-10";find("hist-estado-mental").value="Consciente";find("hist-observacoes").value="Somente teste";
 find("form-ficha-historico").fire("input");find("form-ficha-historico").fire("submit");await wait();
 assert.equal(find("painel-perfil").classList.contains("oculto"),false);
 assert.equal(window.__testDb.historico_feridas.length,0,"não pode salvar sem identificação");
 assert.equal(find("hist-data-admissao").value,"2026-12-10");
 find("perfil-nome").value="Profissional sintético";find("perfil-coren").value="TESTE";find("perfil-cargo").value="Teste";
 find("form-perfil-profissional").fire("submit");await wait();
 assert.equal(window.__testDb.perfis_profissionais.length,1);
 assert.equal(find("perfil-pendente").hidden,true);
 assert.equal(find("hist-observacoes").value,"Somente teste");
 find("form-ficha-historico").fire("submit");await wait();
 assert.equal(window.__testDb.historico_feridas.length,1);
 assert.equal(window.__testDb.historico_feridas[0].data_admissao,"2026-12-10");
 assert.equal(window.__testDb.historico_feridas[0].profissional_coren,"TESTE");
 find("btn-novo-curativo").click();find("cur-data-atendimento").value="2026-12-16";find("cur-avaliacao-enfermagem").value="Teste curativo";
 find("form-ficha-curativo").fire("input");find("form-ficha-curativo").fire("submit");await wait();
 assert.equal(window.__testDb.fichas_curativo.length,2);
 assert.equal(window.__testDb.fichas_curativo.at(-1).paciente_id,window.__testDb.historico_feridas[0].paciente_id);
 if(process.env.HGV_TEST_PAYLOAD==="1") console.log(JSON.stringify({perfil:window.__testDb.perfis_profissionais[0],historico:window.__testDb.historico_feridas[0],curativo:window.__testDb.fichas_curativo.at(-1)}));
 console.log("PASS — perfil ausente não trava campos; identificação exigida ao salvar; dados preservados; histórico e curativo salvos.");
})().catch(e=>{console.error(e);process.exitCode=1;});
