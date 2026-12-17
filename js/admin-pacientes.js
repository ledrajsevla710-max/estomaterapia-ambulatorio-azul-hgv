/* Fluxo administrativo: apenas registra uma decisão assistencial já tomada. */
const AdminPacientes=(()=>{
 const $=id=>document.getElementById(id), tamanho=20;
 const campos="id,nome_completo,cartao_sus,data_nascimento,situacao_atendimento,ciclo_atendimento,reincidencias,versao_situacao,ultima_alta_em,ultima_readmissao_em";
 let usuario=null,ativo=false,geracao=0,versaoDetalhe=0,versaoHistorico=0,pagina=0,total=0,hpagina=0,htotal=0,selecionado=null,ocupado=false;
 const texto=(tag,t,cls)=>Acessos.elemento(tag,t,cls);
 const data=v=>v?new Date(v).toLocaleString("pt-BR",{timeZone:"America/Fortaleza",dateStyle:"short",timeStyle:"short"}):"—";
 const situacao=p=>p.situacao_atendimento==="alta"?"Alta":"Em atendimento";
 function fechar(){
  ++versaoDetalhe;++versaoHistorico;selecionado=null;hpagina=0;htotal=0;
  $("admin-paciente-detalhe").hidden=true;$("admin-paciente-nome").textContent="";$("admin-paciente-resumo").textContent="";
  $("admin-transicao-observacao").value="";$("admin-reincidencia").value="";$("admin-transicao-status").textContent="";
  $("admin-paciente-historico").replaceChildren();$("admin-historico-paginacao").hidden=true;
 }
 function limpar(){
  ++geracao;ativo=false;fechar();$("admin-pacientes-lista").replaceChildren();
  $("admin-pacientes-status").textContent="";$("admin-pacientes-paginacao").hidden=true;$("admin-busca-termo").value="";
  pagina=0;total=0;
 }
 async function autorizado(){
  const u=await Acessos.usuario();
  if(!ativo||!u||u.id!==usuario?.id||await Acessos.papel(u.id)!=="administrador")throw Error("Acesso administrativo indisponível.");
 }
 function paginar(prefix,p,n){
  const max=Math.max(1,Math.ceil(n/tamanho));
  $(prefix+"-paginacao").hidden=max<=1;
  $(prefix+"-pagina").textContent="Página "+(p+1)+" de "+max;
  $(prefix+"-prev").disabled=p<=0||ocupado;$(prefix+"-next").disabled=p+1>=max||ocupado;
 }
 async function buscar(){
  if(!ativo)return;
  fechar();const token=++geracao;
  $("admin-pacientes-lista").replaceChildren();$("admin-pacientes-paginacao").hidden=true;$("admin-pacientes-status").textContent="Carregando…";
  try {
   await autorizado();if(!ativo||token!==geracao)return;
   const termo=$("admin-busca-termo").value.trim(),filtro=$("admin-busca-situacao").value;
   let q=window.sb.from("pacientes").select(campos,{count:"exact"});
   if(filtro==="reincidencias")q=q.gte("reincidencias",1);
   else if(filtro==="alta"||filtro==="em_atendimento")q=q.eq("situacao_atendimento",filtro);
   const numeros=termo.replace(/\D+/g,"");
   if(termo&&numeros.length>=4&&/^[0-9.\s-]+$/.test(termo))q=q.ilike("cartao_sus","%"+numeros+"%");
   else if(termo)q=q.ilike("nome_completo","%"+termo.replace(/[\\%_]/g,"\\$&")+"%");
   const {data:linhas,error,count}=await q.order("nome_completo").order("id").range(pagina*tamanho,(pagina+1)*tamanho-1);
   if(!ativo||token!==geracao)return;
   if(error)throw Error("Não foi possível consultar pacientes.");
   total=count||0;if(pagina>0&&pagina*tamanho>=total){pagina=0;return buscar();}
   $("admin-pacientes-status").textContent=total?total+" paciente(s)":"Nenhum paciente encontrado.";
   for(const p of linhas||[]){
    const row=texto("article","","request-row"),info=texto("div","","request-info"),acoes=texto("div","","request-actions");
    info.append(texto("h3",p.nome_completo),texto("p","SUS: "+(p.cartao_sus||"—")+(p.data_nascimento?" · Nasc.: "+p.data_nascimento.split("-").reverse().join("/"):"")),texto("p",situacao(p)+" · "+(p.ciclo_atendimento-1)+" readmissão(ões) · "+p.reincidencias+" reincidência(s)"));
    const abrir=texto("button",p.situacao_atendimento==="alta"?"Readmitir":"Registrar alta","btn btn-secundario");abrir.type="button";abrir.addEventListener("click",()=>abrirPaciente(p.id));acoes.append(abrir);
    row.append(info,acoes);$("admin-pacientes-lista").append(row);
   }
   paginar("admin-pacientes",pagina,total);
  }catch(e){if(ativo&&token===geracao)$("admin-pacientes-status").textContent=e.message||"Não foi possível consultar pacientes.";}
 }
 async function historico(){
  if(!selecionado)return;
  const token=versaoDetalhe,htoken=++versaoHistorico,id=selecionado.id;
  $("admin-paciente-historico").replaceChildren();$("admin-historico-paginacao").hidden=true;
  try{
   await autorizado();if(!ativo||token!==versaoDetalhe||htoken!==versaoHistorico)return;
   const {data:linhas,error,count}=await window.sb.from("paciente_transicoes").select("tipo,ciclo,reincidencia,observacao,registrado_em",{count:"exact"}).eq("paciente_id",id).order("versao",{ascending:false}).range(hpagina*tamanho,(hpagina+1)*tamanho-1);
   if(!ativo||token!==versaoDetalhe||htoken!==versaoHistorico)return;
   if(error)throw Error("Não foi possível consultar o histórico.");
   htotal=count||0;
   for(const h of linhas||[]){
    const row=texto("article","","request-row"),info=texto("div","","request-info");
    info.append(texto("strong",(h.tipo==="alta"?"Alta":"Readmissão")+" · Ciclo "+h.ciclo),texto("p",data(h.registrado_em)+(h.tipo==="readmissao"?" · Reincidência: "+(h.reincidencia?"Sim":"Não"):"")));
    if(h.observacao)info.append(texto("p",h.observacao));
    row.append(info);$("admin-paciente-historico").append(row);
   }
   if(!htotal)$("admin-paciente-historico").append(texto("p","Nenhuma alta ou readmissão registrada.","muted"));
   paginar("admin-historico",hpagina,htotal);
  }catch(e){if(ativo&&token===versaoDetalhe&&htoken===versaoHistorico)$("admin-paciente-historico").append(texto("p",e.message,"muted"));}
 }
 async function abrirPaciente(id){
  if(!ativo||ocupado)return;
  fechar();const token=versaoDetalhe;
  try{
   await autorizado();if(!ativo||token!==versaoDetalhe)return;
   const {data:p,error}=await window.sb.from("pacientes").select(campos).eq("id",id).single();
   if(!ativo||token!==versaoDetalhe)return;
   if(error||!p||p.id!==id)throw Error("Paciente indisponível.");
   selecionado=p;$("admin-paciente-nome").textContent=p.nome_completo;
   $("admin-paciente-resumo").textContent=situacao(p)+" · Ciclo "+p.ciclo_atendimento+" · Reincidências: "+p.reincidencias;
   $("admin-reincidencia-campo").hidden=p.situacao_atendimento!=="alta";$("admin-reincidencia").required=p.situacao_atendimento==="alta";
   $("admin-transicao-enviar").textContent=p.situacao_atendimento==="alta"?"Registrar readmissão":"Registrar alta";
   $("admin-paciente-detalhe").hidden=false;
   $("admin-paciente-detalhe").scrollIntoView({behavior:"smooth",block:"start"});await historico();
  }catch(e){if(ativo&&token===versaoDetalhe)$("admin-pacientes-status").textContent=e.message;}
 }
 async function registrar(e){
  e.preventDefault();if(!ativo||ocupado||!selecionado)return;
  const p=selecionado,token=versaoDetalhe,readmitir=p.situacao_atendimento==="alta";
  const reinc=$("admin-reincidencia").value;
  if(readmitir&&!["sim","nao"].includes(reinc)){$("admin-transicao-status").textContent="Informe se houve reincidência.";return;}
  if(!window.confirm((readmitir?"Registrar readmissão de ":"Registrar alta de ")+p.nome_completo+"? Confirme a decisão do profissional responsável."))return;
  ocupado=true;$("admin-transicao-enviar").disabled=true;$("admin-transicao-status").textContent="Registrando…";
  try{
   await autorizado();if(!ativo||token!==versaoDetalhe)return;
   const {error}=await window.sb.rpc("hgv_registrar_transicao",{p_paciente:p.id,p_versao:p.versao_situacao,p_tipo:readmitir?"readmissao":"alta",p_reincidencia:readmitir?reinc==="sim":null,p_observacao:$("admin-transicao-observacao").value.trim()});
   if(!ativo||token!==versaoDetalhe)return;
   if(error)throw Error("Não foi possível registrar. Atualize a lista e confira a situação.");
   fechar();await buscar();
  }catch(e){if(ativo&&token===versaoDetalhe)$("admin-transicao-status").textContent=e.message;}
  finally{ocupado=false;$("admin-transicao-enviar").disabled=false;}
 }
 function mostrar(u){usuario=u;ativo=true;pagina=0;buscar();}
 $("admin-busca-pacientes").addEventListener("submit",e=>{e.preventDefault();if(!ocupado){pagina=0;buscar();}});
 $("admin-busca-situacao").addEventListener("change",()=>{if(!ocupado){pagina=0;buscar();}});
 $("admin-pacientes-prev").onclick=()=>{if(!ocupado&&pagina>0){pagina--;buscar();}};
 $("admin-pacientes-next").onclick=()=>{if(!ocupado&&(pagina+1)*tamanho<total){pagina++;buscar();}};
 $("admin-paciente-fechar").onclick=()=>{if(!ocupado)fechar();};
 $("admin-historico-prev").onclick=()=>{if(!ocupado&&hpagina>0){hpagina--;historico();}};
 $("admin-historico-next").onclick=()=>{if(!ocupado&&(hpagina+1)*tamanho<htotal){hpagina++;historico();}};
 $("admin-transicao").addEventListener("submit",registrar);
 return {mostrar,limpar};
})();
