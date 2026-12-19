(async()=>{
"use strict";const $=id=>document.getElementById(id),db=window.sb||window.supabaseClient;
const form=$("excluir"),status=m=>$("status").textContent=m;
if(!db){status("Não foi possível conectar ao serviço.");return;}
let uid,busy=false;
try{const {data,error}=await db.auth.getUser();if(error||!data?.user?.id)throw Error("sessao");uid=data.user.id;$("intro").textContent="Confira sua decisão antes de continuar.";form.hidden=false;}
catch{$("intro").textContent="Entre na sua conta para solicitar a exclusão.";return;}
form.addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!$("confirmar").checked||!$("senha").value)return;
 if(!window.confirm("Confirma o encerramento desta conta? Não será possível entrar novamente."))return;
 busy=true;form.querySelector("button").disabled=true;
 const password=$("senha").value;$("senha").value="";status("Processando seu pedido…");
 try{
  const check=await db.auth.getUser();if(check.error||check.data?.user?.id!==uid){form.hidden=true;status("A sessão mudou. Entre novamente.");return;}
  const {data,error}=await db.functions.invoke("excluir-minha-conta",{body:{password,confirmar:true}});
  if(error){let code;try{code=(await error.context.json()).code;}catch{}status(code==="senha"?"Senha atual incorreta.":code==="ultimo_admin"?"Esta é a última conta administrativa ativa. É necessário autorizar outro administrador antes de encerrar.":code==="sessao"?"Sua sessão expirou. Entre novamente.":"Não foi possível confirmar o pedido. Se o acesso estiver bloqueado, consulte a administração.");return;}
  if(!data?.ok||!["auth_excluida","auth_bloqueada","bloqueio_api"].includes(data.estado)){status("Não foi possível confirmar o pedido. Consulte a administração.");return;}
  form.hidden=true;$("titulo").textContent=data.estado==="auth_excluida"?"Conta excluída":"Acesso encerrado";$("intro").textContent="Pedido registrado. O acesso ao aplicativo foi bloqueado.";
  status(data.estado==="auth_excluida"?"Sua conta de acesso foi excluída. Os dados que precisem ser conservados serão revisados pela administração.":"O pedido foi registrado; o acesso aos dados está bloqueado. A exclusão definitiva da credencial precisa ser concluída pela administração.");
  try{await db.auth.signOut({scope:"local"});}catch{}
 }catch{status("Não foi possível confirmar o pedido. Verifique a conexão e consulte a administração antes de tentar novamente.");}
 finally{busy=false;form.querySelector("button").disabled=false;$("senha").value="";$("confirmar").checked=false;}
});
})();