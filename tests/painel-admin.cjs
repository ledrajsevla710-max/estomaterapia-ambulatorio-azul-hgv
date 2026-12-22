const vm=require("node:vm"),assert=require("node:assert/strict"),fs=require("node:fs");
const path=require("node:path");
class El{
 constructor(){this.children=[];this.value="";}
 append(...a){this.children.push(...a)}
 prepend(e){this.children.unshift(e)}
 replaceChildren(){this.children=[]}
 addEventListener(){}
 setAttribute(k,v){this[k]=v}
 scrollIntoView(){}
}
const els={},get=id=>els[id]??=new El();
get("filtro").value="pendente";
const dados=Array.from({length:25},(_,i)=>({user_id:String(i),estado:i===24?"aprovado":"pendente",categoria:i===23?"tecnico":"enfermeiro",nome_completo:i===23?"João Silva":"Teste "+i,coren:"PI-"+(1000+i),criado_em:new Date().toISOString()}));
let listener;
const sb={auth:{onAuthStateChange:f=>listener=f,getUser:async()=>({data:{user:{id:"admin"}}})},
 rpc:async(_,args)=>{assert.ok(args.p_dados.ids.length<=20);return {data:[]}},
 from:()=>({select(){return this},eq(){return this},order(){return this},maybeSingle:async()=>({data:{papel:"administrador"}}),
 range:async(start,end)=>({data:dados.slice(start,end+1),count:dados.length}),
 limit:async()=>({data:[{solicitante:"23",administrador:"admin",estado_anterior:"pendente",estado_novo:"aprovado",ocorrido_em:new Date().toISOString()}]})})};
const ctx={window:{sb,addEventListener(){},scrollTo(){}},location:{hash:""},document:{getElementById:get,createElement:()=>new El(),querySelectorAll:()=>[]},matchMedia:()=>new El()};
const src=n=>fs.readFileSync(path.join(__dirname,"../js/"+n+".js"),"utf8");
(async()=>{
 await vm.runInNewContext(src("acessos")+"\n;"+src("admin"),ctx);
 assert.equal(get("solicitacoes").children.length,20);
 get("proxima").onclick();assert.equal(get("solicitacoes").children.length,4);
 for(const t of ["joao","COREN PI 1023"]){
   get("busca").value=t;get("busca").oninput();assert.equal(get("total").textContent,"1 cadastro");
   assert.equal(get("solicitacoes").children[0].children[0].children[0].textContent,"João Silva");
 }
 get("categoria-filtro").value="enfermeiro";get("categoria-filtro").onchange();
 assert.equal(get("total").textContent,"0 cadastros");
 get("limpar-filtros").onclick();assert.match(get("total").textContent,/25 cadastros/);
 get("resumo-acessos").children[2].onclick();assert.equal(get("total").textContent,"1 cadastro");
 assert.equal(get("auditoria").children[0].children[0].textContent,"João Silva");
 listener("SIGNED_OUT");assert.equal(get("area-admin").hidden,true);
 for(const id of ["solicitacoes","auditoria","resumo-acessos"])assert.equal(get(id).children.length,0);
 console.log("PASS painel Curativo Azul");
})().catch(e=>{console.error(e);process.exitCode=1});
