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
