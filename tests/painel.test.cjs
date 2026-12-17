const { chromium }=require("playwright");
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost"),file=path.resolve(root,"."+url.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}
 const types={".html":"text/html;charset=utf-8",".js":"application/javascript;charset=utf-8",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml"};
 res.setHeader("Content-Type",types[path.extname(file)]||"application/octet-stream");
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:1280,height:820},acceptDownloads:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 page.on("dialog",d=>d.accept());
 try {
  await page.route("https://cdn.jsdelivr.net/**",route=>route.fulfill({contentType:"application/javascript",body:fs.readFileSync(path.join(__dirname,"mock-supabase.js"),"utf8")}));
  // Prevent any unexpected external call from a test with fake data.
  await page.route("https://**",route=>route.request().url().startsWith("https://cdn.jsdelivr.net/")?route.fallback():route.abort());
  const base="http://127.0.0.1:"+server.address().port;
  await page.goto(base+"/index.html");
  // Test homepage via disabled session mock in a separate route.
  await page.goto(base+"/ambulatorio.html");
  await page.getByText("1 paciente(s) cadastrado(s)").waitFor();
  await page.getByRole("button",{name:"Selecionar",exact:true}).click();
  await page.waitForFunction(()=>document.getElementById("atendimentos-status").textContent==="1 ficha");
  assert.equal(await page.locator("#pac-nome").inputValue(),"Paciente Fictício");
  await page.locator("#btn-novo-historico").click();
  await page.locator("#hist-observacoes").fill("Observação exclusivamente fictícia");
  await page.locator("#btn-salvar-hist").click();
  await page.waitForFunction(()=>document.getElementById("atendimentos-status").textContent==="2 fichas");
  assert.equal(await page.evaluate(()=>window.__testDb.historico_feridas.length),1);
  await page.locator("#btn-novo-curativo").click();
  await page.locator('[data-material-chave="gaze_esteril"]').fill("3 pacotes");
  await page.locator('[data-cobertura-chave="hidrocoloide"]').fill("2 unidades");
  await page.locator("#cur-avaliacao-enfermagem").fill("Registro fictício para teste de impressão.");
  await page.locator("#btn-salvar-cur").click();
  await page.waitForFunction(()=>document.getElementById("atendimentos-status").textContent==="3 fichas");
  assert.equal(await page.evaluate(()=>window.__testDb.fichas_curativo.length),2);
  assert.equal(await page.evaluate(()=>window.__testDb.fichas_curativo[0].materiais_consumo.gaze_esteril),"2 pacotes");
  // Print with original field values preserved and a blank patient signature.
  await page.evaluate(()=>{window.print=()=>{};});
  await page.locator("#btn-imprimir-cur").click();
  await page.locator("#documento-impressao").waitFor({state:"attached"});
  const printText=await page.locator("#documento-impressao").textContent();
  assert(printText.includes("Paciente Fictício"));
  assert(printText.includes("3 pacotes"));
  assert(printText.includes("Assinatura do paciente ou responsável"));
  assert(printText.includes("Secretaria de Estado da Saúde"));
  if(process.env.TEST_ARTIFACTS) {await page.pdf({path:path.join(process.env.TEST_ARTIFACTS,"impressao-teste.pdf"),format:"A4",printBackground:true});}
  await page.evaluate(()=>document.getElementById("documento-impressao")?.remove());
  await page.locator("#consumo-inicio").fill("2026-01-01");await page.locator("#consumo-fim").fill("2027-12-31");
  await page.locator("#consumo-consultar").click();
  await page.getByText("2 ficha(s) no período.",{exact:false}).waitFor();
  assert((await page.locator("#controle-consumo tbody").textContent()).includes("pacotes5"));
  const downloadPromise=page.waitForEvent("download");await page.locator("#consumo-exportar").click();
  const download=await downloadPromise;assert(download.suggestedFilename().endsWith(".csv"));
  const csv=fs.readFileSync(await download.path(),"utf8");assert(csv.includes('"5"'));assert(!csv.includes("Paciente Fictício"));
  // Restore historical data and create a new patient without overwriting old data.
  await page.getByRole("button",{name:"Abrir ficha",exact:true}).first().click();
  await page.waitForFunction(()=>document.getElementById("hist-observacoes").value==="Observação exclusivamente fictícia");
  await page.locator("#btn-novo-paciente").click();
  await page.locator("#pac-nome").fill("Segundo Paciente Fictício");
  await page.locator("#pac-sus").fill("000000000000002");
  await page.locator("#btn-salvar-paciente").click();
  await page.getByText("2 paciente(s) cadastrado(s)").waitFor();
  assert.equal(await page.evaluate(()=>window.__testDb.pacientes.length),2);
  assert((await page.locator("#paciente-atendimento").textContent()).includes("Segundo Paciente Fictício"));
  await page.locator("#campo-busca-paciente").fill("000000000000002");
  await page.getByText("1 paciente(s) encontrado(s)").waitFor();
  await page.getByRole("button",{name:"Selecionar",exact:true}).click();
  await page.waitForFunction(()=>document.getElementById("atendimentos-status").textContent==="Nenhuma ficha.");
  assert.equal(await page.locator("#pac-nome").inputValue(),"Segundo Paciente Fictício");
  assert(await page.locator("#btn-novo-curativo").isEnabled());
  // Duplicate ID detected and not created.
  await page.locator("#btn-novo-paciente").click();await page.locator("#pac-nome").fill("Duplicado");
  await page.locator("#pac-sus").fill("000000000000002");await page.locator("#btn-salvar-paciente").click();
  await page.getByText("Este Cartão SUS já está cadastrado.",{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>window.__testDb.pacientes.length),2);
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  assert(await page.locator("#btn-sair").isVisible());
  await page.locator("#btn-sair").click();
  await page.waitForURL("**/index.html?saida=1");
  assert.deepEqual(errors,[]);
  console.log("PASS: catálogo, paciente, prevenção de duplicidade, histórico, novo curativo, impressão, CSV, mobile e ausência de erros JS.");
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});

