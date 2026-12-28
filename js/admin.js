(async()=>{
 const $=id=>document.getElementById(id), msg=(t,k)=>Acessos.mensagem($("mensagem"),t,k);
 let pagina=0,ocupado=false,admin=null;
 const tamanho=20;
 const categorias={enfermeiro:"Enfermeiro(a)",tecnico:"Técnico(a) em Enfermagem",auxiliar:"Auxiliar de Enfermagem",a_confirmar:"Categoria a confirmar"};
 const labels={aprovado:"Aprovar",rejeitado:"Rejeitar",suspenso:"Suspender"};
 function travar(on){ocupado=on;document.querySelectorAll("#entrada button,#admin-profissionais button,#admin-profissionais select,#sair,#modulos button,#busca").forEach(b=>b.disabled=on);}
 async function rpcAdmin(acao,dados){const {data,error}=await window.sb.rpc("hgv_admin_operacao",{p_acao:acao,p_dados:dados});if(error)throw Error("Não foi possível concluir a operação administrativa. Confira as permissões.");return data;}
 let registros=[],papeis=new Map(),geracao=0;
 const normalizar=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const dataLocal=t=>new Date(t).toLocaleString("pt-BR");
 const grupos={"":"Todos",pendente:"Pendentes",aprovado:"Aprovados",suspenso:"Suspensos",rejeitado:"Rejeitados"};
 function indicadores(){
   $("resumo-acessos").replaceChildren();
   for(const [estado,nome] of Object.entries(grupos)){
     const b=Acessos.elemento("button","");
     b.type="button";b.value=estado;
     b.append(Acessos.elemento("strong",String(registros.filter(r=>!estado||r.estado===estado).length)),Acessos.elemento("span",nome));
     b.onclick=()=>{$("filtro").value=estado;filtrar();};
     $("resumo-acessos").append(b);
   }
 }
 function filtrar(){pagina=0;pesquisar();}
 $("busca").oninput=filtrar;
 $("categoria-filtro").onchange=filtrar;
 $("limpar-filtros").onclick=()=>{$("categoria-filtro").value=$("busca").value=$("filtro").value="";filtrar();};
 function pesquisar(){
   if(!admin||ocupado&&$("total").textContent==="Atualizando cadastros…"&&!$("resumo-acessos").children.length)return;
   const estado=$("filtro").value,catFiltro=$("categoria-filtro").value;
   const termo=normalizar($("busca").value);
   const chave=termo.replace(/[^a-z0-9]/g,"");
   for(const b of $("resumo-acessos").children)b.setAttribute("aria-pressed",String(estado===b.value));
   const filtrados=registros.filter(r=>(!estado||r.estado===estado)&&(!catFiltro||(r.categoria||"a_confirmar")===catFiltro)&&
     ([r.nome_completo,r.email,r.unidade,r.coren].some(v=>normalizar(v).includes(termo))||
      (chave&&normalizar("COREN "+(r.coren||"")).replace(/[^a-z0-9]/g,"").includes(chave))));
   const total=filtrados.length;
   const data=filtrados.slice(pagina*tamanho,(pagina+1)*tamanho);
   $("total").textContent=total+(total===1?" cadastro":" cadastros")+(total>tamanho?" · Página "+(pagina+1)+" de "+Math.ceil(total/tamanho):"");
   $("solicitacoes").replaceChildren();
   if(!total)$("solicitacoes").append(Acessos.elemento("p",registros.length?"Nenhum cadastro com estes filtros. Selecione Todos ou limpe os filtros.":"Nenhuma solicitação recebida.","vazio"));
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
       criar("p",s.unidade||"Unidade não informada","request-meta"),
       criar("p","Solicitação em "+dataLocal(s.criado_em)+(s.decidido_em?" · Decisão em "+dataLocal(s.decidido_em):""),"request-meta"));
     const op=adminAlvo||s.user_id===admin.id?[]:s.estado==="pendente"?["aprovado","rejeitado"]:s.estado==="aprovado"?["suspenso"]:["rejeitado","suspenso"].includes(s.estado)?["aprovado"]:[];
     if(s.estado==="aprovado"&&s.categoria==="enfermeiro"&&s.user_id!==admin.id){
       const papelBtn=Acessos.elemento("button",adminAlvo?"Retirar acesso administrativo":"Conceder acesso administrativo","btn btn-secundario");papelBtn.type="button";papelBtn.onclick=()=>alterarPapel(s,!adminAlvo);acoes.append(papelBtn);
     }
     const cat=document.createElement("select");cat.setAttribute("aria-label","Categoria validada");for(const [k,v] of Object.entries(categorias)){if(k==="a_confirmar")continue;const opt=document.createElement("option");opt.value=k;opt.textContent=v;cat.append(opt);}const vazio=document.createElement("option");vazio.value="";vazio.textContent="Confirme a categoria";cat.prepend(vazio);cat.value=s.categoria==="a_confirmar"?"":s.categoria;
     if(op.includes("aprovado"))acoes.append(cat);
     for(const d of op){const b=Acessos.elemento("button",d==="aprovado"&&s.estado==="suspenso"?"Reativar":labels[d],d==="aprovado"?"btn btn-primario":"btn risco");b.addEventListener("click",()=>decidir(s,d,cat.value));acoes.append(b);}
     el.append(info);if(acoes.children.length)el.append(acoes);$("solicitacoes").append(el);
   }
   $("anterior").hidden=pagina===0;$("proxima").hidden=(pagina+1)*tamanho>=total;
 }
 async function carregar(){
   if(!admin)return;
   const token=++geracao,uid=admin.id;
   registros=[];papeis.clear();
   for(const id of ["resumo-acessos","solicitacoes","auditoria","sincronizado"])$(id).replaceChildren();
   $("anterior").hidden=$("proxima").hidden=true;
   $("total").textContent="Atualizando cadastros…";
   const papel=await Acessos.papel(uid);
   if(token!==geracao)return;
   if(papel!=="administrador"){ocultarDados();$("entrada").hidden=false;$("sair").hidden=false;throw Error("Autorização administrativa não disponível.");}
   const lista=[],funcoes=new Map();
   let count;
   do{
     const r=await window.sb.from("solicitacoes_profissionais")
       .select("user_id,nome_completo,email,coren,unidade,estado,criado_em,decidido_em,categoria",{count:"exact"})
       .order("criado_em",{ascending:false}).order("user_id").range(lista.length,lista.length+199);
     if(token!==geracao)return;
     if(r.error||!r.data||(!r.data.length&&lista.length<r.count))throw Error("Não foi possível consultar os cadastros. Atualize a lista.");
     lista.push(...r.data);count=r.count;
   }while(lista.length<count);
   for(let i=0;i<lista.length;i+=tamanho){
     const bloco=await rpcAdmin("papeis",{ids:lista.slice(i,i+tamanho).map(r=>r.user_id)});
     if(token!==geracao)return;
     for(const r of bloco)funcoes.set(r.user_id,r.papel);
   }
   registros=lista;papeis=funcoes;pagina=0;
   indicadores();pesquisar();
   $("sincronizado").textContent="Atualizado em "+dataLocal(Date.now());
   const aud=await window.sb.from("auditoria_autorizacoes").select("solicitante,administrador,estado_anterior,estado_novo,ocorrido_em").order("ocorrido_em",{ascending:false}).limit(20);
   if(token!==geracao)return;
   if(aud.error){$("auditoria").textContent="Histórico indisponível. Atualize a lista de profissionais.";return;}
   const nomes=new Map(lista.map(r=>[r.user_id,r.nome_completo]));
   for(const a of aud.data){
     const item=Acessos.elemento("article","","decisao");
     item.append(Acessos.elemento("strong",nomes.get(a.solicitante)||"Cadastro sem nome disponível"),
       Acessos.elemento("p",(Acessos.estados[a.estado_anterior]||"Sem acesso anterior")+" → "+(Acessos.estados[a.estado_novo]||a.estado_novo)),
       Acessos.elemento("small",dataLocal(a.ocorrido_em)+" · Responsável: "+(a.administrador===uid?"Você":nomes.get(a.administrador)||a.administrador||"Sistema")));
     $("auditoria").append(item);
   }
   if(!aud.data.length)$("auditoria").append(Acessos.elemento("p","Sem decisões registradas.","muted"));
 }
 async function tarefa(fn){if(ocupado)return;travar(true);try{await fn();}catch(e){if($("total").textContent==="Atualizando cadastros…")$("total").textContent="Lista indisponível. Tente atualizar novamente.";msg(e.message||"Falha na operação.","erro");}finally{travar(false);}}
 async function decidir(s,d,categoria){if(d==="aprovado"&&!categorias[categoria]){msg("Confirme a categoria profissional.","erro");return;}if(!confirm((d==="aprovado"&&s.estado==="suspenso"?"Reativar":labels[d])+" o acesso de "+s.nome_completo+"?"+(d==="aprovado"?" Confirme previamente identidade, COREN, categoria ("+categorias[categoria]+") e vínculo institucional.":"")))return;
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
 const modulos=["profissionais","materiais","historico","indicadores"];
 function selecionarModulo(nome){
   fecharMenu();
   for(const id of modulos){
     $("admin-"+id).hidden=id!==nome;
     $("adm-tab-"+id).setAttribute("aria-pressed",String(id===nome));
   }
   if(nome!=="indicadores")window.Indicadores.limpar();
   if(nome!=="materiais")window.AdminMateriais?.limpar();
   window.scrollTo(0,0);
 }
 for(const id of modulos)$("adm-tab-"+id).onclick=()=>selecionarModulo(id);
 function ocultarDados(){
   fecharMenu();$("menu-abrir").hidden=true;$("inicio").hidden=false;$("sair").hidden=true;
   $("busca").value="";$("total").textContent="";pagina=0;geracao++;registros=[];papeis.clear();
   $("resumo-acessos").replaceChildren();$("sincronizado").textContent="";$("categoria-filtro").value="";$("filtro").value="pendente";
   admin=null;window.Indicadores.limpar();window.AdminMateriais?.limpar();$("area-admin").hidden=true;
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
 $("filtro").onchange=filtrar;
 function mudarPagina(){pesquisar();$("total").scrollIntoView({block:"center"});}
 $("anterior").onclick=()=>{if(pagina>0)pagina--;mudarPagina();};$("proxima").onclick=()=>{pagina++;mudarPagina();};
 await tarefa(async()=>abrir(await Acessos.usuario()));
})();



