const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict");
let redirect=null,scope=null,cleanup=0,signOutError=null;
const window={location:{replace(x){redirect=x}},sb:{auth:{async signOut(opts){scope=opts.scope;return {error:signOutError}}}}};
vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"../js/auth.js"),"utf8"),{window,console,ROTAS_SISTEMA:{login:"index.html"}});
(async()=>{
 await window.AuthService.sair(()=>cleanup++);
 assert.equal(scope,"local");assert.equal(redirect,"index.html?saida=1");assert.equal(cleanup,1);
 redirect=null;signOutError={message:"offline"};
 await assert.rejects(window.AuthService.sair(()=>cleanup++),/Não foi possível/);
 assert.equal(redirect,null);assert.equal(cleanup,1);
 console.log("PASS — logout local, redirecionamento e tratamento de falha");
})().catch(e=>{console.error(e);process.exitCode=1});

const {test}=require("node:test");
test("retoma a sessão por categoria e não desloga por erro temporário",async()=>{
 let route=null,signouts=0,role={categoria:"enfermeiro",papel:"profissional"},sol={categoria:"enfermeiro",estado:"aprovado"},fail=false;
 const win={location:{replace(v){route=v}},sb:{auth:{getSession:async()=>({data:{session:{user:{id:"ficticio"}}},error:fail?{message:"offline"}:null}),signInWithPassword:async()=>({data:{user:{id:"ficticio"}},error:null}),signOut:async()=>{signouts++;return {error:null};}},from(table){return {select(){return this},eq(){return this},async maybeSingle(){return {data:table==="profissionais_autorizados"?role:sol,error:null}}}}}};
 vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"../js/auth.js"),"utf8"),{window:win,console,ROTAS_SISTEMA:{login:"index.html",painel:"ambulatorio.html"}});
 const a=win.AuthService;
 assert.equal(await a.redirecionarSeJaLogadoNaEntrada(),true);assert.equal(route,"ambulatorio.html");
 for(const categoria of ["tecnico","auxiliar"]){role.categoria=sol.categoria=categoria;await a.redirecionarSeJaLogadoNaEntrada();assert.equal(route,"equipe.html");}
 role={categoria:"enfermeiro",papel:"administrador"};sol=null;await a.redirecionarSeJaLogadoNaEntrada();assert.equal(route,"admin.html");
 await a.exigirAutenticacaoNoPainel();assert.equal(route,"admin.html");assert.equal(signouts,0);
 fail=true;await assert.rejects(a.exigirAutenticacaoNoPainel(),/Não foi possível verificar a sessão/);assert.equal(signouts,0);
});
