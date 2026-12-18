const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
test("worker: mensagem genérica, não expõe conteúdo e abre o app",async()=>{
 const listeners=new Map(), scope="https://example.invalid/curativo/";let shown,opening,focus=0,closed=0;
 const self={registration:{scope,showNotification:async(...a)=>{shown=a}},clients:{matchAll:async()=>[],openWindow:async(u)=>{opening=u}},location:{origin:"https://example.invalid"},addEventListener:(n,f)=>listeners.set(n,f)};
 vm.runInNewContext(fs.readFileSync(path.join(root,"service-worker.js"),"utf8"),{self,URL,Response,fetch:async()=>{}});
 let p;const event={data:{json:()=>({version:"2026.12.18.3",title:"Dado pessoal",body:"Dado clínico"})},waitUntil:x=>{p=x}};
 listeners.get("push")(event);await p;assert.match(shown[0],/Curativo Azul/);assert.doesNotMatch(shown[1].body,/Dado/);assert.match(shown[1].tag,/2026.12.18.3/);
 listeners.get("notificationclick")({notification:{close(){closed++}},waitUntil:x=>{p=x}});await p;assert.equal(opening,scope+"index.html");assert.equal(closed,1);
 self.clients.matchAll=async()=>[{url:scope+"ambulatorio.html",focus:async()=>{focus++}}];opening=null;
 listeners.get("notificationclick")({notification:{close(){}},waitUntil:x=>{p=x}});await p;assert.equal(focus,1);assert.equal(opening,null);
});
test("inscrição depende de clique, autenticação e confirmação do servidor",async()=>{
 const source=fs.readFileSync(path.join(root,"js/notificacoes.js"),"utf8");
 const nodes=[];let queries=[],placement=null,permissionRequests=0,subscribes=0,backend=0,removed=0,sub=null;
 const mk=tag=>{const n={tag,hidden:false,events:{},append(...kids){this.children=kids},setAttribute(){},addEventListener(k,cb){this.events[k]=cb}};nodes.push(n);return n};
 const reg={pushManager:{getSubscription:async()=>sub,subscribe:async()=>{subscribes++;sub={endpoint:"https://fcm.googleapis.com/test",toJSON(){return {endpoint:this.endpoint}},unsubscribe:async()=>{removed++;sub=null;return true}};return sub;}}};
 const context={document:{querySelector:s=>{queries.push(s);return {after(node){placement={s,node}}}},createElement:mk},window:{isSecureContext:true,PushManager:function(){},Notification:{},sb:{auth:{getSession:async()=>({data:{session:{}}})},functions:{invoke:async(_,arg)=>{if(arg.body.action==="key")return{data:{publicKey:"AQ"}};backend++;return{data:{ok:true}}}}}},navigator:{serviceWorker:{register:async()=>reg,ready:Promise.resolve(reg)}},Notification:{permission:"default",requestPermission:async()=>{permissionRequests++;return "granted"}},atob,Uint8Array};
 vm.runInNewContext(source,context);await new Promise(r=>setImmediate(r));
 assert.equal(permissionRequests,0);assert.equal(subscribes,0);assert.equal(nodes[0].hidden,false);assert.equal(nodes[0].tag,"details");assert.equal(nodes[0].open,false);assert.equal(placement.s,"footer.login-footer");assert.equal(nodes[1].textContent,"Configurações de notificações");
 nodes[0].open=true;await nodes[3].events.click();assert.equal(permissionRequests,1);assert.equal(subscribes,1);assert.equal(backend,1);assert.equal(nodes[4].hidden,false);assert.equal(nodes[3].hidden,true);assert.equal(nodes[0].open,false);
 nodes[0].open=true;await nodes[4].events.click();assert.equal(backend,2);assert.equal(removed,1);assert.equal(nodes[4].hidden,true);assert.equal(nodes[3].hidden,false);assert.equal(nodes[0].open,false);
});
