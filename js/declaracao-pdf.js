/* PDF A4 de declarações, criado inteiramente no aparelho. Sem serviços externos. */
(function(root){
"use strict";
const W=595.28,H=841.89,M=54, enc=new TextEncoder();
const bytes=s=>enc.encode(s);
const join=parts=>{const out=new Uint8Array(parts.reduce((n,v)=>n+v.length,0));let at=0;for(const v of parts){out.set(v,at);at+=v.length;}return out;};
const extra={"€":128,"‚":130,"ƒ":131,"„":132,"…":133,"†":134,"‡":135,"ˆ":136,"‰":137,"Š":138,"‹":139,"Œ":140,"Ž":142,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"˜":152,"™":153,"š":154,"›":155,"œ":156,"ž":158,"Ÿ":159};
function hex(t){let result="";for(const ch of String(t??"").normalize("NFC")){const n=ch.codePointAt(0),v=extra[ch]??((n>=32&&n<=126||n>=160&&n<=255)?n:null);if(v===null)throw Error("Há um caractere não suportado no PDF. Confira o texto da declaração.");result+=v.toString(16).padStart(2,"0");}return "<"+result+">";}
function width(t,font,size){let total=0;for(const ch of String(t).normalize("NFC")){const plain=ch.normalize("NFD")[0];let k=0.58;if(" ilI.,:;!'|".includes(plain))k=.30;else if("mMwW@%".includes(plain))k=.93;else if(/[A-Z]/.test(plain))k=.74;else if(/[0-9]/.test(plain))k=.57;else if("-–—".includes(plain))k=.64;total+=k;}return total*size*(font==="F3"?1.04:1);}
function wrap(text,font,size,max){const words=String(text??"").trim().split(/\s+/).filter(Boolean),lines=[];let line="";for(let w of words){if(width(w,font,size)>max){if(line){lines.push(line);line="";}while(width(w,font,size)>max){let head="";for(const ch of w){if(width(head+ch,font,size)>max)break;head+=ch;}if(!head)break;lines.push(head);w=w.slice(head.length);}}const candidate=line?line+" "+w:w;if(line&&width(candidate,font,size)>max){lines.push(line);line=w;}else line=candidate;}if(line)lines.push(line);return lines;}
const num=n=>Number(n.toFixed(2));
function montar(doc,logos){
 if(!doc?.titulo||!doc?.assinante||!doc?.coren||!doc?.corpo?.length)throw Error("Dados da declaração incompletos.");
 if(!Array.isArray(logos)||logos.length!==2||logos.some(x=>!x||!x.bytes?.length||!x.width||!x.height))throw Error("Não foi possível carregar o timbre da declaração.");
 const op=[];
 function text(str,x,y,font="F1",size=12,align="left"){if(!str)return;const w=width(str,font,size),at=align==="center"?x-w/2:align==="right"?x-w:x;op.push("BT /"+font+" "+size+" Tf 1 0 0 1 "+num(at)+" "+num(y)+" Tm "+hex(str)+" Tj ET");}
 function center(str,y,font,size){text(str,W/2,y,font,size,"center");}
 function img(i,x,top,bw,bh){const l=logos[i],s=Math.min(bw/l.width,bh/l.height),w=l.width*s,h=l.height*s;op.push("q "+num(w)+" 0 0 "+num(h)+" "+num(x+(bw-w)/2)+" "+num(top-h)+" cm /I"+(i+1)+" Do Q");}
 op.push("0 0 0 rg");img(0,M,792,83,58);img(1,W-M-68,792,68,58);
 let y=786;for(const s of ["GOVERNO DO ESTADO DO PIAUÍ","SECRETARIA DE ESTADO DA SAÚDE","HOSPITAL GETÚLIO VARGAS - HGV","AMBULATÓRIO INTEGRADO GOV. DIRCEU MENDES ARCOVERDE"]){center(s,y,"F3",s.length>50?7.8:9);y-=12;}
 center(doc.titulo,678,"F3",15);center(doc.subtipo||"",657,"F2",10);
 const max=W-2*M;
 const blocks=[...doc.corpo.map(s=>({t:s,font:"F1",kind:"body"})),...(doc.info||[]).map(s=>({t:s,font:"F2",kind:"info"}))];
 let fs=12,layout=[],bodyH=0;
 for(;;){layout=blocks.map(b=>{const s=b.kind==="info"?Math.min(10,fs):fs,leading=s*1.48;return{...b,s,leading,lines:wrap(b.t,b.font,s,max)}});bodyH=layout.reduce((acc,b)=>acc+b.lines.length*b.leading+9,0);if(bodyH<=360||fs<=10.5)break;fs-=.5;}
 if(bodyH>360)throw Error("A declaração contém texto demais para uma folha A4. Reduza o texto ou desmarque a lista de datas.");
 y=617;for(const b of layout){for(const l of b.lines){text(l,M,y,b.font,b.s);y-=b.leading;}y-=9;}
 text(doc.emissao,W-M,y-17,"F1",12,"right");
 const signY=Math.min(205,y-76);
 if(signY<126)throw Error("O texto ultrapassa o espaço de assinatura. Reduza o conteúdo.");
 op.push("0.65 w "+num(W/2-127)+" "+num(signY)+" m "+num(W/2+127)+" "+num(signY)+" l S");
 let sy=signY-16;for(const line of wrap(doc.assinante,"F3",10.5,max)){center(line,sy,"F3",10.5);sy-=14;}
 for(const line of wrap(doc.cargo||"Enfermeiro(a)","F2",10,max)){center(line,sy,"F2",10);sy-=13;}
 if(sy-15<75)throw Error("A identificação profissional ultrapassa o espaço de assinatura.");
 center(doc.coren,sy,"F2",10);center("Assinatura manuscrita e carimbo",sy-15,"F2",8);
 op.push("0.16 0.36 0.57 RG 0.8 w "+M+" 66 m "+num(W-M)+" 66 l S");
 text("SECRETARIA DE ESTADO DA SAÚDE - SESAPI",M,53,"F3",8);
 text("Teresina - Piauí",M,41,"F2",8);
 text("HOSPITAL GETÚLIO VARGAS - HGV",W-M,53,"F3",8,"right");
 text("Ambulatório Azul · Serviço de Estomaterapia",W-M,41,"F2",8,"right");
 const stream=bytes(op.join("\n")+"\n");
 const objs=[
  bytes("<< /Type /Catalog /Pages 2 0 R >>"),
  bytes("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
  bytes("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> /XObject << /I1 7 0 R /I2 8 0 R >> >> /Contents 9 0 R >>"),
  ...["Times-Roman","Helvetica","Helvetica-Bold"].map(f=>bytes("<< /Type /Font /Subtype /Type1 /BaseFont /"+f+" /Encoding /WinAnsiEncoding >>")),
  ...logos.map(l=>join([bytes("<< /Type /XObject /Subtype /Image /Width "+l.width+" /Height "+l.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+l.bytes.length+" >>\nstream\n"),l.bytes,bytes("\nendstream")])),
  join([bytes("<< /Length "+stream.length+" >>\nstream\n"),stream,bytes("endstream")])
 ];
 const parts=[bytes("%PDF-1.4\n"),new Uint8Array([37,226,227,207,211,10])];let offset=parts.reduce((n,v)=>n+v.length,0);const offsets=[];
 for(let i=0;i<objs.length;i++){offsets.push(offset);const obj=join([bytes((i+1)+" 0 obj\n"),objs[i],bytes("\nendobj\n")]);parts.push(obj);offset+=obj.length;}
 const xref=offset;parts.push(bytes("xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"+offsets.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n"));
 return join(parts);
}
function extrair(host){const get=s=>host.querySelector(s)?.textContent?.trim()||"",all=s=>[...host.querySelectorAll(s)].map(n=>n.textContent.trim()).filter(Boolean),assinatura=all(".ca-declaracao-assinatura p");return{titulo:get(".ca-declaracao-corpo h1"),subtipo:get(".ca-declaracao-subtipo"),corpo:all(".ca-declaracao-texto"),info:all(".ca-declaracao-info"),emissao:get(".ca-declaracao-data"),assinante:assinatura[0],cargo:assinatura[1],coren:assinatura[2]};}
async function jpeg(img){
 if(!img.complete||!img.naturalWidth)await img.decode();
 if(!img.naturalWidth||!img.naturalHeight)throw Error("Não foi possível carregar o timbre.");
 const canvas=document.createElement("canvas"),k=Math.min(1,400/img.naturalWidth,400/img.naturalHeight);
 canvas.width=Math.max(1,Math.round(img.naturalWidth*k));canvas.height=Math.max(1,Math.round(img.naturalHeight*k));
 const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Não foi possível preparar o timbre.")),"image/jpeg",.93));
 return{bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height};
}
let url=null;
function limpar(){if(url){URL.revokeObjectURL(url);url=null;}const area=document.getElementById("decl-pdf-area");if(area)area.hidden=true;for(const id of ["decl-pdf-abrir","decl-pdf-baixar"]){const a=document.getElementById(id);a?.removeAttribute("href");}}
async function gerar(host){const logos=await Promise.all([...host.querySelectorAll(".ca-declaracao-timbre img")].map(jpeg));return montar(extrair(host),logos);}
function mostrar(pdf){limpar();const area=document.getElementById("decl-pdf-area"),abrir=document.getElementById("decl-pdf-abrir"),baixar=document.getElementById("decl-pdf-baixar");if(!area||!abrir||!baixar)throw Error("Atualize o aplicativo para acessar o PDF.");url=URL.createObjectURL(new Blob([pdf],{type:"application/pdf"}));abrir.href=url;baixar.href=url;area.hidden=false;area.scrollIntoView?.({block:"nearest",behavior:"smooth"});}
const api={montar,extrair,gerar,mostrar,limpar};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.DeclaracaoPDF=api;
})(typeof window!=="undefined"?window:globalThis);
