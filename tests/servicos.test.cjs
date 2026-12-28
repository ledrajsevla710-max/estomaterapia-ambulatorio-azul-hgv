/* Testes gratuitos, sem dependências e sem acesso a dados reais. */
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const html=read("ambulatorio.html"),els=[];
for(const m of html.matchAll(/<(input|select|textarea)\b([^>]+)>/gi)){
 const attrs=Object.fromEntries([...m[2].matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g)].map(a=>[a[1],a[2]]));
 const el={tagName:m[1].toUpperCase(),id:attrs.id,type:attrs.type||m[1],name:attrs.name,value:attrs.value||"",checked:false,dataset:{},getAttribute:k=>attrs[k],attrs};
 for(const [k,v] of Object.entries(attrs))if(k.startsWith("data-"))el.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;
 els.push(el);
}
const find=id=>els.find(e=>e.id===id);
const formFields=prefix=>els.filter(e=>e.id?.startsWith(prefix)||e.name?.startsWith(prefix.replace("-","_"))||prefix==="cur-"&&(e.id?.startsWith("mens-")||e.attrs["data-material-chave"]!==undefined||e.attrs["data-cobertura-chave"]!==undefined));
const formFor=prefix=>({reset(){for(const e of formFields(prefix)){e.value=e.attrs.value||"";e.checked=false;}},querySelectorAll(){return formFields(prefix);}});
const document={addEventListener(){},getElementById(id){return find(id)||({"form-ficha-historico":formFor("hist-"),"form-ficha-curativo":formFor("cur-")})[id]||null;},
 querySelectorAll(sel){
   const attr=sel.match(/\[([\w-]+)(?:="([^"]*)")?\]/);
   let list=attr?els.filter(e=>e.attrs[attr[1]]!==undefined&&(attr[2]===undefined||e.attrs[attr[1]]===attr[2])):[];
   if(sel.endsWith(":checked"))list=list.filter(e=>e.checked);return list;
 }};
const window={addEventListener(){},PerfilProfissionalService:{perfilAtual:{nome_completo:"Profissional fictício",coren:"TESTE"},aplicarNaInterface(){}},AssinaturaService:{obterImagem(){return null;},carregarImagem(){},limpar(){}}};
const context=vm.createContext({window,document,console,Date,Map,Set,JSON,Number,String,Object,Boolean,Array,Error,TABELAS_DB:{pacientes:"pacientes",historico:"historico_feridas",curativo:"fichas_curativo"},dataLocal:()=>"2026-12-16"});
for(const p of ["tests/mock-supabase.js","js/pacientes.js","js/ficha-historico.js","js/ficha-curativo.js","js/consumo.js"])vm.runInContext(read(p),context,{filename:p});
window.sb=window.supabase.createClient();
(async()=>{
 const p=window.PacientesService,h=window.FichaHistoricoService,c=window.FichaCurativoService,cons=window.ConsumoPlanilha,prof={nome_completo:"Profissional de Teste",coren:"TESTE"};
 const lista=await p.listarPacientes();assert.equal(lista.total,1);
 const paciente=await p.salvarPaciente({nome_completo:"Teste novo",cartao_sus:"000000000000002"},"test-prof");
 assert(paciente.id);assert.equal((await p.listarPacientes("Teste novo")).total,1);
 assert.equal(p.pacienteSelecionado.id,paciente.id);
 assert.equal((await p.listarPacientes("000000000000002")).pacientes[0].id,paciente.id);
 p.novoPaciente();assert.equal(p.pacienteSelecionado,null);
 p.selecionarPaciente(await p.obterPaciente(paciente.id));
 assert.equal(find("pac-nome").value,"Teste novo");
 assert.equal(p.pacienteSelecionado.id,paciente.id);
 await assert.rejects(()=>p.salvarPaciente({nome_completo:"Duplicado",cartao_sus:"000000000000002"},"test-prof"),/já está cadastrado/);
 h.limparFormulario();find("hist-observacoes").value="Observação fictícia";find("hist-perilesao-preservada").value="nao";
 const primeira=await h.salvarFicha(paciente.id,"test-prof",prof);assert.equal(primeira.observacoes,"Observação fictícia");assert.equal(primeira.paciente_id,paciente.id);
 h.limparFormulario();find("hist-observacoes").value="Segundo registro";await h.salvarFicha(paciente.id,"test-prof",prof);
 assert.equal(window.__testDb.historico_feridas.length,2);
 h.preencherFormulario(primeira);assert.equal(find("hist-observacoes").value,"Observação fictícia");assert.equal(find("hist-perilesao-preservada").value,"nao");
 await assert.rejects(()=>h.salvarFicha("pac-01","test-prof",prof),/outro paciente/);
 c.limparFormulario();els.find(e=>e.attrs["data-material-chave"]==="gaze_esteril").value="3 pacotes";
 els.find(e=>e.attrs["data-cobertura-chave"]==="hidrocoloide").value="2 unidades";
 const cur=await c.salvarFicha(paciente.id,"test-prof",prof);assert.equal(cur.materiais_consumo.gaze_esteril,"3 pacotes");assert.equal(cur.paciente_id,paciente.id);
 assert.equal(window.__testDb.fichas_curativo.length,2);assert.equal(window.__testDb.fichas_curativo[0].materiais_consumo.gaze_esteril,"2 pacotes");
 const dados=cons.consolidar(window.__testDb.fichas_curativo);
 assert.equal(dados.resumo.find(x=>x.nome==="gaze_esteril").total,5);
 assert.equal(dados.resumo.filter(x=>x.nome==="hidrocoloide").length,2); // distintas unidades não são somadas.
 assert.equal(cons.interpretar("2 a 3 pacotes").quantidade,null);
 assert.equal(cons.interpretar("1,5 mL").quantidade,1.5);
 assert(cons.csv([["=1+1",3.5]]).includes("'=1+1"));
 // Um cadastro parcial não deve sobrescrever dados ausentes.
 const salvo=await p.salvarPaciente({nome_completo:"Teste parcial",observacoes_gerais:"Preservar",cidade:"X",estado:"PI"},"test-prof");
 const rev=await p.salvarPaciente({id:salvo.id,nome_completo:"Revisado",cidade:"",estado:""},"test-prof");
 assert.equal(rev.observacoes_gerais,"Preservar");
 assert.equal(rev.cidade,null);assert.equal(rev.estado,null);
 assert.notEqual(rev.updated_at,salvo.updated_at);
 p.selecionarPaciente(salvo);
 await assert.rejects(()=>p.salvarPaciente({id:salvo.id,nome_completo:"Aba antiga"},"test-prof"),/alterado/);
 assert.equal((await p.obterPaciente(salvo.id)).nome_completo,"Revisado");
 await h.salvarFicha(paciente.id,"test-prof",prof);
 h.preencherFormulario(primeira);
 await assert.rejects(()=>h.salvarFicha(paciente.id,"test-prof",prof),/alterada/);
 window.Acompanhamento={ativo:true};
 find("cur-data-atendimento").value="2026-12-16";
 find("cur-retorno").value="2026-12-15";
 await assert.rejects(()=>c.salvarFicha(paciente.id,"test-prof",prof),/posterior/);
 find("cur-retorno").value="2026-12-18";
 find("cur-cicatrizada").checked=true;
 const atual=await c.salvarFicha(paciente.id,"test-prof",prof);
 assert.equal(atual.retorno_em,"2026-12-18");assert.equal(atual.cicatrizacao_completa,true);
 c.preencherFormulario(cur);
 await assert.rejects(()=>c.salvarFicha(paciente.id,"test-prof",prof),/alterada/);
 console.log("PASS — catálogo, cadastro, duplicidade, histórico (criar/carregar), curativos, preservação de registros e agregação/CSV.");
})().catch(e=>{console.error(e);process.exitCode=1;});
