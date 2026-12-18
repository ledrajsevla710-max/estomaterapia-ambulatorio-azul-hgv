import webPush from "npm:web-push@3.6.7";
const base = Deno.env.get("SUPABASE_URL")!;
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const origin="https://ledrajsevla710-max.github.io";
const app=origin+"/estomaterapia-ambulatorio-azul-hgv/";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Content-Type":"application/json","Cache-Control":"no-store"};
const respond=(data:unknown,status=200)=>new Response(JSON.stringify(data),{headers,status});
const validVersion=(v:unknown)=>typeof v==="string"&&/^\d{4}\.\d{2}\.\d{2}\.\d{1,6}$/.test(v);
async function rpc(action:string,data:Record<string,unknown>={}){
 const r=await fetch(base+"/rest/v1/rpc/hgv_push_backend",{method:"POST",headers:{"apikey":service,"Authorization":"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_acao:action,p_dados:data}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error("Database operation failed");
 return r.json();
}
async function release(){
 const r=await fetch(app+"versao.json?t="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(10000),redirect:"error"});if(!r.ok)throw Error("Release unavailable");
 const v=await r.json();if(!validVersion(v.versao))throw Error("Invalid release");return v;
}
async function config(){
 let c=await rpc("config");
 if(!c.publicKey||!c.privateKey){c=await rpc("init",webPush.generateVAPIDKeys());}
 return c;
}
function safeEqual(a:string,b:string){if(!a||!b||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
function allowedEndpoint(raw:unknown){
 if(typeof raw!=="string"||raw.length>2048)return false;
 try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&u.pathname!=="/"&&(
 u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname.endsWith(".push.services.mozilla.com")||u.hostname.endsWith(".push.apple.com")||u.hostname.endsWith(".notify.windows.com")
 );}catch{return false;}
}
function validSub(s:any){return s&&allowedEndpoint(s.endpoint)&&/^[A-Za-z0-9_-]{87}$/.test(s.keys?.p256dh??"")&&/^[A-Za-z0-9_-]{22}$/.test(s.keys?.auth??"");}
async function dispatch(c:any){
 const v=await release(), rows=await rpc("pending",{version:v.versao});
 const payload=JSON.stringify({title:"Curativo Azul: nova atualização",body:"Uma nova versão está disponível. Abra o aplicativo para conferir as melhorias.",version:v.versao});
 let sent=0, gone=0, failed=0;
 for(let start=0;start<rows.length;start+=5){
  await Promise.all(rows.slice(start,start+5).map(async (d:any)=>{
   if(!allowedEndpoint(d.endpoint)){await rpc("gone",{uid:d.usuario,endpoint:d.endpoint});gone++;return;}
   try{
    await webPush.sendNotification({endpoint:d.endpoint,keys:{p256dh:d.chave,auth:d.segredo}},payload,{TTL:86400,timeout:7000,vapidDetails:{subject:app,publicKey:c.publicKey,privateKey:c.privateKey}});
    await rpc("sent",{uid:d.usuario,endpoint:d.endpoint,version:v.versao});sent++;
   }catch(e:any){if(e?.statusCode===404||e?.statusCode===410){await rpc("gone",{uid:d.usuario,endpoint:d.endpoint});gone++;}else failed++;}
  }));
 }
 return {version:v.versao,sent,gone,failed};
}
Deno.serve(async(req)=>{
 const from=req.headers.get("origin");
 if(from&&from!==origin)return respond({error:"Origin denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{headers,status:204});
 if(req.method!=="POST")return respond({error:"Method not allowed"},405);
 try{
  const cron=req.headers.get("x-hgv-cron");
  if(cron){
    const c=await rpc("config");
    if(!safeEqual(cron,c.cronToken))return respond({error:"Unauthorized"},401);
    return respond(await dispatch(await config()));
  }
  const token=req.headers.get("authorization");
  if(!token?.startsWith("Bearer "))return respond({error:"Unauthorized"},401);
  const userRes=await fetch(base+"/auth/v1/user",{headers:{"apikey":anon,"Authorization":token},signal:AbortSignal.timeout(10000)});
  if(!userRes.ok)return respond({error:"Unauthorized"},401);
  const user=await userRes.json(), uid=user.id;
  if(!uid)return respond({error:"Unauthorized"},401);
  const body=await req.json();
  // Even suspended staff can unsubscribe; only authorized staff may enroll.
  if(body.action==="unsubscribe"){
   if(!allowedEndpoint(body.endpoint))return respond({error:"Invalid device"},400);
   await rpc("remove",{uid,endpoint:body.endpoint});return respond({ok:true});
  }
  if(!await rpc("authorized",{uid}))return respond({error:"Access denied"},403);
  if(body.action==="key"){
   const c=await config();return respond({publicKey:c.publicKey});
  }
  if(body.action==="subscribe"){
   if(!validSub(body.subscription))return respond({error:"Invalid device"},400);
   const v=await release(), s=body.subscription;
   await rpc("subscribe",{uid,endpoint:s.endpoint,p256dh:s.keys.p256dh,auth:s.keys.auth,version:v.versao});
   return respond({ok:true});
  }
  return respond({error:"Invalid action"},400);
 }catch{ return respond({error:"Notification service unavailable"},503); }
});
