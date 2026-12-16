/* Test-only fake database. Never load this in production. */
(() => {
 const user={id:"test-prof",email:"teste@example.invalid"};
 const profile={id:user.id,nome_completo:"Profissional de Teste",coren:"COREN-TESTE"};
 const initialPatient={id:"pac-01",nome_completo:"Paciente Fictício",cartao_sus:"000000000000001",data_nascimento:"1980-01-01",cidade:"Teresina",estado:"PI"};
 const initialCur={id:"cur-01",paciente_id:"pac-01",profissional_id:user.id,data_atendimento:"2026-11-10",profissional_nome:profile.nome_completo,profissional_coren:profile.coren,materiais_consumo:{gaze_esteril:"2 pacotes"},coberturas_utilizadas:{hidrocoloide:"1 unidade"},created_at:"2026-11-10"};
 const db={profissionais_autorizados:[{user_id:user.id}],perfis_profissionais:[profile],pacientes:[initialPatient],historico_feridas:[],fichas_curativo:[initialCur]};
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
      const obj={...this.value,id:this.value.id||"test-"+(++seq),created_at:new Date().toISOString()};
      table.push(obj);rows=[obj];
    }else if(this.operation==="update"){
      rows.forEach(r=>Object.assign(r,this.value));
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
 window.supabase={createClient:()=>({from:t=>new Query(t),auth:{getSession:async()=>({data:{session:{user}},error:null}),getUser:async()=>({data:{user},error:null}),signOut:async()=>({error:null}),signInWithPassword:async()=>({data:{user,session:{user}},error:null})}})};
})();
