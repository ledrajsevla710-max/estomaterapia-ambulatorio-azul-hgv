"use strict";
// Fronteira de integração para futuro backend. Não carregar no navegador.
// Sem endpoints/credenciais, sem transporte real e desativada por padrão.
const SERVICES=Object.freeze(["govbr","rnds","passoSeguro"]);
function createGateway({enabled={},adapters={}}={}){
  return Object.freeze({
    async dispatch(service,operation,context){
      if(!SERVICES.includes(service)||enabled[service]!==true)throw Error("Integração desativada");
      if(!context||context.environment!=="sandbox"||context.synthetic!==true)throw Error("Apenas homologação sintética nesta versão");
      if(typeof operation!=="string"||!operation.trim()||typeof adapters[service]!=="function")throw Error("Adaptador de homologação não configurado");
      return adapters[service]({operation,environment:"sandbox",synthetic:true});
    }
  });
}
module.exports={createGateway,SERVICES};
