const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const root=path.join(__dirname,"..");
const mock=fs.readFileSync(path.join(__dirname,"mock-supabase.js"),"utf8");
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2NgYGD4DwABBAEACl+W7QAAAABJRU5ErkJggg==","base64");
const teamMock=role=>`
const role=${JSON.stringify(role)};
let patients=[{id:"p1",nome_completo:"Paciente Fictício",cartao_sus:"700000000000001",data_nascimento:"1960-01-01",cidade:"Teresina",estado:"PI",situacao_atendimento:"em_atendimento",updated_at:"2026-12-18T12:00:00Z"}];
window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:"test"}}}),onAuthStateChange(){}},rpc:async(name,args)=>{
 if(name==="hgv_equipe_contexto")return {data:args.p_paciente?{categoria:role,paciente:{...patients.find(p=>p.id===args.p_paciente),ciclo_atendimento:1},vinculos:[{ativo:true,enfermeiro:"Enfermeira fictícia",orientacao:"Teste"}],anotacoes:[]}:{categoria:role,pacientes:[]}};
 if(name!=="hgv_tecnico_cadastro")return{error:{message:"unexpected RPC"}};
 const {p_acao:a,p_dados:d}=args;
 if(a==="listar")return{data:patients.filter(p=>!d.termo||p.nome_completo.includes(d.termo)).map(p=>({...p,sus_parcial:"•••• 0001"}))};
 if(a==="obter")return{data:patients.find(p=>p.id===d.id)};
 if(a==="salvar"){const p={...d.campos,id:d.id||"p2",updated_at:"2026-12-18T13:00:00Z",situacao_atendimento:"em_atendimento"};patients=patients.filter(x=>x.id!==p.id);patients.push(p);return{data:p};}
 return {error:{message:"Ação não autorizada"}};
 }})};
`;
async function setup(browser,source){
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.route("**/*",async route=>{
 const u=new URL(route.request().url());
 if(u.hostname==="cdn.jsdelivr.net")return route.fulfill({contentType:"application/javascript",body:source});
 if(u.hostname!=="teste.invalid")return route.abort();
 const rel=u.pathname.replace(/^\/app\//,"");
 if(rel.startsWith("assets/"))return route.fulfill({contentType:"image/png",body:png});
 const f=path.join(root,rel),names={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json"};
 return fs.existsSync(f)?route.fulfill({contentType:names[path.extname(f)]||"text/plain",body:fs.readFileSync(f)}):route.fulfill({status:404,body:""});
 });
 return {page,errors};
}
const executablePath=process.env.CHROMIUM_PATH||"/usr/bin/chromium";
test("Voltar percorre módulos, mantém sessão; alta e readmissão na enfermagem",{skip:!fs.existsSync(executablePath)},async()=>{
 const browser=await chromium.launch({executablePath,args:["--no-sandbox"]});
 try{
 const {page,errors}=await setup(browser,mock);
 await page.goto("https://teste.invalid/app/index.html?saida=1");await page.waitForURL("**/ambulatorio.html");
 await page.locator("#painel-principal").waitFor({state:"visible"});
 await page.locator('[data-ca-short="catalogo"]').click();await page.locator("#catalogo-pacientes").waitFor({state:"visible"});
 await page.goBack();await page.locator("#ca-home-shortcuts").waitFor({state:"visible"});assert.equal(await page.evaluate(()=>localStorage.getItem("test-signed-out")),null);
 await page.locator('[data-ca-short="alta"]').click();await page.locator("#catalogo-pacientes").waitFor({state:"visible"});
 await page.getByRole("button",{name:"Selecionar",exact:true}).click();await page.locator("#ca-transicao").waitFor({state:"visible"});
 await page.locator("#ca-transicao-enviar").click();await page.getByText("Alta registrada.",{exact:true}).waitFor();
 assert.equal(await page.locator("#ca-transicao-enviar").textContent(),"Registrar readmissão");
 await page.selectOption("#ca-transicao-reincidencia","sim");await page.locator("#ca-transicao-enviar").click();await page.getByText("Readmissão registrada.",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__testDb.pacientes[0].ciclo_atendimento),2);
 await page.locator("#ca-nav-toggle").click();await page.locator("#ca-sair").click();await page.waitForURL("**/index.html?saida=1");
 assert.equal(await page.evaluate(()=>localStorage.getItem("test-signed-out")),"1");assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
for(const role of ["tecnico","auxiliar"])test(role+": cadastro, seleção, anotação e nenhuma declaração",{skip:!fs.existsSync(executablePath)},async()=>{
 const browser=await chromium.launch({executablePath,args:["--no-sandbox"]});try{
  const {page,errors}=await setup(browser,teamMock(role));
  await page.goto("https://teste.invalid/app/equipe.html");await page.locator("#tecnico-admin").waitFor({state:"visible"});
  await page.getByRole("button",{name:"Selecionar para atendimento"}).click();await page.locator("#anotar-area").waitFor({state:"visible"});
  await page.getByRole("button",{name:"+ Cadastrar paciente",exact:true}).click();await page.locator('[data-tecnico-campo="nome_completo"]').fill("Novo Paciente Fictício");
  await page.getByRole("button",{name:"Salvar cadastro",exact:true}).click();await page.getByText("Cadastro salvo. Disponível também no painel da enfermeira.").waitFor();
  assert.equal(await page.locator("#decl-dialog,#tecnico-declaracao").count(),0);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test("painel administrativo não contém alta nem cadastro de pacientes",()=>{
 const h=fs.readFileSync(path.join(root,"admin.html"),"utf8");assert.doesNotMatch(h,/admin-pacientes|registrar alta|readmissão/i);assert.match(h,/Solicitações de profissionais/);
});
