// Exclusão da própria conta: identidade e senha verificadas no servidor.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const allowedOrigin="https://ledrajsevla710-max.github.io";
const cors={"Access-Control-Allow-Origin":allowedOrigin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const authOptions={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
Deno.serve(async(req:Request)=>{
 if(req.headers.get("origin")&&req.headers.get("origin")!==allowedOrigin)return reply({code:"origem"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({code:"metodo"},405);
 let reauth:any;
 try{
  const bearer=req.headers.get("authorization")||"";
  if(!/^Bearer [^ ]+$/.test(bearer))return reply({code:"sessao"},401);
  const url=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
  if(!url||!service||!anon)return reply({code:"indisponivel"},503);
  const admin=createClient(url,service,authOptions);
  const first=await admin.auth.getUser(bearer.slice(7));
  const user=first.data?.user;
  if(first.error||!user?.id||!user.email||!user.email_confirmed_at)return reply({code:"sessao"},401);
  const raw=await req.text();if(raw.length>4096)return reply({code:"invalido"},400);
  const body=JSON.parse(raw);
  if(body?.confirmar!==true||typeof body.password!=="string"||body.password.length<1||body.password.length>1024)return reply({code:"invalido"},400);
  reauth=createClient(url,anon,authOptions);
  const fresh=await reauth.auth.signInWithPassword({email:user.email,password:body.password});
  body.password="";
  if(fresh.error||fresh.data.user?.id!==user.id||!fresh.data.session){await reauth.auth.signOut({scope:"local"}).catch(()=>null);return reply({code:"senha"},403);}
  const close=await admin.rpc("hgv_solicitar_exclusao_conta",{p_usuario:user.id});
  if(close.error){await reauth.auth.signOut({scope:"local"}).catch(()=>null);return reply({code:close.error.message.includes("ULTIMO_ADMIN")?"ultimo_admin":"indisponivel"},409);}
  // O pedido já bloqueia Data API, RLS, compartilhamentos e permissões.
  // Revoga refresh tokens; soft-delete preserva a referência dos registros.
  await reauth.auth.signOut({scope:"global"}).catch(()=>null);
  let estado="bloqueio_api";
  try{
   const deleted=await admin.auth.admin.deleteUser(user.id,true);
   if(!deleted.error)estado="auth_excluida";
  }catch{/* fallback para análise administrativa */}
  if(estado!=="auth_excluida"){
   try{const ban=await admin.auth.admin.updateUserById(user.id,{ban_duration:"876000h"});if(!ban.error)estado="auth_bloqueada";}catch{/* bloqueio do banco permanece */}
  }
  // Nunca retornar informações de outros usuários nem credenciais.
  await admin.rpc("hgv_atualizar_exclusao_conta",{p_usuario:user.id,p_estado:estado}).catch(()=>null);
  return reply({ok:true,estado});
 }catch{
  if(reauth)await reauth.auth.signOut({scope:"local"}).catch(()=>null);
  return reply({code:"indisponivel"},503);
 }
});
