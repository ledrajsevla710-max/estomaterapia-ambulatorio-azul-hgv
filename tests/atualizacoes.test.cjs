const { test }=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const codigo=fs.readFileSync(path.join(root,"js/atualizacoes.js"),"utf8");
const release=JSON.parse(fs.readFileSync(path.join(root,"versao.json"),"utf8"));
const flush=()=>new Promise(r=>setImmediate(r));
function mock({local=release.versao,seen=null,remote=release}={}){
 const listeners={},nodes=[];
 const el=()=>{const n={hidden:false,textContent:"",children:[],events:{},append(...items){this.children.push(...items)},setAttribute(){},addEventListener(k,cb){this.events[k]=cb}};nodes.push(n);return n};
 let section,replacement,confirmations=0,allow=true;const storage=new Map();if(seen)storage.set("curativo-azul:versao-lida",seen);
 let next=remote;
 vm.runInNewContext(codigo,{
 document:{currentScript:{dataset:{versao:local},src:"https://test.example/app/js/atualizacoes.js?v=1"},createElement:el,querySelector:()=>({after(n){section=n}}),visibilityState:"visible",addEventListener(k,cb){listeners[k]=cb}},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
 window:{addEventListener(k,cb){listeners[k]=cb},setInterval(cb){listeners.interval=cb},confirm(){confirmations++;return allow}},
 location:{href:"https://test.example/app/ambulatorio.html",replace(v){replacement=v}},URL,
 fetch:async (url,opt)=>{assert.equal(url.href,"https://test.example/app/versao.json");assert.equal(opt.cache,"no-store");return{ok:true,json:async()=>next}}
 });
 return {section,nodes,listeners,storage,get replacement(){return replacement},get confirmations(){return confirmations},setAllow(v){allow=v},setRemote(v){next=v}};
}
test("versão atual: aviso e reconhecimento persistente",async()=>{
 const a=mock();await flush();assert.equal(a.section.hidden,false);assert.equal(a.nodes[2].textContent,release.titulo);a.nodes[5].events.click();assert.equal(a.section.hidden,true);assert.equal(a.storage.get("curativo-azul:versao-lida"),release.versao);
 const b=mock({seen:release.versao});await flush();assert.equal(b.section.hidden,true);
});
test("versão antiga: não recarrega até confirmação explícita",async()=>{
 const a=mock({local:"2026.12.17.1"});await flush();assert.equal(a.section.hidden,false);assert.match(a.nodes[2].textContent,/Nova atualização/);assert.equal(a.replacement,undefined);a.setAllow(false);a.nodes[5].events.click();assert.equal(a.replacement,undefined);a.setAllow(true);a.nodes[5].events.click();assert.match(a.replacement,/versao=2026.12.18.5/);assert.equal(a.confirmations,2);
});
test("detecta atualização nova ao voltar e ignora manifesto anterior à página",async()=>{
 const a=mock({seen:release.versao});await flush();assert.equal(a.section.hidden,true);
 a.setRemote({...release,versao:"2026.12.18.6"});await a.listeners.focus();assert.equal(a.section.hidden,false);a.nodes[6].events.click();assert.equal(a.section.hidden,true);await a.listeners.interval();assert.equal(a.section.hidden,true);
 a.setRemote({...release,versao:"2026.12.18.7"});await a.listeners.focus();assert.equal(a.section.hidden,false);
 const b=mock({local:"2026.12.18.6"});await flush();assert.equal(b.section.hidden,true);
});
test("telas principais incluem a versão corrente e aviso",()=>{
 for(const p of ["index.html","ambulatorio.html","cadastro-profissional.html","equipe.html","admin.html"]){
  const html=fs.readFileSync(path.join(root,p),"utf8");assert.ok(html.includes('data-versao="'+release.versao+'"'));assert.match(html,/js\/atualizacoes\.js/);assert.match(html,/css\/atualizacoes\.css/);
 }
});
test("cadastro informa email existente e mantém consulta à solicitação",async()=>{
 let status;
 const els={};const $=id=>els[id]??=( {value:"",hidden:false,reportValidity:()=>true});
 $("email").value="teste@example.invalid";$("senha").value="SenhaFicticia123!";
 const fonte=fs.readFileSync(path.join(root,"js/cadastro-profissional.js"),"utf8");
 await vm.runInNewContext(fonte,{document:{getElementById:$,querySelectorAll:()=>[]},Acessos:{usuario:async()=>null,mensagem:(_,t)=>{status=t}},window:{sb:{auth:{signUp:async()=>({error:{code:"user_already_exists",status:422}})}}},location:{href:"https://test.example/app/cadastro-profissional.html"},URL});
 await $("criar").onclick();await flush();assert.match(status,/já possui uma conta/);assert.match(status,/Entrar \/ consultar solicitação/);assert.equal($("senha").value,"");
});

test("cadastro retomado somente com autenticação correta; nova conta aguarda aprovação",async()=>{
 for(const duplicada of [true,false]){
  let status,login=0,rpc=0;
  const els={};const $=id=>els[id]??=({value:"",hidden:false,reportValidity:()=>true});
  $("email").value="teste@example.invalid";$("senha").value="SenhaFicticia123!";
  const user={id:"test"};
  const fonte=fs.readFileSync(path.join(root,"js/cadastro-profissional.js"),"utf8");
  await vm.runInNewContext(fonte,{
   document:{getElementById:$,querySelectorAll:()=>[]},
   Acessos:{usuario:async()=>null,papel:async()=>null,entrar:async(email,senha)=>{assert.equal(email,"teste@example.invalid");assert.equal(senha,"SenhaFicticia123!");login++;return user},mensagem:(_,t)=>{status=t},estados:{pendente:"Pendente"}},
   window:{sb:{auth:{signUp:async()=>duplicada?{error:{code:"user_already_exists"}}:{data:{session:{},user}}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})})}),rpc:async()=>{rpc++;return{}}}},
   location:{href:"https://test.example/app/cadastro-profissional.html"},URL
  });
  await $("criar").onclick();await flush();assert.equal(login,duplicada?1:0);assert.equal(rpc,0);assert.equal($("solicitar").hidden,false);assert.match(status,/solicitar acesso/);assert.equal($("painel").hidden,true);
 }
});
