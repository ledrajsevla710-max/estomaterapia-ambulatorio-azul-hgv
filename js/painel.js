/* Catálogo, prontuário e atendimentos. Dados reais somente após autorização. */
(async function inicializarPainel() {
  const $=id=>document.getElementById(id);
  let confirmarSaida=()=>window.confirm("Deseja realmente encerrar a sessão do Curativo Azul?"), limparPendencias=()=>{Acompanhamento.encerrar();};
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
  let usuario;
  try{usuario=await AuthService.exigirAutenticacaoNoPainel();}
  catch(e){const box=$("falha-acesso");box.hidden=false;box.textContent=e.message+" Recarregue a página.";return;}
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
  const alerta=(msg,tipo="erro")=>{$("alerta-global").textContent=msg;$("alerta-global").className="alerta ativo alerta-"+tipo;};
  const limparAlerta=()=>{$("alerta-global").textContent="";$("alerta-global").className="alerta";};
  const pc=()=>PacientesService.pacienteSelecionado?.id||null;
  const tam=20;
  let pagina=0,total=0,termo="",versaoBusca=0,versaoAtend=0,atendPagina=0,atendTotal=0,ocupado=false,dirty=false;
  let fichaDirty={historico:false,curativo:false};
  let buscaTimer=null,retornarFicha=null;
  const cadastrado=()=>Boolean(pc());
  const emAtendimento=()=>cadastrado()&&PacientesService.pacienteSelecionado.situacao_atendimento!=="alta";
  const cicloPaciente=()=>PacientesService.pacienteSelecionado?.ciclo_atendimento||1;
  const fichaDoPaciente=tipo=>cadastrado()&&servicos[tipo].pacienteAtualId===pc();
  const podeEditar=tipo=>emAtendimento()&&fichaDoPaciente(tipo)&&servicos[tipo].cicloAtual===cicloPaciente()&&(!servicos[tipo].fichaAtualId||servicos[tipo].profissionalAtualId===usuario.id);
  const confirmaTroca=()=> !(dirty||Object.values(fichaDirty).some(Boolean)) || window.confirm("Existem mudanças não salvas. Deseja descartá-las?");
  confirmarSaida=()=>{if(ocupado){alerta("Aguarde a conclusão da operação antes de sair.","aviso");return false;}return window.confirm(dirty||Object.values(fichaDirty).some(Boolean)?"Existem alterações não salvas. Deseja sair e descartá-las?":"Deseja realmente encerrar a sessão do Curativo Azul?");};
  limparPendencias=()=>{Acompanhamento.encerrar();limparContextoPaciente();dirty=false;fichaDirty={historico:false,curativo:false};};
  function abrirPerfil(tipo=null) {
    retornarFicha=tipo;
    $("painel-perfil").classList.remove("oculto");
    $("perfil-resultado").textContent=tipo?"Informe seu nome e COREN.":"";
    $("painel-perfil").scrollIntoView({behavior:"smooth",block:"start"});
    $("perfil-nome").focus({preventScroll:true});
  }
  let ultimoPaciente=null;
  function atualizarEstado() {
    window.DeclaracaoService?.atualizar();
    const paciente=PacientesService.pacienteSelecionado;
    if($("ca-transicao-enviar")){
      $("ca-transicao-enviar").disabled=!paciente?.id||ocupado||dirty||Object.values(fichaDirty).some(Boolean);
      $("ca-transicao-enviar").textContent=paciente?.situacao_atendimento==="alta"?"Registrar readmissão":"Registrar alta";
      $("ca-transicao-reincidencia-campo").hidden=paciente?.situacao_atendimento!=="alta";
      $("ca-transicao-reincidencia").required=paciente?.situacao_atendimento==="alta";
      $("ca-transicao-resumo").textContent=paciente?.id?paciente.nome_completo+" · "+(paciente.situacao_atendimento==="alta"?"Alta":"Em atendimento")+" · Ciclo "+paciente.ciclo_atendimento+" · Reincidências: "+(paciente.reincidencias||0):"Selecione um paciente.";
    }
    if(ultimoPaciente!==(paciente?.id||null)){ultimoPaciente=paciente?.id||null;window.dispatchEvent(new Event("ca-paciente-alterado"));}
    $("atalhos-paciente").hidden=!cadastrado();
    $("perfil-pendente").hidden=perfilCompleto();
    if(!perfilCompleto()) $("badge-profissional").textContent="Identificação profissional pendente";
    $("btn-iniciar-atendimento").hidden=!cadastrado();
    $("titulo-cadastro-paciente").textContent=cadastrado()?"Cadastro do paciente selecionado":"Novo cadastro de paciente";
    $("btn-salvar-paciente").textContent=cadastrado()?"Atualizar cadastro":"Salvar paciente";
    $("paciente-atendimento").textContent=cadastrado()?paciente.nome_completo+" · Cartão SUS: "+(paciente.cartao_sus||"não informado")+" · "+(emAtendimento()?"Em atendimento":"Alta")+(cicloPaciente()>1?" · Ciclo "+cicloPaciente()+" · "+(paciente.reincidencias||0)+" reincidência(s)":""):"Selecione ou cadastre um paciente.";

    for(const tipo of Object.keys(servicos)) {
      const s=servicos[tipo], form=$("form-ficha-"+tipo);
      const permite=podeEditar(tipo);
      for(const el of form.querySelectorAll("input,select,textarea,button")) {
        if(el.id.startsWith("btn-imprimir")){el.disabled=ocupado||!fichaDoPaciente(tipo)||!s.fichaAtualId||dirty||fichaDirty[tipo];continue;}
        if(el.id.startsWith("btn-nova-ficha")){el.disabled=ocupado||!emAtendimento();continue;}
        el.disabled=!permite||ocupado;
      }
    }
    $("btn-novo-historico").disabled=!emAtendimento()||ocupado;
    $("btn-novo-curativo").disabled=!emAtendimento()||ocupado;
    $("btn-salvar-paciente").disabled=ocupado;
    $("form-paciente").querySelectorAll("input,select,textarea").forEach(el=>el.disabled=ocupado);
    const ativo=ImpressaoService.fichaAtiva, ficha=servicos[ativo];
    $("btn-imprimir-topo").disabled=ocupado||!fichaDoPaciente(ativo)||!ficha.fichaAtualId||dirty||fichaDirty[ativo];
    const situacao=!cadastrado()?"Selecione um paciente.":!emAtendimento()?"Alta · somente leitura":!podeEditar(ativo)?
      "Somente leitura":dirty||fichaDirty[ativo]?"Alterações pendentes":!ficha.fichaAtualId?"Novo atendimento":"";
    $("estado-ficha").textContent=cadastrado()?"Paciente: "+paciente.nome_completo+(situacao?" · "+situacao:""):situacao;
  }
  function limparFichas() {
    ImpressaoService.cancelarPendente?.();
    for(const [tipo,s] of Object.entries(servicos)) {
      s.limparFormulario(false);
      // Um formulário novo também fica vinculado ao paciente selecionado.
      s.pacienteAtualId=pc();s.cicloAtual=cicloPaciente();fichaDirty[tipo]=false;
    }
    atualizarEstado();
  }
  function limparContextoPaciente() {
    window.DeclaracaoService?.apagar();
    // Invalida respostas antigas imediatamente, antes de buscar outro cadastro.
    versaoAtend++;atendPagina=0;atendTotal=0;retornarFicha=null;
    $("lista-atendimentos").replaceChildren();
    $("atendimentos-status").textContent="";
    $("atend-pagina").textContent="Página 1 de 1";
    $("btn-atend-prev").disabled=true;$("btn-atend-next").disabled=true;
    $("resultado-cadastro").textContent="";
    limparAlerta();
    PacientesService.novoPaciente();dirty=false;
    ImpressaoService.definirFichaAtiva("historico");
    limparFichas();
  }
  async function tarefa(fn) {
    if(ocupado) return;
    ocupado=true; limparAlerta(); atualizarEstado();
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
        if(p.situacao_atendimento==="alta")info.append(texto("span","Alta","selecionado-tag"));
        if(p.id===pc()){item.classList.add("resultado-selecionado");info.append(texto("span","Selecionado","selecionado-tag"));}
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
      PacientesService.selecionarPaciente(p);dirty=false;limparFichas();
      atendPagina=0;await Promise.all([carregarAtendimentos(),carregarCatalogo()]);
      $("historico-atendimentos").scrollIntoView({behavior:"smooth",block:"start"});
    });
  }
  function novoPaciente() {
    if(ocupado||!confirmaTroca())return;
    limparContextoPaciente();carregarCatalogo();
    $("identificacao-paciente").scrollIntoView({behavior:"smooth"});$("pac-nome").focus();
  }
  await Acompanhamento.preparar();
  Acompanhamento.iniciar({pc, selecionar, servicos, podeEditar, fichaDirty, atualizarEstado, alerta, ocupado:()=>ocupado});
  async function carregarAtendimentos() {
    Acompanhamento.invalidar();
    const token=++versaoAtend,id=pc(),box=$("lista-atendimentos");
    box.replaceChildren();$("btn-atend-prev").disabled=true;$("btn-atend-next").disabled=true;
    atendTotal=0;$("atend-pagina").textContent="Página 1 de 1";
    if(!id){$("atendimentos-status").textContent="";return;}
    $("atendimentos-status").textContent="Carregando os registros…";
    try {
      // Cada página carrega até 20 de cada seção, sem dados clínicos.
      const listas=await Promise.all(Object.entries(tipos).map(async ([tipo,c])=>{
        const {data,error,count}=await window.sb.from(c.tabela).select("id,"+c.data+",created_at,profissional_nome,ciclo_atendimento",{count:"exact"})
          .eq("paciente_id",id).order(c.data,{ascending:false}).order("created_at",{ascending:false}).order("id").range(atendPagina*tam,(atendPagina+1)*tam-1);
        if(error)throw new Error("Não foi possível carregar os atendimentos.");
        return {tipo,linhas:data||[],count:count??0};
      }));
      if(token!==versaoAtend||id!==pc())return;
      atendTotal=Math.max(...listas.map(x=>x.count));
      if(atendPagina>0&&atendPagina*tam>=atendTotal){atendPagina=0;return carregarAtendimentos();}
      const soma=listas.reduce((n,x)=>n+x.count,0);
      $("atendimentos-status").textContent=soma===0?"Nenhuma ficha.":soma+" "+(soma===1?"ficha":"fichas");
      for(const {tipo,linhas} of listas) {
        if(!linhas.length)continue;
        box.append(texto("h3",tipos[tipo].label,"lista-subtitulo"));
        for(const f of linhas){
          const item=texto("div","","resultado-item");
          const info=texto("div","","paciente-info");info.append(texto("strong",dataBR(f[tipos[tipo].data])),texto("span",f.profissional_nome||"Profissional não informado"));
          if(cicloPaciente()>1)info.append(texto("span","Ciclo "+(f.ciclo_atendimento||1)));
          item.append(info,botao("Abrir ficha",()=>abrirFicha(tipo,f.id,id)));box.append(item);
        }
      }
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
      servicos[tipo].pacienteAtualId=pacienteId;servicos[tipo].cicloAtual=cicloPaciente();fichaDirty[tipo]=false;
      const {data,error}=await window.sb.from(tipos[tipo].tabela).select("*").eq("id",fichaId).eq("paciente_id",pacienteId).single();
      if(error||!data||data.id!==fichaId||data.paciente_id!==pacienteId)throw new Error("Ficha não disponível para este paciente.");
      if(pc()!==pacienteId)return;
      servicos[tipo].preencherFormulario(data);fichaDirty[tipo]=false;
      ImpressaoService.definirFichaAtiva(tipo);atualizarEstado();$("estado-ficha").scrollIntoView({behavior:"smooth"});
    });
  }
  // Transições assistenciais no painel de enfermagem. O servidor valida categoria, versão e ciclo.
  let versaoTransicao=0;
  async function carregarTransicoes(){
    const box=$("ca-transicao-historico"),id=pc(),token=++versaoTransicao;if(!box)return;
    box.replaceChildren();if(!id)return;
    try{
      const {data,error}=await window.sb.from("paciente_transicoes").select("tipo,ciclo,reincidencia,observacao,registrado_em").eq("paciente_id",id).order("versao",{ascending:false}).limit(50);
      if(token!==versaoTransicao||id!==pc())return;if(error)throw error;
      for(const h of data||[]){const row=texto("article","","resultado-item"),info=texto("div","","paciente-info");info.append(texto("strong",(h.tipo==="alta"?"Alta":"Readmissão")+" · Ciclo "+h.ciclo),texto("span",new Date(h.registrado_em).toLocaleString("pt-BR")+(h.tipo==="readmissao"?" · Reincidência: "+(h.reincidencia?"Sim":"Não"):"")));if(h.observacao)info.append(texto("p",h.observacao));row.append(info);box.append(row);}
      if(!data?.length)box.append(texto("p","Nenhuma alta ou readmissão registrada."));
    }catch(e){if(token===versaoTransicao&&id===pc())box.append(texto("p","Não foi possível consultar o histórico."));}
  }
  if($("ca-transicao-form")){
    window.addEventListener("ca-alta-aberta",carregarTransicoes);
    window.addEventListener("ca-paciente-alterado",()=>{$("ca-transicao-form").reset();$("ca-transicao-status").textContent="";versaoTransicao++;$("ca-transicao-historico").replaceChildren();});
    $("ca-transicao-form").addEventListener("submit",e=>{
      e.preventDefault();const p=PacientesService.pacienteSelecionado;
      if(!p?.id||ocupado||dirty||Object.values(fichaDirty).some(Boolean))return;
      const readmitir=p.situacao_atendimento==="alta",reinc=$("ca-transicao-reincidencia").value,obs=$("ca-transicao-observacao").value.trim();
      if(readmitir&&!["sim","nao"].includes(reinc))return;
      if(!window.confirm((readmitir?"Registrar readmissão de ":"Registrar alta de ")+p.nome_completo+"? Confirme a decisão assistencial."))return;
      tarefa(async()=>{
        if(pc()!==p.id)return;
        const {error}=await window.sb.rpc("hgv_registrar_transicao",{p_paciente:p.id,p_versao:p.versao_situacao,p_tipo:readmitir?"readmissao":"alta",p_reincidencia:readmitir?reinc==="sim":null,p_observacao:obs});
        if(error)throw Error("Não foi possível registrar. Selecione o paciente novamente e confira a situação.");
        // Limpa as fichas abertas e recarrega a situação do mesmo paciente, sem alterar registros anteriores.
        try{
          const atualizado=await PacientesService.obterPaciente(p.id);
          PacientesService.selecionarPaciente(atualizado);dirty=false;limparFichas();atendPagina=0;
          $("ca-transicao-form").reset();atualizarEstado();await Promise.all([carregarTransicoes(),carregarAtendimentos(),carregarCatalogo()]);
          $("ca-transicao-status").textContent=readmitir?"Readmissão registrada.":"Alta registrada.";
        }catch(err){limparContextoPaciente();throw Error("Transição registrada; selecione novamente o paciente para atualizar o painel.");}
      });
    });
  }
  function novaFicha(tipo) {
    if(ocupado)return;
    if(!emAtendimento()){alerta(cadastrado()?"Paciente de alta. Registre a readmissão na opção Alta e readmissão.":"Selecione ou cadastre um paciente.","aviso");return;}
    if(fichaDirty[tipo]&&!window.confirm("Descartar as mudanças ainda não salvas desta ficha?"))return;
    ImpressaoService.cancelarPendente?.();servicos[tipo].limparFormulario(false);servicos[tipo].pacienteAtualId=pc();servicos[tipo].cicloAtual=cicloPaciente();fichaDirty[tipo]=false;ImpressaoService.definirFichaAtiva(tipo);atualizarEstado();$("estado-ficha").scrollIntoView({behavior:"smooth"});
  }
  async function imprimir(tipo) {
    if(ocupado)return;
    if(!cadastrado()||!fichaDoPaciente(tipo)){alerta("Selecione um paciente antes de imprimir.","aviso");return;}
    if(dirty||fichaDirty[tipo]||!servicos[tipo].fichaAtualId){alerta("Salve os dados do paciente e a ficha antes de imprimir.","aviso");return;}
    ImpressaoService.prepararEImprimir(tipo);
  }

  window.DeclaracaoService?.configurar({paciente:()=>PacientesService.pacienteSelecionado, perfil, tabelas:TABELAS_DB, pode:()=>cadastrado()&&perfilCompleto()&&!ocupado&&!dirty, alerta, autorizar:async()=>{const u=await AuthService.obterUsuarioAtual();return u?.id===usuario.id&&await AuthService.verificarAutorizacao(usuario.id);}, dataPreferida:()=>fichaDoPaciente("curativo")&&servicos.curativo.fichaAtualId&&!fichaDirty.curativo?$("cur-data-atendimento").value:""});
  limparFichas();
  $("btn-toggle-perfil").addEventListener("click",()=>abrirPerfil());
  $("btn-completar-perfil").addEventListener("click",()=>abrirPerfil(ImpressaoService.fichaAtiva));
  $("btn-imprimir-topo").addEventListener("click",()=>imprimir(ImpressaoService.fichaAtiva));
  $("form-perfil-profissional").addEventListener("submit",e=>{e.preventDefault();tarefa(async()=>{
    $("perfil-resultado").textContent="Salvando identificação…";
    try {
      await PerfilProfissionalService.salvarPerfil({userId:usuario.id,email:usuario.email,nomeCompleto:$("perfil-nome").value,coren:$("perfil-coren").value,cargo:$("perfil-cargo").value});
      $("perfil-resultado").textContent="";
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
    $("resultado-cadastro").textContent="";
    await Promise.all([carregarCatalogo(),carregarAtendimentos()]);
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
    $("btn-nova-ficha-"+curto).addEventListener("click",()=>novaFicha(tipo));
    $("btn-imprimir-"+curto).addEventListener("click",()=>imprimir(tipo));
    form.addEventListener("submit",e=>{e.preventDefault();
      if(!fichaDoPaciente(tipo)){alerta("Selecione o paciente antes de salvar a ficha.","aviso");return;}
      if(!podeEditar(tipo)){alerta("Atendimento encerrado ou ficha de outro ciclo. Selecione uma ficha atual.","aviso");return;}
      if(!perfilCompleto()){abrirPerfil(tipo);return;}
      tarefa(async()=>{
      if(!podeEditar(tipo))throw new Error("Atendimento encerrado ou ficha de outro ciclo.");
      if(!perfilCompleto())throw new Error("Complete seu perfil profissional.");
      if(dirty)throw new Error("Salve primeiro as alterações de identificação do paciente.");
      // Nome e registro correspondem à conta autenticada.
      $(curto+"-profissional-nome").value=perfil().nome_completo;
      $(curto+"-profissional-coren").value=perfil().coren;
      const pacienteId=pc(), concluirRascunho=Acompanhamento.aposSalvar(tipo);
      await s.salvarFicha(pacienteId,usuario.id,perfil());
      concluirRascunho();
      fichaDirty[tipo]=false;
      if(tipo==="curativo")window.dispatchEvent(new Event("consumo-atualizado"));await carregarAtendimentos();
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
  window.addEventListener("pageshow",e=>{if(e.persisted){$("painel-principal").hidden=true;location.reload();}});
  window.addEventListener("pagehide",e=>{if(e.persisted)$("painel-principal").hidden=true;});
  window.sb.auth.onAuthStateChange?.((event,session)=>{if(event==="SIGNED_OUT"||session?.user?.id&&session.user.id!==usuario.id){$("painel-principal").hidden=true;Acompanhamento.encerrar();window.DeclaracaoService?.apagar();location.replace("index.html?saida=1");}});
  window.addEventListener("beforeunload",e=>{if(dirty||Object.values(fichaDirty).some(Boolean)){e.preventDefault();e.returnValue="";}});
})().catch(e=>{
  const msg=document.getElementById("falha-acesso");
  if(msg){msg.hidden=false;msg.textContent=e.message||"Não foi possível inicializar o painel. Verifique sua conexão.";}
});


