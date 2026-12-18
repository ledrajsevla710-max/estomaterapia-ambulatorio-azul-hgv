(async()=>{
 const $=id=>document.getElementById(id),msg=(t,k)=>Acessos.mensagem($("status"),t,k);
 let usuario=null,ocupado=false;
 async function tarefa(fn){if(ocupado)return;ocupado=true;document.querySelectorAll("button").forEach(b=>b.disabled=true);
 try{await fn();}catch(e){msg(e.message||"Falha na operação.","erro");}finally{ocupado=false;document.querySelectorAll("button").forEach(b=>b.disabled=false);}}
 async function mostrar(u){
   if(!u)return;usuario=u;$("credenciais").hidden=true;$("sair").hidden=false;
   const papel=await Acessos.papel(u.id);
   if(papel){msg("Conta autorizada. Você pode acessar o sistema.");$("painel").hidden=false;return;}
   const {data,error}=await window.sb.from("solicitacoes_profissionais").select("estado").eq("user_id",u.id).maybeSingle();
   if(error)throw Error("Não foi possível consultar a solicitação.");
   $("solicitar").hidden=Boolean(data);
   msg(data?"Situação da solicitação: "+Acessos.estados[data.estado]+". Consulte a administração em caso de dúvidas.":"Preencha seus dados profissionais para solicitar acesso.");
 }
 $("credenciais").onsubmit=e=>{e.preventDefault();tarefa(async()=>{await mostrar(await Acessos.entrar($("email").value,$("senha").value));$("senha").value="";});};
 $("criar").onclick=()=>{if(!$("credenciais").reportValidity())return;tarefa(async()=>{
   if($("senha").value.length<12)throw Error("Escolha uma senha com pelo menos 12 caracteres.");
   const {data,error}=await window.sb.auth.signUp({email:$("email").value.trim(),password:$("senha").value,options:{emailRedirectTo:new URL("cadastro-profissional.html",location.href).href}});
   $("senha").value="";
   if(error){
     const codigo=error.code, mensagem=(error.message||"").toLowerCase();
     if(codigo==="user_already_exists"||codigo==="email_exists"||mensagem.includes("already registered"))
       throw Error("Este e-mail já possui uma conta. Use Entrar / consultar solicitação com a senha cadastrada.");
     if(codigo==="over_email_send_rate_limit"||codigo==="over_request_rate_limit"||error.status===429)
       throw Error("Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.");
     if(codigo==="weak_password") throw Error("Escolha uma senha mais forte, com pelo menos 12 caracteres.");
     if(codigo==="email_address_invalid"||codigo==="validation_failed") throw Error("Confira o e-mail informado e os requisitos da senha.");
     if(codigo==="signup_disabled") throw Error("O cadastro de novas contas está temporariamente indisponível. Consulte a administração.");
     throw Error("Não foi possível criar a conta. Confira sua conexão e tente novamente ou consulte o suporte.");
   }
   if(data.session){await mostrar(data.user);}else msg("Confira seu e-mail de confirmação. Depois, volte e entre para enviar a solicitação.");
 });};
 $("solicitar").onsubmit=e=>{e.preventDefault();tarefa(async()=>{
   if(!usuario)throw Error("Entre antes de solicitar.");
   const {error}=await window.sb.rpc("hgv_solicitar_categoria",{p_categoria:$("categoria").value,p_nome:$("nome").value,p_coren:$("coren").value,p_unidade:$("unidade").value});
   if(error)throw Error("Não foi possível registrar a solicitação. Confira se o e-mail está confirmado ou se você já enviou um pedido.");
   await mostrar(usuario);
 });};
 $("sair").onclick=async()=>{await tarefa(async()=>{const {error}=await window.sb.auth.signOut({scope:"local"});if(error)throw Error("Não foi possível encerrar a sessão. Tente novamente.");location.replace("index.html?saida=1");});};
 await tarefa(async()=>mostrar(await Acessos.usuario()));
})();

