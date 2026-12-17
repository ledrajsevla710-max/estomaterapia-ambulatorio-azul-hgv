# Curativo Azul — proposta para avaliação institucional

**Situação:** protótipo independente, de iniciativa de paciente colaborador. Não se trata de aprovação ou adoção pelo Hospital Getúlio Vargas (HGV) ou pela SESAPI. Demonstrações com dados e imagens fictícios somente; nenhum acesso de desenvolvimento a prontuários reais.

## Solicitação que pode ser protocolada

**À Direção-Geral do Hospital Getúlio Vargas e à Coordenação de Enfermagem**

**Assunto: Solicitação de avaliação institucional do protótipo Curativo Azul**

Como paciente atendido pelo ambulatório de curativos, desenvolvi, por iniciativa própria, uma proposta gratuita de apoio à organização das fichas de atendimento, controle de materiais e acompanhamento de curativos.

Solicito a oportunidade de apresentar o protótipo, utilizando exclusivamente informações fictícias, e a indicação dos setores responsáveis pela análise técnica, assistencial, de segurança e de proteção de dados, incluindo a área de TI e o encarregado pelo tratamento de dados pessoais.

A proposta não pretende substituir os sistemas oficiais de prontuário, nem iniciar tratamento de dados reais sem autorização. Gostaria de avaliar a possibilidade de um projeto-piloto autorizado pelo HGV/SESAPI, com responsabilidades, escopo e critérios de monitoramento definidos institucionalmente.

Atenciosamente,
Jardel Alves Vieira — desenvolvedor proponente

## Encaminhamento

1. Apresentar a proposta à coordenação do Ambulatório Azul e à coordenação de enfermagem; solicitar encaminhamento à Direção-Geral.
2. Solicitar protocolo formal ou resposta por escrito. A Ouvidoria da SESAPI aceita manifestações de pacientes: https://portal.pi.gov.br/sesapi/ouvidoria-sus-pi/
3. Solicitar análise da TI/segurança, setor jurídico, encarregado de dados e gestão de prontuários, conforme encaminhamento institucional.
4. Apresentar somente dados e fotos fictícios, documentação, arquitetura, critérios de acesso e manutenção. Avaliar integração com prontuário oficial, infraestrutura institucional, hospedagem, backups, auditoria, retenção, continuidade e suporte.
5. Obter decisão formal sobre piloto, papéis de controlador/operador, responsáveis, critérios de acesso, base legal, termos, aviso de privacidade e confidencialidade. Definir também autorização de uso de nome/marcas e licenciamento.
6. Não ativar com dados reais até autorização e homologação coordenadas pela instituição; nenhuma declaração de conformidade automática.

## Fotografias do atendimento — escopo de homologação

- Profissional aprovado salva a ficha do paciente; em seguida escolhe câmera ou galeria, confere a prévia e confirma o anexo.
- Foto associada à ficha exata, autor e data/hora de anexação atribuídas pelo servidor; horário do atendimento em campo próprio, no fuso do Piauí. Horários antigos não são preenchidos retroativamente.
- Imagem reprocessada no aparelho para JPEG, sem EXIF/GPS, sem corte nem filtros, com limite de 5 MB; avaliar qualidade clínica e adequação institucional antes de uso.
- Bucket privado, RLS, sem URL pública, sem inclusão automática em impressões ou CSV. Somente o profissional aprovado autor da ficha pode anexar/consultar na proposta conservadora. A definição de acesso pela equipe assistencial é responsabilidade institucional.
- Sem exclusão ou alteração de fotos já registradas pelo cliente. Exclusão de arquivo ainda não registrado apenas para compensação de falhas. Definir procedimentos institucionais de correção, retenção e descarte.
- Troca de paciente invalida a prévia e os resultados anteriores. Usar somente dispositivos autorizados e não compartilhar fotos por mensageiros ou e-mail pessoais.

## Checklist técnico antes da produção

- [ ] Revisar políticas e infraestrutura com TI; avaliar risco, hospedagem e transferências internacionais.
- [ ] Aplicar a proposta SQL apenas em projeto separado de homologação, após revisão; nunca no banco atual por conveniência.
- [ ] Testar com contas fictícias: anônimo, pendente, suspenso, profissional autor e profissional não autor. Testar manipulação de caminho e ficha, timestamp, falha de upload, revogação de acesso, ausência de URL pública, remoção de objetos órfãos e troca de paciente.
- [ ] Validar câmera Android/iOS, imagens, orientação, tamanho e qualidade; testar impressão física sem fotos.
- [ ] Aprovar fluxo de registro fotográfico, comunicação aos pacientes, controle de acesso, retenção, auditoria e resposta a incidentes. Validar Termos de Uso, Aviso de Privacidade e confidencialidade.
- [ ] Configurar ambiente institucional e habilitar flag apenas depois de autorização e homologação. Nenhuma aprovação presumida.

A LGPD prevê hipóteses legais de tratamento de dados sensíveis para a tutela da saúde, conforme art. 11, mas a instituição deve determinar a base aplicável, finalidade e controles: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
