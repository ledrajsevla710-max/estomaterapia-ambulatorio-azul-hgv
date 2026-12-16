/* Catálogo, prontuário e atendimentos. Dados reais somente após autorização. */
(async function inicializarPainel() {
  const $=id=>document.getElementById(id);
  let confirmarSaida=()=>true, limparPendencias=()=>{};
  $("btn-sair").addEventListener("click",async()=>{
    if(!confirmarSaida())return;
    $("btn-sair").disabled=true;
    try{
      await AuthService.sair(limparPendencias);
      $("painel-principal").hidden=true;
    }catch(e){
      const box=$("falha-acesso");box.hidden=false;box.textContent=e.message;
      $("btn-sair").disabled=false;
    }
  });
  const usuario=await AuthService.exigirAutenticacaoNoPainel();
  if(!usuario) return;
  $("painel-principal").hidden=false;
  try {
    const {data}=await window.sb.from("profissionais_autorizados").select("papel").eq("user_id",usuario.id).maybeSingle();
    if(data?.papel==="administrador") $("link-admin").hidden=false;
  }catch(_) { /* O link direto continua protegido no servidor. */ }
  const perfil=()=>PerfilProfissionalService.perfilAtual;
  const perfilCompleto=()=>Boolean(perfil()?.nome_completo?.trim()&&perfil()?.coren?.trim());
  const servicos={historico:FichaHistoricoService,curativo:FichaCurativoService};
  const tipos={
    historico:{tabela:TABELAS_DB.historico,data:"data_admissao",label:"Histórico de enfermagem"},
    curativo:{tabela:TABELAS_DB.curativo,data:"data_atendimento",label:"Avaliação de curativo"}
  };
  const alerta=(msg,tipo="sucesso")=>{$("alerta-global").textContent=msg;$("alerta-global").className="alerta ativo alerta-"+tipo;};
  const pc=()=>PacientesService.pacienteSelecionado?.id||null;
  const tam=20;
  let pagina=0,total=0,termo="",versaoBusca=0,versaoAtend=0,atendPagina=0,atendTotal=0,ocupado=false,dirty=false;
  let fichaDirty={historico:false,curativo:false};
  let buscaTimer=null,retornarFicha=null;
  const cadastrado=()=>Boolean(pc());
  const fichaDoPaciente=tipo=>cadastrado()&&servicos[tipo].pacienteAtualId===pc();
  const confirmaTroca=()=> !(dirty||Object.values(fichaDirty).some(Boolean)) || window.confirm("Existem mudanças não salvas. Deseja descartá-las?");
  confirmarSaida=confirmaTroca;
  limparPendencias=()=>{limparContextoPaciente();dirty=false;fichaDirty={historico:false,curativo:false};};
  function abrirPerfil(tipo=null) {
    retornarFicha=tipo;
    $("painel-perfil").classList.remove("oculto");
    $("perfil-resultado").textContent=tipo?"Preencha a identificação e salve. Os dados que você digitou na ficha serão preservados.":"";
    $("painel-perfil").scrollIntoView({behavior:"smooth",block:"start"});
    $("perfil-nome").focus({preventScroll:true});
  }
  function atualizarEstado() {
    const paciente=PacientesService.pacienteSelecionado;
    $("atalhos-paciente").hidden=!cadastrado();
    $("perfil-pendente").hidden=perfilCompleto();
    if(!perfilCompleto()) $("badge-profissional").textContent="Identificação profissional pendente";
    $("btn-iniciar-atendimento").hidden=!cadastrado();
    $("titulo-cadastro-paciente").textContent=cadastrado()?"Cadastro do paciente selecionado":"Novo cadastro de paciente";
    $("btn-salvar-paciente").textContent=cadastrado()?"Atualizar cadastro":"Salvar paciente";
    $("paciente-atendimento").textContent=cadastrado()?paciente.nome_completo+" · Cartão SUS: "+(paciente.cartao_sus||"não informado"):"Selecione ou cadastre um paciente.";

    for(const tipo of Object.keys(servicos)) {
      const s=servicos[tipo], form=$("form-ficha-"+tipo);
      const permite=fichaDoPaciente(tipo)&&(!s.fichaAtualId||s.profissionalAtualId===usuario.id);
      for(const el of form.querySelectorAll("input,select,textarea,button")) {
        if(el.id.startsWith("btn-imprimir")){el.disabled=ocupado||!fichaDoPaciente(tipo)||!s.fichaAtualId||dirty||fichaDirty[tipo];continue;}
        if(el.id.startsWith("btn-nova-ficha")){el.disabled=ocupado||!cadastrado();continue;}
        el.disabled=!permite||ocupado;
      }
    }
    $("btn-novo-historico").disabled=!cadastrado()||ocupado;
    $("btn-novo-curativo").disabled=!cadastrado()||ocupado;
    $("btn-salvar-paciente").disabled=ocupado;
    $("form-paciente").querySelectorAll("input,select,textarea").forEach(el=>el.disabled=ocupado);
    for(const [tipo,s] of Object.entries(servicos)){
      const canvas=$("canvas-assinatura-"+(tipo==="historico"?"hist":"cur"));
      canvas.style.pointerEvents=fichaDoPaciente(tipo)&&!ocupado&&(!s.fichaAtualId||s.profissionalAtualId===usuario.id)?"auto":"none";
    }
    const ativo=ImpressaoService.fichaAtiva, ficha=servicos[ativo];
    $("btn-imprimir-topo").disabled=ocupado||!fichaDoPaciente(ativo)||!ficha.fichaAtualId||dirty||fichaDirty[ativo];
    const situacao=!cadastrado()?"Cadastre ou selecione um paciente antes de preencher.":ficha.fichaAtualId?
      (ficha.profissionalAtualId===usuario.id?"Registro salvo • edição deste atendimento":"Registro salvo • somente leitura; pertence a outro profissional"):
      (perfilCompleto()?"Novo atendimento • os registros anteriores serão preservados.":"Novo atendimento • preencha normalmente. Complete a identificação profissional antes de salvar.");
    $("estado-ficha").textContent=cadastrado()?"Paciente: "+paciente.nome_completo+" · "+situacao:situacao;
  }
  function limparFichas() {
    ImpressaoService.cancelarPendente?.();
    for(const [tipo,s] of Object.entries(servicos)) {
      s.limparFormulario(false);
      // Um formulário novo também fica vinculado ao paciente selecionado.
      s.pacienteAtualId=pc();fichaDirty[tipo]=false;
    }
    atualizarEstado();
  }
  function limparContextoPaciente() {
    // Invalida respostas antigas imediatamente, antes de buscar outro cadastro.
    versaoAtend++;atendPagina=0;atendTotal=0;retornarFicha=null;
    $("lista-atendimentos").replaceChildren();
    $("atendimentos-status").textContent="Selecione um paciente para consultar as fichas salvas.";
    $("atend-pagina").textContent="Página 1 de 1";
    $("btn-atend-prev").disabled=true;$("btn-atend-next").disabled=true;
    $("resultado-cadastro").textContent="";
    $("alerta-global").textContent="";$("alerta-global").className="alerta";
    PacientesService.novoPaciente();dirty=false;
    ImpressaoService.definirFichaAtiva("historico");
    limparFichas();
  }
  async function tarefa(fn) {
    if(ocupado) return;
    ocupado=true; atualizarEstado();
    try {await fn();} catch(e){alerta(e.message||"Falha de conexão.","erro");}
    finally{ocupado=false;atualizarEstado();}
  }
  function texto(tag,valor,classe) {const el=document.createElement(tag);el.textContent=valor;if(classe)el.className=classe;return el;}
  function botao(valor,fn,classe="btn btn-secundario") {const el=texto("button",valor,classe);el.type="button";el.addEventListener("click",fn);return el;}
  const dataBR=v=>v&&/^\d{4}-\d\d-\d\d/.test(v)?v.slice(0,10).split("-").reverse().join("/"):v||"—";
  async function carregarCatalogo() {
    const token=++versaoBusca,box=$("resultados-busca");
    box.setAttribute("aria-busy","true"); $("catalogo-status").textContent="Carregando pacientes…";
    $("btn-pagina-anterior").disabled=true;$("btn-pagina-proxima").disabled=true;
    try {
      const res=await PacientesService.listarPacientes(termo,pagina,tam);
      if(token!==versaoBusca)return;
      total=res.total;
      if(pagina>0&&pagina*tam>=total){pagina=0;return carregarCatalogo();}
      box.replaceChildren();
      if(!res.pacientes.length) box.append(texto("p","Nenhum paciente encontrado.","catalogo-vazio"));
      for(const p of res.pacientes) {
        const item=texto("div","","resultado-item"),info=texto("div","","paciente-info");
        info.append(texto("strong",p.nome_completo),texto("span","SUS: "+(p.cartao_sus||"não informado")+" · Nascimento: "+dataBR(p.data_nascimento)));
        const selecionarBtn=botao("Selecionar",()=>selecionar(p.id),"btn btn-primario");
        selecionarBtn.setAttribute("aria-label","Selecionar");selecionarBtn.title="Selecionar "+p.nome_completo+" para atendimento";
        if(p.id===pc()){item.classList.add("resultado-selecionado");info.append(texto("span","Selecionado para atendimento","selecionado-tag"));}
        item.append(info,selecionarBtn);
        box.append(item);
      }
      $("catalogo-status").textContent=total+" paciente(s) "+(termo?"encontrado(s)":"cadastrado(s)");
      $("catalogo-pagina").textContent="Página "+(pagina+1)+" de "+Math.max(1,Math.ceil(total/tam));
      $("btn-pagina-anterior").disabled=pagina<=0;
      $("btn-pagina-proxima").disabled=(pagina+1)*tam>=total;
    }catch(e){if(token===versaoBusca){box.replaceChildren();$("catalogo-status").textContent=e.message;alerta(e.message,"erro");}}
    finally{if(token===versaoBusca)box.setAttribute("aria-busy","false");}
  }
  async function selecionar(id) {
    if(ocupado||!confirmaTroca())return;
    await tarefa(async()=>{
      limparContextoPaciente();
      $("atendimentos-status").textContent="Carregando o paciente selecionado…";
      const p=await PacientesService.obterPaciente(id);
      if(!p||p.id!==id)throw new Error("Cadastro não corresponde ao paciente selecionado.");
      PacientesService.selecionarPaciente(p);dirty=false;$("resultado-cadastro").textContent="Cadastro existente selecionado.";limparFichas();
      atendPagina=0;await Promise.all([carregarAtendimentos(),carregarCatalogo()]);
      alerta("Paciente selecionado. Escolha uma ficha salva ou inicie um novo atendimento.");
      $("historico-atendimentos").scrollIntoView({behavior:"smooth",block:"start"});
    });
  }
  function novoPaciente() {
    if(ocupado||!confirmaTroca())return;
    limparContextoPaciente();carregarCatalogo();
    $("identificacao-paciente").scrollIntoView({behavior:"smooth"});$("pac-nome").focus();
  }
  async function carregarAtendimentos() {
    const token=++versaoAtend,id=pc(),box=$("lista-atendimentos");
    box.replaceChildren();$("btn-atend-prev").disabled=true;$("btn-atend-next").disabled=true;
    atendTotal=0;$("atend-pagina").textContent="Página 1 de 1";
    if(!id){$("atendimentos-status").textContent="Selecione um paciente para consultar as fichas salvas.";return;}
    $("atendimentos-status").textContent="Carregando os registros…";
    try {
      // Cada página carrega até 20 de cada seção, sem dados clínicos.
      const listas=await Promise.all(Object.entries(tipos).map(async ([tipo,c])=>{
        const {data,error,count}=await window.sb.from(c.tabela).select("id,"+c.data+",created_at,profissional_nome",{count:"exact"})
          .eq("paciente_id",id).order(c.data,{ascending:false}).order("created_at",{ascending:false}).order("id").range(atendPagina*tam,(atendPagina+1)*tam-1);
        if(error)throw new Error("Não foi possível carregar os atendimentos.");
        return {tipo,linhas:data||[],count:count??0};
      }));
      if(token!==versaoAtend||id!==pc())return;
      atendTotal=Math.max(...listas.map(x=>x.count));
      if(atendPagina>0&&atendPagina*tam>=atendTotal){atendPagina=0;return carregarAtendimentos();}
      const soma=listas.reduce((n,x)=>n+x.count,0);
      $("atendimentos-status").textContent=soma+" ficha(s) registrada(s).";
      for(const {tipo,linhas} of listas) {
        if(!linhas.length)continue;
        box.append(texto("h3",tipos[tipo].label,"lista-subtitulo"));
        for(const f of linhas){
          const item=texto("div","","resultado-item");
          const info=texto("div","","paciente-info");info.append(texto("strong",dataBR(f[tipos[tipo].data])),texto("span",f.profissional_nome||"Profissional não informado"));
          item.append(info,botao("Abrir ficha",()=>abrirFicha(tipo,f.id,id)));box.append(item);
        }
      }
      if(!soma)box.append(texto("p","Nenhum atendimento salvo. Use os botões acima para iniciar.","catalogo-vazio"));
      $("atend-pagina").textContent="Página "+(atendPagina+1)+" de "+Math.max(1,Math.ceil(atendTotal/tam));
      $("btn-atend-prev").disabled=atendPagina<=0;$("btn-atend-next").disabled=(atendPagina+1)*tam>=atendTotal;
    }catch(e){if(token===versaoAtend&&id===pc()){$("atendimentos-status").textContent=e.message;alerta(e.message,"erro");}}
  }
  async function abrirFicha(tipo,fichaId,pacienteId) {
    if(ocupado||pc()!==pacienteId||!confirmaTroca())return;
    await tarefa(async()=>{
      ImpressaoService.cancelarPendente?.();
      // Se o carregamento falhar, não permanece uma ficha anterior aberta.
      servicos[tipo].limparFormulario(false);
      servicos[tipo].pacienteAtualId=pacienteId;fichaDirty[tipo]=false;
      const {data,error}=await window.sb.from(tipos[tipo].tabela).select("*").eq("id",fichaId).eq("paciente_id",pacienteId).single();
      if(error||!data||data.id!==fichaId||data.paciente_id!==pacienteId)throw new Error("Ficha não disponível para este paciente.");
      if(pc()!==pacienteId)return;
      servicos[tipo].preencherFormulario(data);fichaDirty[tipo]=false;
      ImpressaoService.definirFichaAtiva(tipo);atualizarEstado();$("estado-ficha").scrollIntoView({behavior:"smooth"});
    });
  }
  function novaFicha(tipo) {
    if(ocupado)return;
    if(!cadastrado()){alerta("Selecione ou cadastre um paciente.","aviso");return;}
    if(fichaDirty[tipo]&&!window.confirm("Descartar as mudanças ainda não salvas desta ficha?"))return;
    ImpressaoService.cancelarPendente?.();servicos[tipo].limparFormulario(false);servicos[tipo].pacienteAtualId=pc();fichaDirty[tipo]=false;ImpressaoService.definirFichaAtiva(tipo);atualizarEstado();$("estado-ficha").scrollIntoView({behavior:"smooth"});
  }
  async function imprimir(tipo) {
    if(ocupado)return;
    if(!cadastrado()||!fichaDoPaciente(tipo)){alerta("Selecione um paciente antes de imprimir.","aviso");return;}
    if(dirty||fichaDirty[tipo]||!servicos[tipo].fichaAtualId){alerta("Salve os dados do paciente e a ficha antes de imprimir.","aviso");return;}
    ImpressaoService.prepararEImprimir(tipo);
  }

  AssinaturaService.registrarCanvas("hist","canvas-assinatura-hist");
  AssinaturaService.registrarCanvas("cur","canvas-assinatura-cur");
  limparFichas();
  $("btn-toggle-perfil").addEventListener("click",()=>abrirPerfil());
  $("btn-completar-perfil").addEventListener("click",()=>abrirPerfil(ImpressaoService.fichaAtiva));
  $("btn-imprimir-topo").addEventListener("click",()=>imprimir(ImpressaoService.fichaAtiva));
  $("form-perfil-profissional").addEventListener("submit",e=>{e.preventDefault();tarefa(async()=>{
    $("perfil-resultado").textContent="Salvando identificação…";
    try {
      await PerfilProfissionalService.salvarPerfil({userId:usuario.id,email:usuario.email,nomeCompleto:$("perfil-nome").value,coren:$("perfil-coren").value,cargo:$("perfil-cargo").value});
      $("perfil-resultado").textContent="Identificação salva. Agora você pode salvar as fichas.";
      alerta("Perfil profissional salvo. Você pode concluir o atendimento.");
      atualizarEstado();
      if(retornarFicha){ImpressaoService.definirFichaAtiva(retornarFicha);retornarFicha=null;$("painel-perfil").classList.add("oculto");$("estado-ficha").scrollIntoView({behavior:"smooth",block:"start"});}
    }catch(e){$("perfil-resultado").textContent=e.message;throw e;}
  });});
  function pesquisar(){clearTimeout(buscaTimer);termo=$("campo-busca-paciente").value;pagina=0;carregarCatalogo();}
  $("btn-buscar-paciente").addEventListener("click",pesquisar);
  $("campo-busca-paciente").addEventListener("input",()=>{clearTimeout(buscaTimer);buscaTimer=setTimeout(pesquisar,350);});
  $("campo-busca-paciente").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("btn-buscar-paciente").click();}});
  $("btn-ver-todos").addEventListener("click",()=>{$("campo-busca-paciente").value="";pesquisar();});
  $("btn-pagina-anterior").addEventListener("click",()=>{if(pagina>0){pagina--;carregarCatalogo();}});
  $("btn-pagina-proxima").addEventListener("click",()=>{if((pagina+1)*tam<total){pagina++;carregarCatalogo();}});
  $("btn-novo-paciente").addEventListener("click",novoPaciente);
  $("form-paciente").addEventListener("input",()=>{dirty=true;atualizarEstado();});
  $("form-paciente").addEventListener("submit",e=>{e.preventDefault();tarefa(async()=>{
    const dados=Object.fromEntries([...e.target.querySelectorAll("[data-paciente-campo]")].map(el=>[el.dataset.pacienteCampo,el.value]));
    if(dados.id&&dados.id!==pc())throw new Error("Paciente selecionado foi alterado. Selecione novamente.");
    const eraNovo=!dados.id;
    await PacientesService.salvarPaciente(dados,usuario.id);
    dirty=false;
    if(eraNovo){limparFichas();atendPagina=0;clearTimeout(buscaTimer);$("campo-busca-paciente").value="";termo="";pagina=0;}
    $("resultado-cadastro").textContent="Paciente salvo e selecionado. Continue para o atendimento.";
    alerta("Paciente salvo no catálogo e selecionado. Escolha a ficha de atendimento.");await Promise.all([carregarCatalogo(),carregarAtendimentos()]);
    if(eraNovo)$("historico-atendimentos").scrollIntoView({behavior:"smooth",block:"start"});
  });});
  $("btn-novo-historico").addEventListener("click",()=>novaFicha("historico"));
  $("btn-novo-curativo").addEventListener("click",()=>novaFicha("curativo"));
  $("btn-atend-prev").addEventListener("click",()=>{if(atendPagina>0){atendPagina--;carregarAtendimentos();}});
  $("btn-atend-next").addEventListener("click",()=>{if((atendPagina+1)*tam<atendTotal){atendPagina++;carregarAtendimentos();}});
  document.querySelectorAll(".aba-btn").forEach(btn=>btn.addEventListener("click",()=>{ImpressaoService.definirFichaAtiva(btn.dataset.ficha);atualizarEstado();}));
  $("hist-peso").addEventListener("input",()=>FichaHistoricoService.atualizarImcNaTela());
  $("hist-altura").addEventListener("input",()=>FichaHistoricoService.atualizarImcNaTela());
  $("hist-classificacao-imc").addEventListener("input",e=>{e.target.dataset.editadoManualmente="true";});
  for(const [tipo,s] of Object.entries(servicos)){
    const curto=tipo==="historico"?"hist":"cur";
    const form=$("form-ficha-"+tipo);
    form.addEventListener("input",()=>{fichaDirty[tipo]=true;atualizarEstado();});
    $("canvas-assinatura-"+curto).addEventListener("pointerdown",event=>{if(!fichaDoPaciente(tipo)||ocupado||(s.fichaAtualId&&s.profissionalAtualId!==usuario.id)){event.stopImmediatePropagation();return;}fichaDirty[tipo]=true;atualizarEstado();},true);
    $("btn-limpar-ass-"+curto).addEventListener("click",()=>{AssinaturaService.limpar(curto);fichaDirty[tipo]=true;atualizarEstado();});
    $("btn-nova-ficha-"+curto).addEventListener("click",()=>novaFicha(tipo));
    $("btn-imprimir-"+curto).addEventListener("click",()=>imprimir(tipo));
    form.addEventListener("submit",e=>{e.preventDefault();
      if(!fichaDoPaciente(tipo)){alerta("Selecione o paciente antes de salvar a ficha.","aviso");return;}
      if(!perfilCompleto()){abrirPerfil(tipo);return;}
      tarefa(async()=>{
      if(!fichaDoPaciente(tipo))throw new Error("Selecione o paciente correspondente à ficha.");
      if(!perfilCompleto())throw new Error("Complete seu perfil profissional.");
      if(dirty)throw new Error("Salve primeiro as alterações de identificação do paciente.");
      // Nome e registro correspondem à conta autenticada.
      $(curto+"-profissional-nome").value=perfil().nome_completo;
      $(curto+"-profissional-coren").value=perfil().coren;
      const pacienteId=pc();await s.salvarFicha(pacienteId,usuario.id,perfil());fichaDirty[tipo]=false;
      alerta("Ficha salva com sucesso.");if(tipo==="curativo")window.dispatchEvent(new Event("consumo-atualizado"));await carregarAtendimentos();
    });});
  }
  try {
    const p=await PerfilProfissionalService.buscarPerfil(usuario.id);
    if(p)PerfilProfissionalService.aplicarNaInterface(p);
    else{
      try{
        const {data}=await window.sb.from("solicitacoes_profissionais").select("nome_completo,coren,estado").eq("user_id",usuario.id).maybeSingle();
        if(data?.estado==="aprovado"){$("perfil-nome").value=data.nome_completo||"";$("perfil-coren").value=data.coren||"";}
      }catch(_){/* O preenchimento manual continua disponível. */}
    }
  }catch(e){alerta(e.message,"erro");}
  atualizarEstado();await carregarCatalogo();
  window.addEventListener("beforeunload",e=>{if(dirty||Object.values(fichaDirty).some(Boolean)){e.preventDefault();e.returnValue="";}});
})().catch(e=>{
  const msg=document.getElementById("falha-acesso");
  if(msg){msg.hidden=false;msg.textContent=e.message||"Não foi possível inicializar o painel. Verifique sua conexão.";}
});
