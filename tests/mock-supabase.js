/* Test-only fake database. Never load this in production. */
(() => {
 const user={id:"test-prof",email:"teste@example.invalid"};
 const profile={id:user.id,nome_completo:"Profissional de Teste",coren:"COREN-TESTE"};
 const initialPatient={updated_at:"v0",situacao_atendimento:"em_atendimento",ciclo_atendimento:1,reincidencias:0,versao_situacao:0,id:"pac-01",nome_completo:"Paciente Fictício",cartao_sus:"000000000000001",data_nascimento:"1980-01-01",cidade:"Teresina",estado:"PI"};
 const initialCur={updated_at:"v0",id:"cur-01",paciente_id:"pac-01",profissional_id:user.id,data_atendimento:"2026-11-10",profissional_nome:profile.nome_completo,profissional_coren:profile.coren,materiais_consumo:{gaze_esteril:"2 pacotes"},coberturas_utilizadas:{hidrocoloide:"1 unidade"},created_at:"2026-11-10"};
 const db={profissionais_autorizados:[{user_id:user.id,categoria:"enfermeiro",papel:"profissional"}],solicitacoes_profissionais:[{user_id:user.id,categoria:"enfermeiro",estado:"aprovado"}],paciente_transicoes:[],auditoria_autorizacoes:[],perfis_profissionais:[profile],pacientes:[initialPatient],historico_feridas:[],fichas_curativo:[initialCur]};
 let seq=100;
 class Query {
  constructor(table){this.table=table;this.filters=[];this.sort=[];this.operation="select";}
  select(cols="*",opts={}){this.cols=cols;this.count=opts.count;return this;}
  eq(k,v){this.filters.push(r=>r[k]===v);return this;}
  neq(k,v){this.filters.push(r=>r[k]!==v);return this;}
  ilike(k,v){const x=v.replace(/^%|%$/g,"").toLowerCase();this.filters.push(r=>String(r[k]||"").toLowerCase().includes(x));return this;}
  gte(k,v){this.filters.push(r=>r[k]>=v);return this;}
  lte(k,v){this.filters.push(r=>r[k]<=v);return this;}
  order(k,o={}){this.sort.push([k,o.ascending!==false?1:-1]);return this;}
  range(a,b){this.a=a;this.b=b;return this;}
  limit(n){this.a=0;this.b=n-1;return this;}
  single(){this.one=true;return this;}
  maybeSingle(){this.one=true;this.maybe=true;return this;}
  insert(v){this.operation="insert";this.value=v;return this;}
  update(v){this.operation="update";this.value=v;return this;}
  upsert(v){this.operation="upsert";this.value=v;return this;}
  then(resolve,reject){try{
    const table=db[this.table];if(!table)throw Error("Unexpected table "+this.table);
    let rows=table.filter(r=>this.filters.every(f=>f(r)));
    if(this.operation==="insert"){
      const obj={...this.value,updated_at:"v"+(++seq),id:this.value.id||"test-"+(++seq),created_at:new Date().toISOString()};
      table.push(obj);rows=[obj];
    }else if(this.operation==="update"){
      rows.forEach(r=>Object.assign(r,this.value,{updated_at:"v"+(++seq)}));
    }else if(this.operation==="upsert"){
      const obj=table.find(x=>x.id===this.value.id);if(obj){Object.assign(obj,this.value);rows=[obj];}else{table.push(this.value);rows=[this.value];}
    }
    const count=rows.length;
    if(this.sort.length)rows.sort((a,b)=>{for(const [k,d] of this.sort){const c=String(a[k]??"").localeCompare(String(b[k]??""));if(c)return c*d;}return 0;});
    if(this.a!=null)rows=rows.slice(this.a,this.b+1);
    if(this.cols&&this.cols!=="*")rows=rows.map(row=>Object.fromEntries(this.cols.split(",").map(c=>[c,row[c]])));
    const data=this.one?(rows[0]||null):rows;
    resolve({data:JSON.parse(JSON.stringify(data)),error:null,count:this.count?count:null});
   }catch(e){reject(e);}}
 }
 window.__testDb=db;
 window.supabase={createClient:()=>({from:t=>new Query(t),rpc:async(name,args)=>{if(name!=="hgv_registrar_transicao")return {error:{message:"unexpected RPC"}};const p=db.pacientes.find(p=>p.id===args.p_paciente);if(!p||p.versao_situacao!==args.p_versao)return {error:{message:"stale"}};p.versao_situacao++;p.situacao_atendimento=args.p_tipo==="alta"?"alta":"em_atendimento";if(args.p_tipo==="readmissao"){p.ciclo_atendimento++;p.reincidencias+=Number(args.p_reincidencia);}db.paciente_transicoes.push({paciente_id:p.id,tipo:args.p_tipo,ciclo:p.ciclo_atendimento,versao:p.versao_situacao,reincidencia:args.p_reincidencia,observacao:args.p_observacao,registrado_em:new Date().toISOString()});return {error:null};},auth:{getSession:async()=>({data:{session:localStorage.getItem("test-signed-out")?null:{user}},error:null}),getUser:async()=>({data:{user},error:null}),signOut:async()=>{localStorage.setItem("test-signed-out","1");return {error:null}},signInWithPassword:async()=>{localStorage.removeItem("test-signed-out");return {data:{user,session:{user}},error:null}}}})};
})();
