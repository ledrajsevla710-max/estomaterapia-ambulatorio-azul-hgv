const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const d=require("../js/declaracoes.js");
const root=path.join(__dirname,"..");
test("cadastro e declaração do técnico: fluxo simulado com enfermeira selecionada e impressão sem assinatura",async()=>{
 const nodes=new Map(), printed=[];
 const make=(tag="DIV")=>({tagName:tag.toUpperCase(),value:"",hidden:false,disabled:false,checked:false,children:[],options:[],dataset:{},textContent:"",innerHTML:"",events:{},attributes:{},setAttribute(k,v){this.attributes[k]=v},append(...kids){this.children.push(...kids);for(const k of kids)if(k.id)nodes.set(k.id,k);},replaceChildren(...kids){this.children=kids;this.options=kids;this.value=kids[0]?.value??"";this.innerHTML="";},add(o){this.options.push(o);},addEventListener(k,cb){this.events[k]=cb;},querySelectorAll(s){return s==="button"?this.children.filter(c=>c.tagName==="BUTTON"):[]},querySelector(s){return this.querySelectorAll(s)[0]},reset(){},reportValidity(){return true},showModal(){this.open=true},close(){this.open=false},remove(){nodes.delete(this.id)}});
 const $=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
 const fields=["nome_completo","nome_mae","cartao_sus","data_nascimento","sexo","raca","escolaridade","ocupacao_atual","telefone","endereco","cidade","estado","renda_familiar","procedencia","situacao_conjugal"].map(k=>{const e=make("input");e.dataset.tecnicoCampo=k;return e});
 $("tecnico-form").querySelectorAll=()=>fields;
 $("tecnico-form").reset=()=>fields.forEach(f=>f.value="");
 $("tecnico-admin").querySelectorAll=()=>[];
 $("decl-form").reset=()=>{for(const [id,e] of nodes)if(id.startsWith("decl-")){e.value="";e.checked=false;}};
 const patients=[{id:"p1",nome_completo:"Paciente fictício",data_nascimento:"1960-01-01",sus_parcial:"0001",situacao_atendimento:"em_atendimento",updated_at:"2026-12-18T12:00:00Z"}];
 const nurse={id:"n1",nome_completo:"Enfermeira fictícia",coren:"PI123456",cargo:"Enfermeiro(a)"};
 let prepared=false;const body=make();body.classList={add(){},remove(){}};
 const window={sb:{auth:{getUser:async()=>({data:{user:{id:"test"}}}),onAuthStateChange(){}},rpc:async(n,a)=>{
 if(n==="hgv_equipe_contexto")return{data:{categoria:"tecnico",pacientes:[]}};
 const p=a.p_dados;
 switch(a.p_acao){case"listar":return{data:patients};case"obter":return{data:patients.find(x=>x.id===p.id)};case"salvar":{const v={...p.campos,id:"p2",updated_at:"2026-12-18T12:00:01Z"};patients.push(v);return{data:v};}
 case"declaracao":case"preparar_declaracao":if(a.p_acao==="preparar_declaracao"){prepared=true;assert.equal(p.enfermeiro_id,nurse.id);}return{data:{paciente:patients.find(v=>v.id===p.id),enfermeiros:[nurse],historico:[{data_admissao:"2026-12-17",ciclo_atendimento:1}],curativos:[{data_atendimento:"2026-12-18",ciclo_atendimento:1}]}};}
 }},DeclaracaoService:d,DeclaracaoPDF:{limpar(){},async gerar(host){return host.innerHTML;},mostrar(pdf){printed.push(pdf);}},addEventListener(){}};
 const document={getElementById:id=>id==="documento-declaracao"?nodes.get(id)||null:$(id),createElement:make,body};
 const Option=function(text,value){this.textContent=text;this.value=value;};
 const source=fs.readFileSync(path.join(root,"js/tecnico-cadastro.js"),"utf8");
 await vm.runInNewContext(source,{window,document,Option,Intl,Date});
 assert.equal($("tecnico-admin").hidden,false);assert.match($("tecnico-lista").children[0].children[0].textContent,/Paciente fictício/);
 $("tecnico-novo").onclick();fields[0].value="Novo paciente fictício";
 $("tecnico-form").onsubmit({preventDefault(){}});await new Promise(r=>setImmediate(r));
 assert.match($("tecnico-status").textContent,/Cadastro salvo/);
 await $("tecnico-declaracao").onclick();
 const escolha=$("decl-enfermeiros-opcoes").children[0];assert.equal(escolha.tagName,"BUTTON");assert.match(escolha.children[0].textContent,/Enfermeira fictícia/);escolha.onclick();assert.equal(escolha.attributes["aria-pressed"],"true");
 assert.equal($("decl-assinante").value,nurse.nome_completo);assert.equal($("decl-coren").value,nurse.coren);assert.equal($("decl-imprimir").disabled,false);await $("decl-imprimir").onclick();assert.equal(prepared,false);assert.equal($("decl-imprimir").disabled,false);assert.match($("decl-status").textContent,/Marque a confirmação/);
 $("decl-tipo").value="paciente";$("decl-data").value="2026-12-18";$("decl-chegada").value="08:00";$("decl-saida").value="09:00";$("decl-confirmado").checked=true;
 assert.equal($("decl-previa").innerHTML,"");assert.equal($("decl-imprimir").disabled,false);
 await $("decl-imprimir").onclick();assert.equal(prepared,true);assert.equal(printed.length,1);assert.match(printed[0],/ENFERMEIRA FICTÍCIA/);assert.match(printed[0],/Assinatura manuscrita e carimbo/);assert.match(printed[0],/COREN-PI 123456/);assert.match($("decl-status").textContent,/PDF pronto/);
});
