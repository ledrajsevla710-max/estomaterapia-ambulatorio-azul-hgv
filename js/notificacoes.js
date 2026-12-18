/* Notificações de atualização sem informações de pacientes; opção voluntária por aparelho. */
(function(){
 "use strict";
 const header=document.querySelector("header.topbar");
 if(!header||!window.sb)return;
 const area=document.createElement("details");area.className="ca-push no-print";area.hidden=true;area.open=false;
 const summary=document.createElement("summary");summary.textContent="Configurações de notificações";
 const painel=document.createElement("div");painel.className="ca-push-painel";
 const ativar=document.createElement("button");ativar.type="button";ativar.textContent="Ativar notificações no celular";
 const desativar=document.createElement("button");desativar.type="button";desativar.textContent="Desativar";desativar.hidden=true;
 const msg=document.createElement("p");msg.setAttribute("role","status");msg.setAttribute("aria-live","polite");
 painel.append(ativar,desativar,msg);area.append(summary,painel);
 const anchor=document.querySelector("footer.login-footer")||document.querySelector("main");
 if(anchor)anchor.after(area);else document.body.append(area);
 let reg=null,key=null,sub=null,busy=false;
 const suporte=("serviceWorker" in navigator)&&("PushManager" in window)&&("Notification" in window)&&window.isSecureContext;
 function erro(t){msg.textContent=t;}
 async function invoke(body){const {data,error}=await window.sb.functions.invoke("curativo-atualizacoes",{body});if(error||data?.error)throw Error("Serviço indisponível");return data;}
 function bytes(v){const raw=atob(v.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-v.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
 function locked(v){busy=v;ativar.disabled=v;desativar.disabled=v;}
 async function atualizar(){
  try{
   const {data}=await window.sb.auth.getSession();
   if(!data?.session){area.hidden=true;return;}
   if(!suporte){
    area.hidden=false;ativar.disabled=true;
    erro("Notificações em segundo plano indisponíveis neste navegador. No iPhone, instale o aplicativo na tela inicial e abra pelo ícone.");
    return;
   }
   const dataKey=await invoke({action:"key"});key=dataKey.publicKey;if(!key)return;
   await navigator.serviceWorker.register("./service-worker.js",{scope:"./",updateViaCache:"none"});
   reg=await navigator.serviceWorker.ready;
   sub=await reg.pushManager.getSubscription();
   area.hidden=false;desativar.hidden=!sub;
   ativar.textContent=sub?"Confirmar notificações neste aparelho":"Ativar notificações no celular";
   erro(sub?"Confirme para sincronizar a assinatura deste aparelho.":"Receba avisos de novas versões mesmo com o aplicativo fechado.");
  }catch(_){/* Sem sessão/autorização ou conexão, mantém o restante do app disponível. */}
 }
 ativar.addEventListener("click",async()=>{
  if(busy||!reg||!key)return;locked(true);let criada=false;
  try{
   const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
   if(permission!=="granted"){erro("Permita as notificações nas configurações do navegador para recebê-las.");return;}
   sub=await reg.pushManager.getSubscription();
   if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key)});criada=true;}
   await invoke({action:"subscribe",subscription:sub.toJSON()});
   desativar.hidden=false;ativar.hidden=true;ativar.textContent="Notificações ativadas";erro("Este aparelho está inscrito nos avisos de atualização.");area.open=false;
  }catch(_){
   if(criada&&sub){try{await sub.unsubscribe();}catch(_){}sub=null;}
   erro("Não foi possível ativar agora. Verifique a conexão e a permissão do navegador; depois tente novamente.");
  }finally{locked(false);}
 });
 desativar.addEventListener("click",async()=>{
  if(busy||!reg)return;locked(true);
  try{
   const atual=await reg.pushManager.getSubscription();
   if(atual){try{await invoke({action:"unsubscribe",endpoint:atual.endpoint});}catch(_){}await atual.unsubscribe();}
   sub=null;desativar.hidden=true;ativar.hidden=false;ativar.textContent="Ativar notificações no celular";erro("Notificações desativadas neste aparelho.");area.open=false;
  }catch(_){erro("Não foi possível desativar. Tente novamente.");}finally{locked(false);}
 });
 atualizar();
})();
