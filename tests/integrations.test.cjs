const assert=require("node:assert/strict");
const {createGateway}=require("../integrations/gateway.cjs");
(async()=>{
 const fake={environment:"sandbox",synthetic:true};
 await assert.rejects(createGateway().dispatch("rnds","teste",fake),/desativada/);
 let calls=0;
 const g=createGateway({enabled:{rnds:true},adapters:{rnds:async ctx=>{calls++;return ctx.operation}}});
 await assert.rejects(g.dispatch("rnds","teste",{environment:"production",synthetic:true}),/sintética/);
 await assert.rejects(g.dispatch("rnds","teste",{environment:"sandbox",synthetic:false}),/sintética/);
 assert.equal(calls,0);
 assert.equal(await g.dispatch("rnds","teste",fake),"teste");
 assert.equal(calls,1);
 console.log("PASS — integrações desligadas, produção bloqueada e contrato sintético");
})().catch(e=>{console.error(e);process.exitCode=1});
