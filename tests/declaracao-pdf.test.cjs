const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const PDF=require("../js/declaracao-pdf.js");
const logo={width:1,height:1,bytes:new Uint8Array([255,216,255,217])}; // marcador JPEG sintético para testar a estrutura PDF
const doc={titulo:"DECLARAÇÃO",subtipo:"Comparecimento",corpo:["Comparecimento de PACIENTE FICTÍCIO."],info:[],emissao:"Teresina, PI",assinante:"ENFERMEIRA FICTÍCIA",cargo:"Enfermeiro(a)",coren:"COREN-PI 000000"};
test("PDF A4 tem tabela de offsets, conteúdo e assinatura textual",()=>{
 const data=Buffer.from(PDF.montar(doc,[logo,logo])),s=data.toString("latin1");
 assert.ok(s.startsWith("%PDF-1.4"));
 assert.match(s,/\/MediaBox \[0 0 595\.28 841\.89\]/);
 assert.ok(s.includes(Buffer.from(doc.titulo,"latin1").toString("hex")));
 assert.ok(s.includes(Buffer.from(doc.assinante,"latin1").toString("hex")));
 const start=Number(s.match(/startxref\n(\d+)/)[1]);
 assert.equal(s.slice(start,start+4),"xref");
 const lines=s.slice(start).split("\n");
 for(let i=1;i<=9;i++){const n=Number(lines[i+2].slice(0,10));assert.ok(s.slice(n).startsWith(i+" 0 obj\n"));}
});
test("PDF exige assinatura identificada, timbre e texto que caiba em A4",()=>{
 assert.throws(()=>PDF.montar({...doc,coren:""},[logo,logo]),/incompletos/);
 assert.throws(()=>PDF.montar(doc,[]),/timbre/);
 assert.throws(()=>PDF.montar({...doc,corpo:["texto ".repeat(4000)]},[logo,logo]),/texto demais/);
});
test("seção de responsável no topo e ações PDF presentes nas duas páginas",()=>{
 for(const file of ["equipe.html","ambulatorio.html"]){
 const h=fs.readFileSync(path.join(__dirname,"..",file),"utf8");
 assert.ok(h.indexOf('id="decl-responsavel"')>=0);
 assert.ok(h.indexOf('id="decl-responsavel"')<h.indexOf('id="decl-tipo"'));
 for(const id of ["decl-pdf-area","decl-pdf-abrir","decl-pdf-baixar"])assert.ok(h.includes('id="'+id+'"'));
 assert.match(h,/js\/declaracao-pdf\.js/);
 if(file==="equipe.html")assert.ok(h.includes('id="decl-enfermeiros-opcoes"'));
 }
});
