(async()=>{
 const $=id=>document.getElementById(id), msg=(t,k)=>Acessos.mensagem($("mensagem"),t,k);
 let pagina=0,ocupado=false,admin=null;
 const tamanho=20;
 const categorias={enfermeiro:"Enfermeiro(a)",tecnico:"Técnico(a) em Enfermagem",auxiliar:"Auxiliar de Enfermagem",a_confirmar:"Categoria a confirmar"};
 const labels={aprovado:"Aprovar",rejeitado:"Rejeitar",suspenso:"Suspender"};
 function travar(on){ocupado=on;document.querySelectorAll("#entrada button,#admin-profissionais button,#admin-profissionais select,#sair,#modulos button,#busca").forEach(b=>b.disabled=on);}
 async function rpcAdmin(acao,dados){const {data,error}=await window.sb.rpc("hgv_admin_operacao",{p_acao:acao,p_dados:dados});if(error)throw Error("Não foi possível concluir a operação administrativa. Confira as permissões.");return data;}
 let total=0;
 const normalizar=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 function pesquisar(){
   const termo=normalizar($("busca").value);
   let visiveis=0;
   for(const item of $("solicitacoes").children){
     item.hidden=!normalizar(item.querySelector(".request-info").textContent).includes(termo);
     if(!item.hidden)visiveis++;
   }
   $("total").textContent=termo ? (visiveis ? visiveis+" nesta página" : "Nenhum resultado nesta página") :
     total ? total+(total===1?" cadastro":" cadastros")+(total>tamanho?" · Página "+(pagina+1)+" de "+Math.ceil(total/tamanho):"") : "Nenhum cadastro nesta situação.";
 }
 $("busca").oninput=pesquisar;
 async function carregar(){
   if(!admin)return;
   if(await Acessos.papel(admin.id)!=="administrador")throw Error("Autorização administrativa não disponível.");
   let q=window.sb.from("solicitacoes_profissionais").select("user_id,nome_completo,email,coren,unidade,estado,criado_em,categoria",{count:"exact"});
   if($("filtro").value)q=q.eq("estado",$("filtro").value);
   const {data,error,count}=await q.order("criado_em",{ascending:false}).range(pagina*tamanho,(pagina+1)*tamanho-1);
   if(error)throw Error("Não foi possível consultar solicitações.");
   $("solicitacoes").replaceChildren();
   const papeis=new Map((await rpcAdmin("papeis",{ids:data.map(s=>s.user_id)})).map(p=>[p.user_id,p.papel]));
   total=count||0;
   for(const s of data){
     const el=Acessos.elemento("article","","request-row"),info=Acessos.elemento("div","","request-info"),acoes=Acessos.elemento("div","","request-actions");
     const criar=Acessos.elemento;
     const selos=criar("div","","selos");
     selos.append(criar("span","Acesso "+Acessos.estados[s.estado].toLowerCase(),"state-chip "+s.estado));
     const adminAlvo=papeis.get(s.user_id)==="administrador";
     if(adminAlvo)selos.append(criar("span","Administração","state-chip"));
     if(s.user_id===admin.id)selos.append(criar("span","Sua conta","state-chip"));
     info.append(criar("h3",s.nome_completo),criar("p",s.email,"email"),selos,
       criar("p",(categorias[s.categoria]||"Categoria a confirmar")+" · COREN "+(s.coren||"não informado"),"request-meta"),
       criar("p",s.unidade||"Unidade não informada","request-meta"));
     const op=adminAlvo?[]:s.estado==="pendente"?["aprovado","rejeitado"]:s.estado==="aprovado"?["suspenso"]:["aprovado"];
     if(s.estado==="aprovado"&&s.categoria==="enfermeiro"&&s.user_id!==admin.id){
       const papelBtn=Acessos.elemento("button",adminAlvo?"Retirar acesso administrativo":"Conceder acesso administrativo","btn btn-secundario");papelBtn.type="button";papelBtn.onclick=()=>alterarPapel(s,!adminAlvo);acoes.append(papelBtn);
     }
     const cat=document.createElement("select");cat.setAttribute("aria-label","Categoria validada");for(const [k,v] of Object.entries(categorias)){if(k==="a_confirmar")continue;const opt=document.createElement("option");opt.value=k;opt.textContent=v;cat.append(opt);}const vazio=document.createElement("option");vazio.value="";vazio.textContent="Confirme a categoria";cat.prepend(vazio);cat.value=s.categoria==="a_confirmar"?"":s.categoria;
     if(op.includes("aprovado"))acoes.append(cat);
     for(const d of op){const b=Acessos.elemento("button",labels[d],d==="aprovado"?"btn btn-primario":"btn risco");b.addEventListener("click",()=>decidir(s,d,cat.value));acoes.append(b);}
     el.append(info);if(acoes.children.length)el.append(acoes);$("solicitacoes").append(el);
   }
   pesquisar();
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
 async function alterarPapel(s,conceder){if(!confirm((conceder?"Conceder acesso administrativo a ":"Retirar o acesso administrativo de ")+s.nome_completo+"? "+(conceder?"A conta poderá gerenciar profissionais e consultar planilhas. O perfil profissional será mantido.":"O perfil profissional será mantido.")))return;await tarefa(async()=>{await rpcAdmin("papel_adm",{user_id:s.user_id,administrador:conceder});await carregar();msg(conceder?"Função administrativa concedida.":"Função administrativa retirada.");});}
 const menu=$("menu-mobile"),nav=$("modulos"),compacto=matchMedia("(max-width: 800px)");
 function fecharMenu(){
   if(menu.open)menu.close();
   $("lateral").append(nav);
 }
 $("menu-abrir").onclick=()=>{menu.append(nav);menu.showModal();};
 $("menu-fechar").onclick=fecharMenu;
 menu.oncancel=()=>{$("lateral").append(nav);};
 menu.onclick=e=>{if(e.target===menu&&e.clientX>menu.getBoundingClientRect().right)fecharMenu();};
 compacto.addEventListener("change",fecharMenu);
 const modulos=["profissionais","materiais","historico"];
 function selecionarModulo(nome){
   fecharMenu();
   for(const id of modulos){
     $("admin-"+id).hidden=id!==nome;
     $("adm-tab-"+id).setAttribute("aria-pressed",String(id===nome));
   }
   if(nome!=="materiais")window.AdminMateriais?.limpar();
   window.scrollTo(0,0);
 }
 for(const id of modulos)$("adm-tab-"+id).onclick=()=>selecionarModulo(id);
 function ocultarDados(){
   fecharMenu();$("menu-abrir").hidden=true;$("inicio").hidden=false;$("sair").hidden=true;
   $("busca").value="";$("total").textContent="";pagina=0;total=0;
   admin=null;window.AdminMateriais?.limpar();$("area-admin").hidden=true;
   $("solicitacoes").replaceChildren();$("auditoria").replaceChildren();
 }
 window.sb.auth.onAuthStateChange?.((event,session)=>{
   if(event==="SIGNED_OUT"||(admin&&session?.user?.id&&session.user.id!==admin.id)){ocultarDados();$("entrada").hidden=false;}
 });
 window.addEventListener("pageshow",e=>{if(e.persisted){ocultarDados();location.reload();}});
 async function abrir(u){if(!u||await Acessos.papel(u.id)!=="administrador"){if(u){$("sair").hidden=false;msg("Esta conta não possui autorização administrativa.","erro");}return;}admin=u;$("menu-abrir").hidden=false;$("inicio").hidden=true;$("admin-profissionais").hidden=false;$("entrada").hidden=true;$("sair").hidden=false;$("area-admin").hidden=false;selecionarModulo(location.hash==="#materiais"?"materiais":"profissionais");await carregar();}
 $("form-admin").addEventListener("submit",e=>{e.preventDefault();tarefa(async()=>{await abrir(await Acessos.entrar($("email").value,$("senha").value));$("senha").value="";});});
 $("sair").onclick=async()=>{if(!window.confirm("Deseja realmente encerrar a sessão administrativa? As alterações não salvas serão descartadas."))return;await tarefa(async()=>{const {error}=await window.sb.auth.signOut({scope:"local"});if(error)throw Error("Não foi possível encerrar a sessão. Tente novamente.");ocultarDados();location.replace("index.html?saida=1");});};
 $("atualizar").onclick=() => tarefa(carregar);
 $("filtro").onchange=()=>{pagina=0;$("busca").value="";tarefa(carregar);};
 function mudarPagina(){$("busca").value="";window.scrollTo(0,0);tarefa(carregar);}
 $("anterior").onclick=()=>{if(pagina>0)pagina--;mudarPagina();};$("proxima").onclick=()=>{pagina++;mudarPagina();};
 await tarefa(async()=>abrir(await Acessos.usuario()));
})();



