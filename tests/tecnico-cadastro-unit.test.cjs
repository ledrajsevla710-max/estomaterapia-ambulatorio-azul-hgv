const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
test("equipe sem declaração, backend valida categoria e bloqueia ações antigas",()=>{
 const root=path.join(__dirname,".."),h=fs.readFileSync(path.join(root,"equipe.html"),"utf8"),js=fs.readFileSync(path.join(root,"js/tecnico-cadastro.js"),"utf8"),sql=fs.readFileSync(path.join(root,"sql/13_cadastro_equipe_sem_declaracoes.sql"),"utf8");
 assert.doesNotMatch(h,/id="decl-dialog"|id="tecnico-declaracao"/);
 assert.doesNotMatch(js,/preparar_declaracao|DeclaracaoPDF/);
 assert.match(js,/"tecnico","auxiliar"/);assert.match(sql,/a.categoria in \('tecnico','auxiliar'\)/);assert.match(sql,/Declarações são exclusivas/);
});
