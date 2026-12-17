const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
class El{
 constructor(tag,text=""){this.tag=tag;this.children=[];this.textContent=text;this.className="";this.parentElement=null;this.q={};}
 append(...elements){for(const el of elements){el.parentElement=this;this.children.push(el);}}
 querySelector(s){return this.q[s]||null}
 querySelectorAll(s){return this.q[s]||[]}
 replaceWith(el){const p=this.parentElement;if(p){const i=p.children.indexOf(this);p.children[i]=el;el.parentElement=p;}}
}
const window={addEventListener(){}},document={createElement:t=>new El(t)};
vm.runInNewContext(fs.readFileSync("js/impressao.js","utf8"),{document,window,Promise});
const api=window.ImpressaoService;
test("tabela de três feridas conserva rótulos e todos os valores ao transpor",()=>{
 const sec=new El("section"),host=new El("div"),table=new El("table");sec.append(host);host.append(table);sec.q.table=table;
 const headings=["Ferida","Local","C (cm)","L (cm)","P (cm)","Área","T (Tecido)","I (Infecção)","M (Exsudato)","B (Bordas)","Perilesão","Cobertura"];
 table.q["thead th"]=headings.map(t=>new El("th",t));
 table.q["tbody tr"]=Array.from({length:3},(_,i)=>{const row=new El("tr");row.q.td=headings.map((_,j)=>new El("td",j===0?"Ferida 0"+(i+1):"ficticio-"+i+"-"+j));return row;});
 api.mensuracoesEmColunas(sec);const grid=sec.children[0];assert.equal(grid.className,"mensuracoes-colunas");assert.equal(grid.children.length,3);
 for(let i=0;i<3;i++){const fields=grid.children[i].children[1];assert.equal(fields.children.length,11);for(let j=1;j<headings.length;j++){assert.equal(fields.children[j-1].children[0].textContent,headings[j]);assert.equal(fields.children[j-1].children[1].textContent,"ficticio-"+i+"-"+j);}}
});
test("mapa anatômico de impressão possui corpo anterior/posterior e quatro pés identificados",()=>{
 const fig=api.mapaAnatomico();assert.equal(fig.children[0].src,"assets/mapa-anatomico-curativo.svg");assert.match(fig.children[1].textContent,/Marcação manual/);
 const svg=fs.readFileSync("assets/mapa-anatomico-curativo.svg","utf8");for(const x of ["Anterior","Posterior","Dorso D","Dorso E","Planta D","Planta E"])assert.ok(svg.includes(x));
 assert.doesNotMatch(svg,/<script|https?:\/\/(?!www.w3.org)/);
});
test("impressão usa A4, cores, duas colunas históricas e áreas de assinatura",()=>{
 const css=fs.readFileSync("css/impressao.css","utf8"),js=fs.readFileSync("js/impressao.js","utf8"),html=fs.readFileSync("ambulatorio.html","utf8");
 assert.match(css,/@page hgv-curativo\{size:A4 portrait/);assert.match(css,/@page hgv-historico\{size:A4 landscape/);assert.match(css,/print-color-adjust:exact/);assert.match(css,/historico-longo/);assert.match(js,/Assinatura do paciente ou responsável/);assert.match(js,/Avaliação de Enfermagem/);assert.match(js,/\.filter\(img=>!img.complete\)/);
 assert.match(html,/impressao.js\?rev=8/);assert.match(html,/css\/impressao.css\?rev=8/);assert.doesNotMatch(html,/HGV_FOTOS_ATIVADAS|fotos-atendimento.js/);
});
test("timbre utiliza os dois logotipos fornecidos e a prévia é fictícia e isolada",()=>{
 const js=fs.readFileSync("js/impressao.js","utf8"),demo=fs.readFileSync("demonstracao-impressao.html","utf8");
 for(const f of ["logotipo-governo-piaui.webp","logotipo-hgv.webp"]){assert.ok(js.includes("assets/"+f));const bin=fs.readFileSync("assets/"+f);assert.equal(bin.toString("ascii",0,4),"RIFF");assert.equal(bin.toString("ascii",8,12),"WEBP");}
 assert.match(demo,/connect-src 'none'/);assert.match(demo,/data-demonstracao="true"/);assert.match(demo,/Paciente fictício/);assert.match(js,/MODELO COM DADOS FICTÍCIOS/);assert.match(demo,/js\/impressao.js\?rev=8/);assert.doesNotMatch(demo,/supabase|https?:\/\/|src="js\/(?!impressao)/i);
});
