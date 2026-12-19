(async()=>{
 const $=id=>document.getElementById(id), msg=(t,k)=>Acessos.mensagem($("mensagem"),t,k);
 let pagina=0,ocupado=false,admin=null;
 const tamanho=20;
 const categorias={enfermeiro:"Enfermeiro(a)",tecnico:"Técnico(a) em Enfermagem",auxiliar:"Auxiliar de Enfermagem",a_confirmar:"Categoria a confirmar"};
 const labels={aprovado:"Aprovar",rejeitado:"Rejeitar",suspenso:"Suspender"};
 function travar(on){ocupado=on;document.querySelectorAll("#entrada button,#admin-profissionais button,#admin-profissionais select,#sair,#adm-tab-profissionais,#adm-tab-materiais").forEach(b=>b.disabled=on);}
 async function rpcAdmin(acao,dados){const {data,error}=await window.sb.rpc("hgv_admin_operacao",{p_acao:acao,p_dados:dados});if(error)throw Error("Não foi possível concluir a operação administrativa. Confira as permissões.");return data;}
 async function carregar(){
   if(!admin)return;
   if(await Acessos.papel(admin.id)!=="administrador")throw Error("Autorização administrativa não disponível.");
   let q=window.sb.from("solicitacoes_profissionais").select("user_id,nome_completo,email,coren,unidade,estado,criado_em,categoria",{count:"exact"});
   if($("filtro").value)q=q.eq("estado",$("filtro").value);
   const {data,error,count}=await q.order("criado_em",{ascending:false}).range(pagina*tamanho,(pagina+1)*tamanho-1);
   if(error)throw Error("Não foi possível consultar solicitações.");
   $("solicitacoes").replaceChildren();
   const papeis=new Map((await rpcAdmin("papeis",{ids:data.map(s=>s.user_id)})).map(p=>[p.user_id,p.papel]));
   if(!data.length) $("solicitacoes").append(Acessos.elemento("p","Nenhuma solicitação nesta situação.","muted"));
   $("total").textContent=(count||0)+" solicitação(ões)";
   for(const s of data){
     const el=Acessos.elemento("article","","request-row"),info=Acessos.elemento("div","","request-info"),acoes=Acessos.elemento("div","","request-actions");
     info.append(Acessos.elemento("h3",s.nome_completo),Acessos.elemento("p",s.email),Acessos.elemento("p",(categorias[s.categoria]||"Categoria a confirmar")+" · "+s.coren+" · "+s.unidade,"request-meta"),Acessos.elemento("span",Acessos.estados[s.estado],"state-chip"));
     const adminAlvo=papeis.get(s.user_id)==="administrador";
     if(adminAlvo)info.append(Acessos.elemento("span","Administradora","state-chip"));
     const op=adminAlvo?[]:s.estado==="pendente"?["aprovado","rejeitado"]:s.estado==="aprovado"?["suspenso"]:["aprovado"];
     if(s.estado==="aprovado"&&s.categoria==="enfermeiro"&&s.user_id!==admin.id){
       const papelBtn=Acessos.elemento("button",adminAlvo?"Retirar função ADM":"Promover a administradora","btn btn-secundario");papelBtn.type="button";papelBtn.onclick=()=>alterarPapel(s,!adminAlvo);acoes.append(papelBtn);
     }
     const cat=document.createElement("select");cat.setAttribute("aria-label","Categoria validada");for(const [k,v] of Object.entries(categorias)){if(k==="a_confirmar")continue;const opt=document.createElement("option");opt.value=k;opt.textContent=v;cat.append(opt);}const vazio=document.createElement("option");vazio.value="";vazio.textContent="Confirme a categoria";cat.prepend(vazio);cat.value=s.categoria==="a_confirmar"?"":s.categoria;
     if(op.includes("aprovado"))acoes.append(cat);
     for(const d of op){const b=Acessos.elemento("button",labels[d],d==="aprovado"?"btn btn-primario":"btn btn-secundario");b.addEventListener("click",()=>decidir(s,d,cat.value));acoes.append(b);}
     el.append(info,acoes);$("solicitacoes").append(el);
   }
   const aud=await window.sb.from("auditoria_autorizacoes").select("estado_anterior,estado_novo,ocorrido_em").order("ocorrido_em",{ascending:false}).limit(20);
   $("auditoria").replaceChildren();
   if(aud.error)throw Error("Não foi possível consultar a auditoria.");
   for(const a of aud.data)$("auditoria").append(Acessos.elemento("p",new Date(a.ocorrido_em).toLocaleString("pt-BR")+" · "+Acessos.estados[a.estado_anterior]+" → "+Acessos.estados[a.estado_novo],"request-row"));
   if(!aud.data.length)$("auditoria").append(Acessos.elemento("p","Sem decisões registradas.","muted"));
   $("anterior").hidden=pagina===0;$("proxima").hidden=(pagina+1)*tamanho>=(count||0);
 }
 async function tarefa(fn){if(ocupado)return;travar(true);try{await fn();}catch(e){msg(e.message||"Falha na operação.","erro");}finally{travar(false);}}
 async function decidir(s,d,categoria){if(d==="aprovado"&&!categorias[categoria]){msg("Confirme a categoria profissional.","erro");return;}if(!confirm(labels[d]+" o acesso de "+s.nome_completo+"?"+(d==="aprovado"?" Confirme previamente identidade, COREN, categoria ("+categorias[categoria]+") e vínculo institucional.":"")))return;
   await tarefa(async()=>{const {error}=await window.sb.rpc("hgv_decidir_categoria",{p_user_id:s.user_id,p_decisao:d,p_categoria:categoria||null});if(error)throw Error("Não foi possível mudar a autorização. Atualize a lista e confira a situação.");pagina=0;await carregar();msg("Decisão registrada com sucesso.");});
 }
 async function alterarPapel(s,conceder){if(!confirm((conceder?"Promover ":"Retirar a função administrativa de ")+s.nome_completo+"? "+(conceder?"Terá acesso à gestão de profissionais e às planilhas; o perfil de enfermeira será mantido.":"O perfil de enfermeira será mantido.")))return;await tarefa(async()=>{await rpcAdmin("papel_adm",{user_id:s.user_id,administrador:conceder});await carregar();msg(conceder?"Função administrativa concedida.":"Função administrativa retirada.");});}
 function selecionarModulo(nome){const mat=nome==="materiais";$("admin-profissionais").hidden=mat;$("admin-materiais").hidden=!mat;$("adm-tab-profissionais").setAttribute("aria-pressed",String(!mat));$("adm-tab-materiais").setAttribute("aria-pressed",String(mat));$("adm-tab-profissionais").className="btn "+(!mat?"btn-primario":"btn-secundario");$("adm-tab-materiais").className="btn "+(mat?"btn-primario":"btn-secundario");if(!mat)window.AdminMateriais?.limpar();}
 $("adm-tab-profissionais").onclick=()=>selecionarModulo("profissionais");$("adm-tab-materiais").onclick=()=>selecionarModulo("materiais");
 function ocultarDados(){
   admin=null;window.AdminMateriais?.limpar();$("area-admin").hidden=true;
   $("solicitacoes").replaceChildren();$("auditoria").replaceChildren();
 }
 window.sb.auth.onAuthStateChange?.((event,session)=>{
   if(event==="SIGNED_OUT"||(admin&&session?.user?.id&&session.user.id!==admin.id)){ocultarDados();$("entrada").hidden=false;}
 });
 window.addEventListener("pageshow",e=>{if(e.persisted){ocultarDados();location.reload();}});
 async function abrir(u){if(!u||await Acessos.papel(u.id)!=="administrador"){if(u){$("sair").hidden=false;msg("Esta conta não possui autorização administrativa.","erro");}return;}admin=u;$("admin-profissionais").hidden=false;$("entrada").hidden=true;$("sair").hidden=false;$("area-admin").hidden=false;selecionarModulo(location.hash==="#materiais"?"materiais":"profissionais");await carregar();}
 $("form-admin").addEventListener("submit",e=>{e.preventDefault();tarefa(async()=>{await abrir(await Acessos.entrar($("email").value,$("senha").value));$("senha").value="";});});
 $("sair").onclick=async()=>{if(!window.confirm("Deseja realmente encerrar a sessão administrativa? As alterações não salvas serão descartadas."))return;await tarefa(async()=>{const {error}=await window.sb.auth.signOut({scope:"local"});if(error)throw Error("Não foi possível encerrar a sessão. Tente novamente.");ocultarDados();location.replace("index.html?saida=1");});};
 $("atualizar").onclick=() => tarefa(carregar);
 $("filtro").onchange=()=>{pagina=0;tarefa(carregar);};
 $("anterior").onclick=()=>{if(pagina>0)pagina--;tarefa(carregar);};$("proxima").onclick=()=>{pagina++;tarefa(carregar);};
 await tarefa(async()=>abrir(await Acessos.usuario()));
})();


