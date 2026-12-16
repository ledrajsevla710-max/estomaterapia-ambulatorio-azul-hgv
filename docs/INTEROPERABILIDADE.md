# Arquitetura de interoperabilidade — HGV, Passo Seguro, gov.br e SUS

**Estado: planejamento e contrato técnico inicial. Nenhuma conexão oficial habilitada.**

## Objetivo
Permitir uma trajetória comum de interoperabilidade para o atendimento de estomaterapia do HGV e o Passo Seguro (autocuidado/acompanhamento), mantendo autoria dos registros, autorização de cada unidade e o mínimo necessário de informações. Não fundir bancos indiscriminadamente.

```mermaid
flowchart TD
 HGV[Ambulatório HGV] --> Gateway[Serviço backend institucional]
 PS[Passo Seguro] --> Gateway
 Gov[Login gov.br] --> Gateway
 Gateway --> RNDS[RNDS / serviços SUS autorizados]
 Gateway --> Audit[Auditoria e fila protegidas]
```

## Contrato e divisão de responsabilidades
- Autenticação: gov.br é uma futura fonte de identidade. Backend validará emissor, audiência, nonce, state, assinatura e expiração; usar fluxo de código de autorização conforme roteiro oficial. Vínculo de identidade externo será separado da autorização local; não conceder acesso profissional por simplesmente ter gov.br.
- HGV: sistema de origem das fichas assinadas e dos registros de consumo. O identificador interno UUID não é o CNS; um serviço institucional validará a vinculação de identidade com proteção de identificadores e resolução de divergências. Não expor CPF/CNS em URLs, logs ou identificadores públicos.
- Passo Seguro: projeto independente; integração futura dependerá de inventário de tabelas, autenticação, autorização de compartilhamento, fluxo de vínculo profissional-paciente, sem cópia automática de prontuários. Primeiro caso de uso proposto: continuidade do acompanhamento com encaminhamento autorizado e resumo mínimo, a validar.
- RNDS/FHIR: usar perfis, terminologias, recursos e versões autorizadas pelo guia RNDS vigente, não enviar recursos genéricos simplesmente por serem FHIR. Candidatos a avaliação: Patient, Practitioner/PractitionerRole, Organization, Encounter, Condition, Observation, Procedure, DocumentReference e Provenance; o mapeamento e caso de uso específico precisam ser aprovados e homologados. Materiais locais não serão automaticamente faturados no SUS.
- Backend: integrar via funções/server próprio e credenciais protegidas; nunca incluir client_secret, certificados, tokens de serviço ou bases clínicas no site estático. A experiência de login atual permanece local.
- Fila transacional futura com chave de idempotência, estados pendente/enviado/confirmado/falha, retry limitado, validação de versões, reconciliação, rastreio sem payload clínico em logs e auditoria de acesso.
- Privacidade: verificar com encarregado e instituição as bases legais, papéis de controlador/operador, minimização, retenção, incidente, direitos e contratos. Consentimento não é presumido nem a única base legal; estabelecer fundamento por finalidade. Separar homologação (só dados sintéticos) de produção.

## Sequência de implementação
1. Validar com HGV/SESAPI a finalidade, titularidade, fluxo clínico, responsáveis, condições de hospedagem e políticas de segurança. Confirmar o CNES e integração disponível pelo estabelecimento, sem presumir autorização.
2. Implantar backend institucional HTTPS, credenciais em cofre, logs sem conteúdo clínico, gestão de papéis, auditoria, backups e restauração testada. Não usar domínio GitHub Pages para o Login gov.br em produção: roteiro exige domínio governamental oficial e HTTPS.
3. Solicitar acesso institucional ao Login Único nos ambientes de homologação/produção de acordo com o roteiro. Não pedir dados pessoais ou senhas gov.br dentro da aplicação.
4. Avaliar modelos e acesso RNDS/DATASUS: credenciamento do estabelecimento para homologação e depois produção, testes de conformidade FHIR e autorização formal de envio.
5. Definir protocolo de vínculo HGV–Passo Seguro, teste sintético e autorização por caso de uso. Somente após validação institucional habilitar o recurso; Passo Seguro não foi alterado nesta revisão.
6. Fazer teste de regressão, impressão e validação clínica/documental. Implantar gradualmente, com monitoramento e plano de rollback.

## Implementação inicial
O módulo `integrations/gateway.cjs` define fronteira de integração server-side com serviços desativados por padrão e adaptadores injetáveis, sem buscar, enviar ou armazenar dados reais. Não é endpoint público nem integração FHIR validada. O teste `node tests/integrations.test.cjs` verifica a recusa quando o serviço está desativado e requisitos mínimos da chamada sintética.

Fontes oficiais:
- [Roteiro de integração gov.br: credenciais](https://acesso.gov.br/roteiro-tecnico/solicitacaocredencialprocesso.html)
- [RNDS: guia de implementação](https://fhir.saude.gov.br/pt-BR/index.html)
- [RNDS: credenciamento](https://fhir.saude.gov.br/pt-BR/credenciamento.html)
