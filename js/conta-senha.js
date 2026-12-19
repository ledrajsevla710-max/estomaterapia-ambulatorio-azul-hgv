(async function(){
"use strict";
const $=id=>document.getElementById(id),entrada=window.ContaSenhaEntrada||{mode:"recuperar"};
delete window.ContaSenhaEntrada;
const auth=(window.sb||window.supabaseClient)?.auth;
const modo=entrada.mode;
const status=m=>$("status").textContent=m;
let uid=null,busy=false;
function titulo(t,i){$("titulo").textContent=t;$("instrucao").textContent=i;}
function limpa(){$("atual").value=$("nova").value=$("confirmar").value="";}
function bloqueia(form,value){busy=value;form.querySelector("button").disabled=value;}
if(!auth){status("Conexão indisponível. Tente novamente.");return;}
if(modo==="recuperar"){
 titulo("Recuperar senha","Informe o e-mail cadastrado. Se a conta puder receber a mensagem, você receberá um link para definir a nova senha.");
 $("recuperar").hidden=false;$("link-recuperar").hidden=true;
 $("recuperar").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;const form=e.currentTarget;bloqueia(form,true);status("Solicitando link…");
  try{const email=$("email").value.trim();const redirectTo=new URL("senha.html?modo=nova",location.href).href;
   const {error}=await auth.resetPasswordForEmail(email,{redirectTo});
   if(error)throw error;
   status("Se o e-mail estiver cadastrado e disponível, o link será enviado. Verifique também o spam.");form.reset();
  }catch{status("Não foi possível solicitar o link agora. Aguarde um pouco e tente novamente.");}finally{bloqueia(form,false);}
 });return;
}
try{
 if(modo==="nova"){
  titulo("Definir nova senha","Validando o link de recuperação…");
  if(entrada.error)throw Error("link");
  let r;
  if(entrada.access&&entrada.refresh)r=await auth.setSession({access_token:entrada.access,refresh_token:entrada.refresh});
  else if(entrada.token)r=await auth.verifyOtp({token_hash:entrada.token,type:"recovery"});
  else if(entrada.code)r=await auth.exchangeCodeForSession(entrada.code);
  else throw Error("link");
  if(r.error||!r.data?.session?.user?.id)throw Error("link");
  uid=r.data.session.user.id;
  const check=await auth.getUser();if(check.error||check.data?.user?.id!==uid)throw Error("link");
  $("atual-area").hidden=true;$("atual").required=false;
  titulo("Definir nova senha","Escolha uma senha exclusiva para esta conta.");
 }else{
  titulo("Alterar senha","Confirme a senha atual e escolha uma nova senha.");
  const {data,error}=await auth.getUser();if(error||!data?.user?.id||!data.user.email)throw Error("sessao");
  uid=data.user.id;$("atual").required=true;
 }
}catch{
 titulo(modo==="nova"?"Link inválido ou expirado":"Entre para alterar a senha",modo==="nova"?"Solicite um novo link de recuperação.":"Faça login e abra Alterar senha novamente.");return;
}finally{entrada.access=entrada.refresh=entrada.token=entrada.code=null;}
$("alterar").hidden=false;$("link-recuperar").hidden=modo==="nova";
$("alterar").addEventListener("submit",async e=>{
 e.preventDefault();if(busy)return;const form=e.currentTarget,nova=$("nova").value;
 if(nova.length<12||nova!==$("confirmar").value){status("Use pelo menos 12 caracteres e confirme a mesma senha.");return;}
 bloqueia(form,true);status("Salvando…");
 try{
  const {data,error}=await auth.getUser();if(error||data?.user?.id!==uid){status("A sessão mudou ou expirou. Entre novamente.");return;}
  if(modo==="alterar"){
   const atual=$("atual").value;if(atual===nova){status("Escolha uma senha diferente da atual.");return;}
   const confirm=await auth.signInWithPassword({email:data.user.email,password:atual});
   if(confirm.error||confirm.data?.user?.id!==uid){status("Não foi possível confirmar a senha atual.");return;}
  }
  const result=await auth.updateUser({password:nova});if(result.error){status("Não foi possível salvar a senha. Confira os requisitos e tente novamente.");return;}
  limpa();form.hidden=true;
  try{const exit=await auth.signOut({scope:"global"});if(exit.error)throw exit.error;
   titulo("Senha atualizada","Entre novamente com a nova senha.");status("Solicitação de encerramento das sessões concluída. Use a nova senha no próximo acesso.");
  }catch{titulo("Senha atualizada","A senha foi salva, mas não foi possível confirmar o encerramento das sessões.");status("Saia pelo botão Sair antes de entrar novamente.");}
 }catch{status("Conexão indisponível. Tente novamente.");}finally{limpa();bloqueia(form,false);}
});
})();
