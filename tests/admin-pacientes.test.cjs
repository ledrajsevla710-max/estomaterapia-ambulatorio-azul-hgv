const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
test("alta e readmissão foram movidas para enfermagem, com validação no banco",()=>{
 const root=path.join(__dirname,".."),a=fs.readFileSync(path.join(root,"admin.html"),"utf8"),p=fs.readFileSync(path.join(root,"ambulatorio.html"),"utf8"),sql=fs.readFileSync(path.join(root,"sql/14_alta_enfermeiro_administracao_restrita.sql"),"utf8");
 assert.doesNotMatch(a,/admin-pacientes|readmissão/i);assert.match(p,/data-ca-view="alta"/);assert.match(p,/ca-transicao-form/);
 assert.match(sql,/Somente enfermeiro autorizado pode registrar alta ou readmissão/);assert.match(sql,/s.estado='aprovado'/);
});
