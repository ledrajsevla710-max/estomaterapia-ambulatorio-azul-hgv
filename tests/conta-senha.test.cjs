const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"../js/conta-senha.js"),"utf8");
async function setup(mode,overrides={},entrada={}){
 const nodes=new Map(),calls=[],user={id:"fake-id",email:"teste@example.invalid"};
 const $=id=>{if(!nodes.has(id))nodes.set(id,{value:"",hidden:true,handlers:{},addEventListener(n,fn){this.handlers[n]=fn},querySelector(){return this},reset(){this.value=""}});return nodes.get(id)};
 const auth={
 getUser:async()=>({data:{user}}),resetPasswordForEmail:async(...args)=>{calls.push(["reset",...args]);return {error:null}},
 signInWithPassword:async()=>{calls.push(["confirm"]);return {data:{user}}},
 updateUser:async()=>{calls.push(["update"]);return {error:null}},signOut:async()=>{calls.push(["exit"]);return {error:null}},
 setSession:async()=>({data:{session:{user}}}),...overrides};
 const window={ContaSenhaEntrada:{mode,...entrada},sb:{auth}};
 await vm.runInNewContext(src,{window,document:{getElementById:$},location:{href:"https://app.example.invalid/senha.html?modo="+mode},URL});
 const submit=async id=>$(id).handlers.submit({preventDefault(){},currentTarget:$(id)});
 const passwords=()=>{$("atual").value="senha-ficticia-atual";$("nova").value=$("confirmar").value="nova-senha-ficticia-123"};
 return {$,calls,submit,passwords};
}
test("recuperação solicita link sem revelar se conta existe",async()=>{const s=await setup("recuperar");s.$("email").value="teste@example.invalid";await s.submit("recuperar");assert.equal(s.calls[0][2].redirectTo,"https://app.example.invalid/senha.html?modo=nova");assert.match(s.$("status").textContent,/Se o e-mail estiver cadastrado/);});
test("troca autenticada confirma senha anterior e encerra sessões",async()=>{const s=await setup("alterar");s.passwords();await s.submit("alterar");assert.deepEqual(s.calls.map(x=>x[0]),["confirm","update","exit"]);assert.equal(s.$("nova").value,"");});
test("senha atual incorreta impede alteração",async()=>{const s=await setup("alterar",{signInWithPassword:async()=>({error:new Error("fictício")})});s.passwords();await s.submit("alterar");assert.equal(s.calls.length,0);assert.match(s.$("status").textContent,/confirmar a senha atual/);});
test("link sem token ou inválido não permite redefinir mesmo com sessão existente",async()=>{for(const [overrides,entry] of [[{},{}],[{setSession:async()=>({error:new Error("inválido")})},{access:"fake",refresh:"fake"}]]){const s=await setup("nova",overrides,entry);assert.equal(s.$("alterar").hidden,true);assert.match(s.$("titulo").textContent,/inválido/);assert.equal(s.calls.length,0);}});
test("recuperação válida redefine sem senha anterior",async()=>{const s=await setup("nova",{},{access:"fake",refresh:"fake"});s.passwords();await s.submit("alterar");assert.deepEqual(s.calls.map(x=>x[0]),["update","exit"]);});

test("limite mínimo de 8 caracteres e confirmação de senha",async()=>{const s=await setup("alterar");s.passwords();s.$("nova").value=s.$("confirmar").value="a".repeat(7);await s.submit("alterar");assert.equal(s.calls.length,0);s.$("nova").value=s.$("confirmar").value="a".repeat(8);await s.submit("alterar");assert.deepEqual(s.calls.map(x=>x[0]),["confirm","update","exit"]);});
