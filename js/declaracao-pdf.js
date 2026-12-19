/* PDF A4 de declarações, criado inteiramente no aparelho. Sem serviços externos. */
(function(root){
"use strict";
const W=595.28,H=841.89,M=64, enc=new TextEncoder();
const bytes=s=>enc.encode(s);
const join=parts=>{const out=new Uint8Array(parts.reduce((n,v)=>n+v.length,0));let at=0;for(const v of parts){out.set(v,at);at+=v.length;}return out;};
const extra={"€":128,"‚":130,"ƒ":131,"„":132,"…":133,"†":134,"‡":135,"ˆ":136,"‰":137,"Š":138,"‹":139,"Œ":140,"Ž":142,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"˜":152,"™":153,"š":154,"›":155,"œ":156,"ž":158,"Ÿ":159};
function hex(t){let result="";for(const ch of String(t??"").normalize("NFC")){const n=ch.codePointAt(0),v=extra[ch]??((n>=32&&n<=126||n>=160&&n<=255)?n:null);if(v===null)throw Error("Há um caractere não suportado no PDF. Confira o texto da declaração.");result+=v.toString(16).padStart(2,"0");}return "<"+result+">";}
// Standard PDF font advances, in 1/1000 em (WinAnsi), not approximate character counts.
const advances={"F1":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541,761,500,761,333,500,444,1000,500,500,333,1000,556,333,889,761,611,761,761,333,333,444,444,350,500,1000,333,980,389,333,722,761,444,722,250,333,500,500,500,500,200,500,333,760,276,500,564,333,760,333,400,564,300,300,333,500,453,250,333,300,310,500,750,750,750,444,722,722,722,722,722,722,889,667,611,611,611,611,333,333,333,333,722,722,722,722,722,722,722,564,722,722,722,722,722,722,556,500,444,444,444,444,444,444,667,444,444,444,444,444,278,278,278,278,500,500,500,500,500,500,500,564,500,500,500,500,500,500,500,500],"F2":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,761,222,556,333,1000,556,556,333,1000,667,333,1000,761,611,761,761,222,222,333,333,350,556,1000,333,1000,500,333,944,761,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"F3":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,761,278,556,500,1000,556,556,333,1000,667,333,1000,761,611,761,761,278,278,500,500,350,556,1000,333,1000,556,333,944,761,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]};
function width(t,font,size){let total=0;for(const ch of String(t??"").normalize("NFC")){const n=ch.codePointAt(0),v=extra[ch]??n;total+=advances[font][v]??600;}return total*size/1000;}
function wrap(text,font,size,max){const words=String(text??"").trim().split(/\s+/).filter(Boolean),lines=[];let line="";for(let w of words){if(width(w,font,size)>max){if(line){lines.push(line);line="";}while(width(w,font,size)>max){let head="";for(const ch of w){if(width(head+ch,font,size)>max)break;head+=ch;}if(!head)break;lines.push(head);w=w.slice(head.length);}}const candidate=line?line+" "+w:w;if(line&&width(candidate,font,size)>max){lines.push(line);line=w;}else line=candidate;}if(line)lines.push(line);return lines;}
const num=n=>Number(n.toFixed(2));
function montar(doc,logos){
 if(!doc?.titulo||!doc?.assinante||!doc?.coren||!doc?.corpo?.length)throw Error("Dados da declaração incompletos.");
 if(!Array.isArray(logos)||logos.length!==2||logos.some(x=>!x||!x.bytes?.length||!x.width||!x.height))throw Error("Não foi possível carregar o timbre da declaração.");
 const op=[];
 function text(str,x,y,font="F1",size=12,align="left",space=0){if(!str)return;const w=width(str,font,size),at=align==="center"?x-w/2:align==="right"?x-w:x;op.push("BT /"+font+" "+size+" Tf "+num(space)+" Tw 1 0 0 1 "+num(at)+" "+num(y)+" Tm "+hex(str)+" Tj ET");}
 function center(str,y,font,size){text(str,W/2,y,font,size,"center");}
 function img(i,x,top,bw,bh){const l=logos[i],s=Math.min(bw/l.width,bh/l.height),w=l.width*s,h=l.height*s;op.push("q "+num(w)+" 0 0 "+num(h)+" "+num(x+(bw-w)/2)+" "+num(top-h)+" cm /I"+(i+1)+" Do Q");}
 // Separate the logo row from the institution text, so neither can overlap.
 op.push("0 0 0 rg");img(0,W/2-154,790,127,61);img(1,W/2+35,790,100,61);
 let y=711;for(const s of ["GOVERNO DO ESTADO DO PIAUÍ","SECRETARIA DE ESTADO DA SAÚDE","HOSPITAL GETÚLIO VARGAS - HGV","AMBULATÓRIO INTEGRADO GOV. DIRCEU MENDES ARCOVERDE"]){center(s,y,"F3",s.length>50?8.6:9.6);y-=13;}
 op.push("0.15 0.34 0.53 RG 0.65 w "+M+" 659 m "+num(W-M)+" 659 l S");
 center(doc.titulo,631,"F3",16);center(doc.subtipo||"",611,"F2",10.5);
 const max=W-2*M, bodyTop=580;
 const blocks=doc.blocks?.length?doc.blocks:[...doc.corpo.map(s=>({t:s,font:"F1",kind:"body"})),...(doc.info||[]).map(s=>({t:s,font:"F2",kind:"info"}))];
 const nameLines=wrap(doc.assinante,"F3",11,max),cargoLines=wrap(doc.cargo||"Enfermeiro(a)","F2",10.5,max),corenLines=wrap(doc.coren,"F2",10.5,max);
 const signatureTextHeight=18+nameLines.length*14+cargoLines.length*13+corenLines.length*13+12;
 const minSignY=75+signatureTextHeight;
 let fs=12.5,layout=[],bodyH=0;
 for(;;){layout=blocks.map(b=>{const s=b.kind==="info"?10.5:fs,leading=s*1.42;return{...b,s,leading,lines:wrap(b.t,b.font,s,max)}});bodyH=layout.reduce((acc,b)=>acc+b.lines.length*b.leading+8,0);if(bodyTop-bodyH-89>=minSignY||fs<=11)break;fs-=.5;}
 if(bodyTop-bodyH-89<minSignY)throw Error("A declaração contém texto demais para uma folha A4. Reduza o texto ou desmarque a lista de datas.");
 y=bodyTop;
 for(const b of layout){for(let i=0;i<b.lines.length;i++){const l=b.lines[i],gaps=(l.match(/ /g)||[]).length;const extraSpace=b.kind==="body"&&i<b.lines.length-1&&gaps?Math.max(0,(max-width(l,b.font,b.s))/gaps):0;text(l,M,y,b.font,b.s,"left",extraSpace<=5?extraSpace:0);y-=b.leading;}y-=8;}
 const dateY=y-15;text(doc.emissao,W-M,dateY,"F1",12,"right");
 const signY=Math.min(335,dateY-74);
 if(signY<minSignY)throw Error("O texto ultrapassa o espaço de assinatura. Reduza o conteúdo.");
 op.push("0 0 0 RG 0.7 w "+num(W/2-125)+" "+num(signY)+" m "+num(W/2+125)+" "+num(signY)+" l S");
 let sy=signY-18;for(const line of nameLines){center(line,sy,"F3",11);sy-=14;}
 for(const line of cargoLines){center(line,sy,"F2",10.5);sy-=13;}
 for(const line of corenLines){center(line,sy,"F2",10.5);sy-=13;}
 center("Assinatura manuscrita e carimbo",sy-2,"F2",8.5);
 op.push("0.15 0.34 0.53 RG 0.65 w "+M+" 65 m "+num(W-M)+" 65 l S");
 text("SECRETARIA DE ESTADO DA SAÚDE - SESAPI",M,51,"F3",8);
 text("Teresina - Piauí",M,39,"F2",8);
 text("HOSPITAL GETÚLIO VARGAS - HGV",W-M,51,"F3",8,"right");
 text("Ambulatório Azul · Serviço de Estomaterapia",W-M,39,"F2",8,"right");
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
function extrair(host){const get=s=>host.querySelector(s)?.textContent?.trim()||"",all=s=>[...host.querySelectorAll(s)].map(n=>n.textContent.trim()).filter(Boolean),assinatura=all(".ca-declaracao-assinatura p");return{titulo:get(".ca-declaracao-corpo h1"),subtipo:get(".ca-declaracao-subtipo"),corpo:all(".ca-declaracao-texto"),info:all(".ca-declaracao-info"),blocks:[...host.querySelectorAll(".ca-declaracao-texto,.ca-declaracao-info")].map(n=>({t:n.textContent.trim(),kind:n.classList.contains("ca-declaracao-info")?"info":"body",font:n.classList.contains("ca-declaracao-info")?"F2":"F1"})).filter(b=>b.t),emissao:get(".ca-declaracao-data"),assinante:assinatura[0],cargo:assinatura[1],coren:assinatura[2]};}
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
