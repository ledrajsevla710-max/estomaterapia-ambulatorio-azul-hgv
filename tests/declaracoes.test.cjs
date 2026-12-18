const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),d=require("../js/declaracoes.js");
const p={id:"synthetic",nome_completo:"Paciente Exemplo"},u={nome_completo:"Profissional Exemplo",coren:"COREN-PI 000000",cargo:"Enfermeira Estomaterapeuta"};
const g=d.grupos([{data_admissao:"2026-06-11",ciclo_atendimento:1},{data_admissao:"2026-12-01",ciclo_atendimento:2}],[{data_atendimento:"2026-11-21",ciclo_atendimento:1},{data_atendimento:"2026-12-02",ciclo_atendimento:2},{data_atendimento:"2026-11-21",ciclo_atendimento:1}]);
const b={tipo:"paciente",paciente:p.nome_completo,assinante:u.nome_completo,coren:"000000",cargo:u.cargo,data:"2026-11-21",emissao:"2026-12-18",chegada:"08:30",saida:"09:15",atendimento:"curativo",confirmado:true};
const valid=(v,grupo=g[1])=>d.validar(v,grupo,u,p,"2026-12-18");
test("datas por extenso sem UTC e data inválida",()=>{assert.equal(d.extenso("2026-06-11"),"11 de junho de 2026");assert.equal(d.dataValida("2026-02-29"),false);assert.throws(()=>d.extenso("2026-13-02"));});
test("somente registro do paciente e ciclo, assinante e horários válidos",()=>{assert.ok(valid(b));for(const x of [{data:"2026-12-02"},{data:"2026-11-22"},{saida:"07:00"},{assinante:"Outra pessoa"},{coren:"999999"},{paciente:"Outra pessoa"},{confirmado:false}])assert.throws(()=>valid({...b,...x}));assert.throws(()=>d.validar(b,g[1],{...u,coren:"COREN-MA 000000"},p,"2026-12-18"));});
test("acompanhante requer necessidade confirmada",()=>{let a={...b,tipo:"acompanhante",acompanhante:"Pessoa Exemplo",parentesco:"Filha"};assert.throws(()=>valid(a));assert.ok(valid({...a,necessidade:true}));});
test("período requer admissão e data final registradas no mesmo ciclo",()=>{const x={...b,tipo:"periodo",admissao:"2026-06-11",final:"2026-11-21",frequencia:"Conforme os registros",incluirDatas:true};assert.ok(valid(x));assert.throws(()=>valid({...x,admissao:"2026-12-01"}));assert.throws(()=>valid({...x,final:"2026-12-02"}));assert.deepEqual(d.datasPeriodo(x,g[1]),["2026-11-21"]);const h=d.render(x,g[1]);assert.match(h,/admitido\(a\) neste serviço em 11 de junho de 2026/);assert.match(h,/não atesta incapacidade laboral/);});
test("opcionais não vazam; texto escapado; exemplos sem validade",()=>{let x={...b,cpf:"12345678901",cns:"100000000000001",cid:"TESTE",atendimento:"<img onerror=alert(1)>"};const h=d.render(x,g[1],{sample:true});assert.doesNotMatch(h,/12345678901|100000000000001|TESTE|<img onerror/);assert.match(h,/&lt;img/);assert.match(h,/SEM VALIDADE OFICIAL/);assert.throws(()=>valid({...x,incluirCid:true}));assert.match(d.render({...b,tipo:"periodo"},g[1],{blank:true}),/MODELO EM BRANCO/);});
test("consulta somente leitura filtrada por paciente",async()=>{let calls=[];let sb={from(t){return{select(c){calls.push([t,c]);return this},eq(k,v){assert.equal(k,"paciente_id");assert.equal(v,"synthetic");return this},order(){return this},range(){return Promise.resolve({data:t==="h"?[{data_admissao:"2026-06-11",ciclo_atendimento:1}]:[{data_atendimento:"2026-11-21",ciclo_atendimento:1}]})}}}};assert.deepEqual(await d.carregar(sb,{historico:"h",curativo:"c"},"synthetic"),[g[1]]);assert.equal(calls.length,2);});
test("integração não altera impressão existente nem abre sem autenticação",()=>{let h=fs.readFileSync("ambulatorio.html","utf8"),j=fs.readFileSync("js/painel.js","utf8");assert.match(h,/btn-declaracao-ficha/);assert.match(h,/js\/impressao\.js\?rev=8/);assert.ok(j.indexOf("AuthService.exigirAutenticacaoNoPainel")<j.indexOf("DeclaracaoService?.configurar"));assert.match(j,/DeclaracaoService\?\.apagar/);assert.match(j,/AuthService.verificarAutorizacao/);});

test("COREN-PI reconhece o formato cadastrado PI seguido de número",()=>{
 const perfil={...u,coren:"PI000000"};
 for(const registro of ["PI000000","COREN-PI 000000","000000"]){
 const x={...b,coren:registro};
 assert.ok(d.validar(x,g[1],perfil,p,"2026-12-18"));
 assert.match(d.render(x,g[1]),/COREN-PI 000000/);
 }
 assert.throws(()=>d.validar({...b,coren:"MA000000"},g[1],perfil,p,"2026-12-18"));
});
