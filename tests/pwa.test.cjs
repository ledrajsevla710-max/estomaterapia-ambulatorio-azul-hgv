const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root,"js/instalacao.js"),"utf8");
function mock(ua,standalone=false) {
  const handlers = new Map(), buttons = new Map();
  const area = {hidden:false};
  const btn = {disabled:false,expanded:"false",setAttribute(_,v){this.expanded=v},addEventListener(k,v){buttons.set(k,v)}};
  const help = {hidden:true,textContent:""};
  let register;
  vm.runInNewContext(source,{
    document:{getElementById:id=>({"app-install":area,"app-install-btn":btn,"app-install-ajuda":help}[id])},
    window:{matchMedia:()=>({matches:standalone,addEventListener(){}}),addEventListener:(name,fn)=>handlers.set(name,fn),isSecureContext:true},
    navigator:{userAgent:ua,platform:"",maxTouchPoints:0,serviceWorker:{register(...args){register=args;return Promise.resolve()}}}
  });
  return {handlers,buttons,area,btn,help,get register(){return register}};
}
test("manifesto com ícones PNG corretos e escopo relativo",()=>{
 const m=JSON.parse(fs.readFileSync(path.join(root,"manifest.webmanifest")));
 assert.equal(m.start_url,"./index.html");assert.equal(m.scope,"./");assert.equal(m.display,"standalone");
 for(const i of m.icons){const b=fs.readFileSync(path.join(root,i.src));assert.equal(b.toString("hex",0,8),"89504e470d0a1a0a"); assert.equal(i.sizes,b.readUInt32BE(16)+"x"+b.readUInt32BE(20));}
 assert.ok(m.icons.some(i=>i.purpose==="maskable"));
});
test("tela inicial e painel incluem banner, CSS, script e manifesto",()=>{
 for(const p of ["index.html","ambulatorio.html"]){const h=fs.readFileSync(path.join(root,p),"utf8");
 assert.match(h,/rel="manifest" href="manifest\.webmanifest(?:\?v=\d+)?"/);assert.match(h,/id="app-install-btn"/);assert.match(h,/js\/instalacao\.js/);assert.match(h,/no-print/);}
 const h=fs.readFileSync(path.join(root,"index.html"),"utf8");
 assert.ok(h.indexOf('id="app-install"')<h.indexOf('class="login-wrapper"'));
 assert.match(h,/AuthService\.entrarComEmailSenha/);
});
test("orientação Android, iPhone, toggle e instalação já concluída",async()=>{
 const android=mock("Android"); await android.buttons.get("click")();assert.match(android.help.textContent,/Chrome/);assert.equal(android.help.hidden,false);await android.buttons.get("click")();assert.equal(android.help.hidden,true);assert.equal(android.register[0],"./service-worker.js");
 const ios=mock("iPhone");await ios.buttons.get("click")();assert.match(ios.help.textContent,/Safari/);
 assert.equal(mock("Android",true).area.hidden,true);
});
test("prompt nativo, cancelamento e evento appinstalled",async()=>{
 const s=mock("Android");let called=0, prevented=0;
 s.handlers.get("beforeinstallprompt")({preventDefault(){prevented++},prompt:async()=>{called++},userChoice:Promise.resolve({outcome:"accepted"})});
 await s.buttons.get("click")();assert.equal(called,1);assert.equal(prevented,1);assert.equal(s.btn.disabled,false);assert.match(s.help.textContent,/Conclua/);
 s.handlers.get("appinstalled")();assert.equal(s.area.hidden,true);
 const c=mock("Android");c.handlers.get("beforeinstallprompt")({preventDefault(){},prompt:async()=>{},userChoice:Promise.resolve({outcome:"dismissed"})});await c.buttons.get("click")();assert.match(c.help.textContent,/não concluída/);
});
test("worker não intercepta dados clínicos e fornece mensagem offline só para navegação",async()=>{
 const handlers=new Map(), scope="https://test.example/curativo/";
 vm.runInNewContext(fs.readFileSync(path.join(root,"service-worker.js"),"utf8"),{
  self:{location:{origin:"https://test.example"},registration:{scope},addEventListener:(k,v)=>handlers.set(k,v)},URL,Response,
  fetch:async()=>{throw new Error("offline")}
 });
 let response;
 for(const request of [{method:"POST",mode:"navigate",url:scope+"index.html"},{method:"GET",mode:"cors",url:scope+"api"},{method:"GET",mode:"navigate",url:"https://other.example/"},{method:"GET",mode:"navigate",url:"https://test.example/other/"}]){
  handlers.get("fetch")({request,respondWith:p=>{response=p}});assert.equal(response,undefined);
 }
 handlers.get("fetch")({request:{method:"GET",mode:"navigate",url:scope+"index.html"},respondWith:p=>{response=p}});const r=await response;assert.equal(r.status,503);assert.match(await r.text(),/não ficam disponíveis offline/);assert.equal(r.headers.get("Cache-Control"),"no-store");
});
