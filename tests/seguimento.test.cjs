const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm"), fs = require("node:fs");
function iniciar() {
  const itens = new Map();
  function elemento() {
    return {id:"",children:[],dataset:{},append(...els){this.children.push(...els);},
      prepend(el){this.children.unshift(el);},replaceChildren(){this.children=[];},
      querySelectorAll(){return this.campos||[];}};
  }
  function obter(id) {
    if (!itens.has(id)) itens.set(id,elemento());
    return itens.get(id);
  }
  const window = {addEventListener(){}};
  const contexto = vm.createContext({window,document:{createElement:elemento,getElementById:obter},confirm:()=>true});
  for (const nome of ["seguimento","indicadores"])
    vm.runInContext(fs.readFileSync("js/"+nome+".js","utf8"),contexto);
  return {obter,elemento,window};
}
test("Medidas não misturam ciclos, posições ou locais e não transformam ausências em zero",()=>{
  const {window}=iniciar();
  const ficha=(c,local="pé",ciclo=1)=>({data_atendimento:"2026-01-01",ciclo_atendimento:ciclo,mensuracao_ferida_01:{c,local}});
  const grupos=window.Acompanhamento.series([ficha("1,2"),ficha(""),ficha("0"),ficha("2 cm"),
    ficha("3",""),ficha("1","mão"),ficha("2","pé",2),{...ficha("-2"),mensuracao_ferida_02:{local:"pé",c:"5"}}],"c");
  assert.equal(grupos.size,4);
  assert.deepEqual(Array.from([...grupos.values()][0],r=>r.valor),[1.2,0]);
});
test("Rascunho temporário respeita paciente, ciclo e versão e é removido ao sair",()=>{
  const {window,elemento,obter}=iniciar(), a=window.Acompanhamento;
  const s={cicloAtual:1,fichaAtualId:"x",versaoFicha:"v1"};
  let id="a";
  const form=obter("form-ficha-curativo"), campo=elemento();
  form.campos=[campo];
  a.iniciar({pc:()=>id,podeEditar:()=>true,ocupado:()=>false,fichaDirty:{},
    atualizarEstado(){},alerta(){},servicos:{curativo:s}});
  const [guardar,restaurar]=form.children[0].children;
  campo.value="teste";guardar.onclick();campo.value="";
  id="b";restaurar.onclick();assert.equal(campo.value,"");
  id="a";s.cicloAtual=2;restaurar.onclick();assert.equal(campo.value,"");
  s.cicloAtual=1;s.versaoFicha="v2";restaurar.onclick();assert.equal(campo.value,"");
  s.versaoFicha="v1";restaurar.onclick();assert.equal(campo.value,"teste");
  a.encerrar();campo.value="";restaurar.onclick();assert.equal(campo.value,"");
});
test("CSV aceita só totais e período e suprime grupos pequenos",()=>{
  const csv=iniciar().window.Indicadores.gerarCSV;
  const dados={pacientes:10,fichas:45,equipe:[{rotulo:"nome"}],municipios:["X"],id:"identificador"};
  assert.equal(csv("2026-12",dados),"Mes;Pacientes;Fichas\r\n2026-12;10;45\r\n");
  assert.equal(csv("2026-12",{...dados,pacientes:9}),null);
  assert.equal(csv("=1+1",dados),null);
});
test("Indicadores não reaparecem após encerrar o módulo durante uma consulta",async()=>{
  const {window,obter}=iniciar();
  let resolver;
  window.sb={rpc:()=>new Promise(resolve=>{resolver=resolve;})};
  const consulta=obter("indicadores-form").onsubmit({preventDefault(){}});
  window.Indicadores.limpar();
  resolver({data:{pacientes:15,fichas:25}});
  await consulta;
  assert.equal(obter("indicadores-resumo").children.length,0);
  assert.equal(obter("indicadores-csv").hidden,true);
});
