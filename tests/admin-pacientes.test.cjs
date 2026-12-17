const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
class El {
 constructor(){this.value="";this.hidden=false;this.textContent="";this.children=[];this.events={};}
 addEventListener(n,fn){this.events[n]=fn}
 append(...e){this.children.push(...e)}
 replaceChildren(){this.children=[]}
 scrollIntoView(){}
}
const els={};const $=id=>els[id]??=new El();
const p={id:"pac-ficticio",nome_completo:"Paciente fictício",cartao_sus:"000000000000001",situacao_atendimento:"em_atendimento",ciclo_atendimento:1,reincidencias:0,versao_situacao:0};
const eventos=[],calls=[];
let role="administrador";
function query(t){
 calls.push(t);const q={select(){return q},eq(){return q},gte(){return q},ilike(){return q},order(){return q},
 range:async()=>({data:t==="pacientes"?[{...p}]:eventos.map(e=>({...e})),count:t==="pacientes"?1:eventos.length,error:null}),
 single:async()=>({data:{...p},error:null})};
 return q;
}
const db={from:query,rpc:async(name,args)=>{
 assert.equal(name,"hgv_registrar_transicao");calls.push({...args});
 assert.equal(args.p_versao,p.versao_situacao);
 if(args.p_tipo==="alta"){assert.equal(args.p_reincidencia,null);p.situacao_atendimento="alta";}
 else{assert.equal(typeof args.p_reincidencia,"boolean");p.situacao_atendimento="em_atendimento";p.ciclo_atendimento++;p.reincidencias+=Number(args.p_reincidencia);}
 p.versao_situacao++;
 eventos.push({tipo:args.p_tipo,ciclo:p.ciclo_atendimento,reincidencia:args.p_reincidencia,registrado_em:"2026-12-17T15:00:00Z"});
 return {error:null};
}};
const Acessos={usuario:async()=>({id:"admin-teste"}),papel:async()=>role,elemento:(tag,t,cls)=>Object.assign(new El(),{tag,textContent:t,className:cls})};
const window={sb:db,confirm:()=>true};
const ctx=vm.createContext({window,Acessos,document:{getElementById:$},Date,Error,console});
vm.runInContext(fs.readFileSync(path.join(__dirname,"../js/admin-pacientes.js"),"utf8"),ctx);
const mod=vm.runInContext("AdminPacientes",ctx),tick=()=>new Promise(r=>setImmediate(r));const event={preventDefault(){}};
(async()=>{
 mod.mostrar({id:"admin-teste"});await tick();
 assert.equal($("admin-pacientes-lista").children.length,1);
 const abrir=()=>$("admin-pacientes-lista").children[0].children[1].children[0].events.click();
 await abrir();assert.equal($("admin-transicao-enviar").textContent,"Registrar alta");
 await $("admin-transicao").events.submit(event);await tick();
 assert.equal(p.situacao_atendimento,"alta");assert.equal(p.versao_situacao,1);
 await abrir();assert.equal($("admin-reincidencia").required,true);
 await $("admin-transicao").events.submit(event);assert.equal(p.versao_situacao,1);
 $("admin-reincidencia").value="sim";await $("admin-transicao").events.submit(event);await tick();
 assert.equal(p.ciclo_atendimento,2);assert.equal(p.reincidencias,1);assert.equal(eventos.length,2);
 await abrir();assert.equal($("admin-paciente-historico").children.length,2);
 mod.limpar();assert.equal($("admin-pacientes-lista").children.length,0);assert.equal($("admin-paciente-historico").children.length,0);
 role="profissional";const n=calls.length;mod.mostrar({id:"admin-teste"});await tick();
 assert.equal(calls.length,n);assert.equal($("admin-pacientes-lista").children.length,0);
 console.log("PASS — busca, alta, readmissão, reincidência obrigatória, histórico, limpeza e bloqueio de conta não administrativa (simulados).");
})().catch(e=>{console.error(e);process.exitCode=1});
