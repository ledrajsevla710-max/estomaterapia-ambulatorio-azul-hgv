/* Proposta de documentação fotográfica privada. Não ativar sem homologação. */
(function(){
"use strict";
const BUCKET="hgv-fotos-curativo",TABELA="fotos_curativo",MAX=5*1024*1024;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fmt=dt=>new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Fortaleza"}).format(new Date(dt));
function validarContexto(c){if(!c||!UUID.test(c.fichaId||"")||!UUID.test(c.pacienteId||"")||!UUID.test(c.userId||"")||c.autor!==c.userId)throw Error("Abra sua ficha de curativo salva.");}
async function prepararImagem(f){
 if(!f||f.size<=0||f.size>32*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type||""))throw Error("Escolha uma foto JPEG, PNG, WebP ou HEIF válida, de até 32 MB.");
 let origem,liberar=()=>{};
 if(typeof createImageBitmap==="function"){try{origem=await createImageBitmap(f);liberar=()=>origem.close();}catch{}}
 if(!origem){const u=URL.createObjectURL(f);const img=new Image();try{await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=u});origem=img;liberar=()=>URL.revokeObjectURL(u);}catch{URL.revokeObjectURL(u);throw Error("Formato de foto indisponível neste aparelho.");}}
 const w=origem.width||origem.naturalWidth,h=origem.height||origem.naturalHeight,canvas=document.createElement("canvas");
 try{
  if(!w||!h)throw Error("Fotografia inválida.");
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Não foi possível preparar a foto.");
  // JPEG reprocessado localmente, sem metadados EXIF/GPS, sem corte ou filtro.
  for(const [dim,q] of [[3200,.94],[2600,.91],[2000,.88]]){
   const ratio=Math.min(1,dim/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
   ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(origem,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",q));
   if(blob?.type==="image/jpeg"&&blob.size>0&&blob.size<=MAX)return new File([blob],"fotografia.jpg",{type:"image/jpeg"});
  }
  throw Error("Não foi possível reduzir o arquivo a 5 MB. Tente outra foto.");
 }finally{canvas.width=canvas.height=0;liberar();}
}
async function enviar(db,c,f,id=crypto.randomUUID()){
 validarContexto(c);if(!UUID.test(id)||!f||f.type!=="image/jpeg"||f.size<=0||f.size>MAX)throw Error("Fotografia inválida.");
 const {data:auth,error:ae}=await db.auth.getUser();if(ae||auth?.user?.id!==c.userId)throw Error("Sessão indisponível. Entre novamente.");
 const {data:ficha,error:fe}=await db.from("fichas_curativo").select("id,paciente_id,profissional_id").eq("id",c.fichaId).eq("paciente_id",c.pacienteId).eq("profissional_id",c.userId).maybeSingle();
 if(fe||!ficha||ficha.id!==c.fichaId||ficha.paciente_id!==c.pacienteId||ficha.profissional_id!==c.userId)throw Error("Ficha indisponível ou sem autorização.");
 const caminho=c.userId+"/"+c.fichaId+"/"+id+".jpg",bucket=db.storage.from(BUCKET);
 const up=await bucket.upload(caminho,f,{contentType:"image/jpeg",cacheControl:"0",upsert:false});
 if(up.error)throw Error("Não foi possível confirmar o envio. Confira a ficha antes de tentar novamente.");
 let saved;
 try{const r=await db.from(TABELA).insert({id,ficha_id:c.fichaId}).select("id,ficha_id,caminho,registrado_em").single();if(!r.error&&r.data?.id===id&&r.data?.caminho===caminho)saved=r.data;}catch{}
 if(saved)return saved;
 // Verificar resposta ambígua antes de tentar compensação do arquivo.
 let lookup;try{lookup=await db.from(TABELA).select("id,ficha_id,caminho,registrado_em").eq("id",id).eq("ficha_id",c.fichaId).maybeSingle();}catch{}
 if(lookup?.data?.id===id&&lookup.data.caminho===caminho)return lookup.data;
 if(lookup&&!lookup.error&&!lookup.data){try{await bucket.remove([caminho]);}catch{}}
 throw Error("Não foi possível confirmar o registro da foto. Atualize a ficha antes de reenviar.");
}
async function listar(db,c){validarContexto(c);const r=await db.from(TABELA).select("id,ficha_id,caminho,registrado_em").eq("ficha_id",c.fichaId).order("registrado_em",{ascending:false}).limit(100);if(r.error)throw r.error;return (r.data||[]).filter(x=>x.ficha_id===c.fichaId&&x.caminho===c.userId+"/"+c.fichaId+"/"+x.id+".jpg");}
window.HGVFotoServico=Object.freeze({enviar,listar,prepararImagem,formatarHora:fmt});
if(window.HGV_FOTOS_ATIVADAS!==true)return;
const $=id=>document.getElementById(id),root=$("hgv-fotos-atendimento"),hora=$("cur-hora-wrap");if(!root||!hora)return;
hora.hidden=false;
const msg=$("hgv-fotos-msg"),acoes=$("hgv-fotos-acoes"),camera=$("hgv-foto-camera"),galeria=$("hgv-foto-galeria"),previa=$("hgv-foto-previa"),imagem=$("hgv-foto-imagem"),lista=$("hgv-fotos-lista"),confirmar=$("hgv-foto-confirmar"),remover=$("hgv-foto-remover");
let ctx=null,key="",pendente=null,url=null,geracao=0,busy=false,carregado=false,abertura=null;
const urls=new Set();
function clear(){geracao++;pendente=null;abertura=null;if(url)URL.revokeObjectURL(url);url=null;imagem.removeAttribute("src");previa.hidden=true;for(const u of urls)URL.revokeObjectURL(u);urls.clear();lista.replaceChildren();carregado=false;camera.value=galeria.value="";}
function clearPreview(){pendente=null;if(url)URL.revokeObjectURL(url);url=null;imagem.removeAttribute("src");previa.hidden=true;}
function pronta(){return !!ctx?.disponivel&&!!ctx?.fichaId&&ctx.autor===ctx.userId;}
function controls(){acoes.hidden=!pronta();for(const b of [$("hgv-foto-camera-btn"),$("hgv-foto-galeria-btn"),confirmar,remover])b.disabled=busy||!pronta();previa.hidden=!pendente||!pronta();}
async function carregar(){
 if(!pronta()||carregado)return;carregado=true;const token=geracao,c={...ctx};
 try{
  const rows=await listar(window.sb,c);if(token!==geracao)return;lista.replaceChildren();
  for(const f of rows){const figure=document.createElement("figure"),caption=document.createElement("figcaption"),b=document.createElement("button");caption.textContent="Anexada em "+fmt(f.registrado_em)+" (PI)";b.type="button";b.className="btn btn-secundario";b.textContent="Ver foto";figure.append(caption,b);lista.append(figure);
   b.onclick=async()=>{if(!pronta()||token!==geracao)return;b.disabled=true;try{const {data,error}=await window.sb.storage.from(BUCKET).download(f.caminho,{}, {cache:"no-store"});if(token!==geracao)return;if(error||!data||data.type!=="image/jpeg")throw Error();const u=URL.createObjectURL(data);urls.add(u);const img=document.createElement("img");img.alt="Fotografia anexada ao atendimento";img.src=u;figure.insertBefore(img,b);b.remove();}catch{if(token===geracao){b.disabled=false;msg.textContent="Não foi possível abrir a fotografia."}}};
  }
  if(token===geracao)msg.textContent=rows.length?"Fotografias registradas nesta ficha.":"Nenhuma foto registrada nesta ficha.";
 }catch{if(token===geracao){carregado=false;msg.textContent="Fotografias indisponíveis. Confirme a homologação e o acesso."}}
}
function contexto(c){
 const k=[c.pacienteId,c.fichaId,c.autor,c.userId,c.emCurativo].join("|");
 if(k!==key){clear();key=k;}
 ctx=c;root.hidden=!c.emCurativo||!c.pacienteId;
 if(root.hidden)return;
 if(!c.fichaId){msg.textContent="Salve a ficha de curativo antes de anexar fotografias.";}
 else if(c.autor!==c.userId){msg.textContent="Fotografias nesta proposta são restritas ao profissional autor da ficha.";}
 else if(!c.disponivel){msg.textContent="Salve as alterações da ficha antes de fotografar.";}
 controls();if(pronta())carregar();
}
function abrir(input){if(busy||!pronta())return;abertura=key;input.value="";input.click();}
async function escolher(input){
 const f=input.files?.[0];input.value="";if(!f||key!==abertura||!pronta())return;
 abertura=null;const token=geracao;busy=true;controls();msg.textContent="Preparando foto no aparelho…";
 try{const nova=await prepararImagem(f);if(token!==geracao||!pronta())return;clearPreview();pendente=nova;url=URL.createObjectURL(nova);imagem.src=url;msg.textContent="Confira a imagem e anexe à ficha. O horário será registrado pelo servidor.";}
 catch(e){if(token===geracao)msg.textContent=e.message||"Não foi possível preparar a foto.";}
 finally{busy=false;controls();}
}
$("hgv-foto-camera-btn").onclick=()=>abrir(camera);$("hgv-foto-galeria-btn").onclick=()=>abrir(galeria);
camera.onchange=()=>escolher(camera);galeria.onchange=()=>escolher(galeria);remover.onclick=()=>{clearPreview();msg.textContent="Prévia removida.";controls();};
confirmar.onclick=async()=>{if(busy||!pronta()||!pendente)return;const token=geracao,c={...ctx},f=pendente;busy=true;controls();msg.textContent="Anexando fotografia…";
 try{await enviar(window.sb,c,f);if(token!==geracao)return;clearPreview();carregado=false;await carregar();}
 catch(e){if(token===geracao){clearPreview();carregado=false;msg.textContent=e.message||"Registro não confirmado.";}}
 finally{busy=false;controls();}
};
window.addEventListener("pagehide",clear);
window.HGVFotoAtendimento=Object.freeze({contexto,enviando:()=>busy,rascunho:()=>!!pendente});
})();
