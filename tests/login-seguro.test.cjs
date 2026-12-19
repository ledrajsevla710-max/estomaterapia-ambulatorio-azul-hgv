const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=p=>fs.readFileSync(p,"utf8");
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
test("config grava tokens só na sessão e remove chave antiga persistente",()=>{
 const local=storage(),tab=storage();let cfg,key;
 const sdk={createClient(url,anon,options){cfg=options.auth;key=cfg.storageKey;return {auth:{}}}};
 const win={supabase:sdk,sessionStorage:tab,localStorage:local};const src=read("js/config.js");
 vm.runInNewContext(src,{window:win,supabase:sdk,URL,console,Date});
 assert.equal(cfg.storage,tab);assert.match(key,/-sessao-tab-v1$/);const old=key.replace("-sessao-tab-v1","");
 local.setItem(old,"token-antigo");
 vm.runInNewContext(src,{window:win,supabase:sdk,URL,console,Date});
 assert.equal(local.getItem(old),null);cfg.storage.setItem(key,"teste-ficticio");assert.equal(tab.getItem(key),"teste-ficticio");assert.equal(local.getItem(key),null);
});
test("entrada pública exige ação no formulário e não retoma automaticamente",()=>{
 const input=read("index.html");if(fs.existsSync("login.html")){const s=read("js/sessao.js");assert.doesNotMatch(s,/autoTentado|continuar\.onclick=abrir/);assert.match(read("login.html"),/id="form-login"/);}
 else{assert.doesNotMatch(input,/await retomar\(\)|AuthService\.redirecionarSeJaLogadoNaEntrada/);assert.match(input,/AuthService\.entrarComEmailSenha/);}
});
