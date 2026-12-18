const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const root=path.join(__dirname,"..");
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2NgYGD4DwABBAEACl+W7QAAAABJRU5ErkJggg==","base64");
const mock=`
let patients=[{id:"p1",nome_completo:"Paciente Fictício",cartao_sus:"700000000000001",data_nascimento:"1960-01-01",cidade:"Teresina",estado:"PI",situacao_atendimento:"em_atendimento",updated_at:"2026-12-18T12:00:00Z"}];
let nurses=[{id:"n1",nome_completo:"Enfermeira Fictícia A",coren:"COREN-PI 123456",cargo:"Enfermeiro(a)"},{id:"n2",nome_completo:"Enfermeira Fictícia B",coren:"COREN-PI 234567",cargo:"Enfermeiro(a)"}];
window.print=()=>{window.__printed=document.getElementById("documento-declaracao")?.innerText};
window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:"tech"}}}),getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},rpc:async(name,args)=>{
 if(name==="hgv_equipe_contexto")return {data:{categoria:"tecnico",pacientes:[]}};
 if(name!=="hgv_tecnico_cadastro")return{error:{message:"unexpected"}};
 const {p_acao:a,p_dados:d}=args;
 if(a==="listar")return{data:patients.filter(p=>!d.termo||p.nome_completo.includes(d.termo)).map(p=>({...p,sus_parcial:"•••• 0001"}))};
 if(a==="obter")return{data:patients.find(p=>p.id===d.id)};
 if(a==="salvar"){const p={...d.campos,id:d.id||"p2",updated_at:"2026-12-18T13:00:00Z",situacao_atendimento:"em_atendimento"};patients=patients.filter(x=>x.id!==p.id);patients.push(p);return{data:p};}
 if(a==="declaracao"||a==="preparar_declaracao")return{data:{paciente:{...patients.find(p=>p.id===d.id),ciclo_atendimento:1},enfermeiros:nurses,historico:[{data_admissao:"2026-12-17",ciclo_atendimento:1}],curativos:[{data_atendimento:"2026-12-18",ciclo_atendimento:1}]}};
 return{error:{message:"unexpected"}};
 }})};
`;
const browserAvailable=Boolean(process.env.CHROMIUM_PATH?fs.existsSync(process.env.CHROMIUM_PATH):fs.existsSync("/usr/lib/chromium/chromium"));
test("perfil técnico: catálogo, cadastro e declaração selecionável para assinatura manuscrita",{skip:!browserAvailable&&"Chromium não instalado"},async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",async(route)=>{
   const u=new URL(route.request().url());
   if(u.hostname==="cdn.jsdelivr.net")return route.fulfill({contentType:"application/javascript",body:mock});
   const rel=u.pathname.replace(/^\/app\//,"");
   if(rel.startsWith("assets/"))return route.fulfill({contentType:"image/png",body:png});
   if(u.hostname!=="teste.invalid")return route.abort();
   const names={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json"};
   const f=path.join(root,rel);if(!fs.existsSync(f))return route.fulfill({status:404,body:""});
   return route.fulfill({contentType:names[path.extname(f)]||"text/plain",body:fs.readFileSync(f)});
  });
  await page.goto("https://teste.invalid/app/equipe.html");await page.locator("#tecnico-admin").waitFor({state:"visible"});await page.getByText("Paciente Fictício",{exact:true}).waitFor();
  await page.getByRole("button",{name:"+ Novo paciente",exact:true}).click();
  await page.locator('[data-tecnico-campo="nome_completo"]').fill("Novo Paciente Fictício");
  await page.locator('[data-tecnico-campo="cartao_sus"]').fill("700000000000002");
  await page.getByRole("button",{name:"Salvar cadastro",exact:true}).click();await page.getByText("Cadastro salvo. Disponível também no painel da enfermeira.").waitFor();
  await page.getByRole("button",{name:"Imprimir declaração",exact:true}).click();await page.locator("#decl-enfermeiros-opcoes button").nth(1).waitFor({state:"visible"});
  await page.locator("#decl-enfermeiros-opcoes button").nth(1).click();assert.equal(await page.inputValue("#decl-assinante"),"Enfermeira Fictícia B");assert.equal(await page.inputValue("#decl-coren"),"COREN-PI 234567");
  await page.fill("#decl-chegada","08:00");await page.fill("#decl-saida","09:00");await page.check("#decl-confirmado");
  await page.getByRole("button",{name:"Gerar prévia"}).click();
  await page.locator("#decl-previa").getByText("ENFERMEIRA FICTÍCIA B").waitFor();
  assert.match(await page.locator("#decl-previa").innerText(),/Assinatura manuscrita e carimbo/);
  assert.doesNotMatch(await page.locator("#decl-previa").innerText(),/ENFERMEIRA FICTÍCIA A/);
  await page.getByRole("button",{name:"Gerar PDF / imprimir"}).click();await page.locator("#decl-pdf-area").waitFor({state:"visible"});assert.match(await page.locator("#decl-pdf-baixar").getAttribute("href"),/^blob:/);
  assert.equal(errors.length,0,errors.join("; "));
 }finally{await browser.close();}
});
