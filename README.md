# Curativo Azul — Ambulatório Azul (HGV)

**Curativo Azul** é o nome de trabalho do sistema web privado para registro, busca, edição, assinatura e impressão das fichas de atendimento de estomaterapia no **Ambulatório Azul** do **Hospital Getúlio Vargas (HGV)**, em Teresina, Piauí, utilizando **HTML/CSS/JavaScript modular**, **GitHub** e **Supabase** (autenticação e banco de dados PostgreSQL com RLS).

## Funcionalidades

* **Acesso privado por login:** autenticação via e-mail e senha no Supabase para restringir o acesso ao enfermeiro responsável pelo ambulatório.
* **Perfil do profissional (com COREN):** registro e edição dos dados do enfermeiro (nome completo, e-mail, registro COREN e função/especialidade) após o login, para compor o preenchimento e a assinatura das fichas.
* **Busca rápida e cadastro/edição de pacientes:** pesquisa por nome ou número do Cartão SUS, com carregamento dos dados salvos e possibilidade de atualizar informações cadastrais e clínicas.
* **Preenchimento digital das duas fichas do ambulatório:**
  * **Histórico de Enfermagem para Pacientes com Feridas:** identificação, dados clínicos, sinais vitais/antropometria, avaliação da ferida, mapas/localização, história da ferida e observações.
  * **Ficha de Avaliação e Faturamento de Curativo:** procedimento, data, dados do paciente, materiais de consumo, coberturas utilizadas, mensuração de feridas (01, 02 e 03), avaliação de enfermagem e assinatura.
* **Assinatura e impressão limpa:** área dedicada à assinatura na base da ficha e folha de estilo (`@media print`) configurada para imprimir sem menus, botões ou barras de navegação.

## Arquitetura de Pastas

```text
estomaterapia-ambulatorio-azul-hgv/
├── index.html                    # Tela de login (e-mail e senha) + cadastro/edição inicial do perfil profissional
├── ambulatorio.html              # Painel principal: busca por nome/SUS, cadastro/edição de paciente e abas das fichas
├── css/
│   ├── estilo.css                # Estilo geral, layout de formulário e componentes da interface
│   └── impressao.css             # Regras @media print para imprimir as fichas sem menus ou botões
├── js/
│   ├── config.js                 # Inicialização do Supabase (URL e anon key) e constantes do sistema
│   ├── auth.js                   # Controle de sessão, redirecionamento de rota protegida e logout
│   ├── perfil-profissional.js    # Cadastro, consulta e edição dos dados da profissional (nome, e-mail, COREN)
│   ├── pacientes.js              # Busca instantânea por nome/Cartão SUS, cadastro e edição do paciente
│   ├── ficha-historico.js        # Lógica da ficha "Histórico de Enfermagem para Pacientes com Feridas"
│   ├── ficha-curativo.js         # Lógica da "Ficha de Avaliação e Faturamento de Curativo" (materiais, mensuração, avaliação)
│   ├── assinatura.js             # Campo de assinatura na base da ficha (desenho/limpeza/exportação para tela e impressão)
│   └── impressao.js              # Preparação da ficha ativa e acionamento da impressão limpa
├── assets/
│   └── logo-hgv.png              # Brasão/identificação visual (opcional, se for usar na impressão/cabeçalho)
└── sql/
    ├── 01_tabelas_e_rls.sql      # Criação de perfis_profissionais, pacientes, historico_feridas e fichas_curativo + RLS
    └── 02_indices_e_triggers.sql # Índices de busca por nome/SUS e atualização automática de datas (updated_at)

```

## Atualização — impressão colorida das duas fichas (16/12/2026)

- Ficha de avaliação e faturamento: A4 vertical; consumo e coberturas lado a lado, três colunas de mensuração de feridas, avaliação de enfermagem e assinaturas.
- Histórico de enfermagem: A4 horizontal; identificação e dados clínicos à esquerda; avaliação, história da ferida e mapa anatômico à direita.
- Timbre com as imagens coloridas do Governo do Piauí e HGV fornecidas pelo idealizador, cabeçalhos azuis, detalhes em verde e fundo branco. As marcas e o formato devem passar por validação institucional antes de uso oficial.
- Mapa esquemático de corpo anterior/posterior e dorso/planta dos pés direito/esquerdo, para marcação manual no papel. Não inclui imagens de pacientes nem registra marcações digitais.
- A impressão usa os valores informados na ficha, mantém os materiais existentes e preserva textos longos (podem ocupar páginas adicionais). Selecione papel A4 e impressão em cores; ative gráficos de fundo se necessário.
- [Prévia das fichas com dados fictícios](https://ledrajsevla710-max.github.io/estomaterapia-ambulatorio-azul-hgv/demonstracao-impressao.html), sem autenticação, gravação ou conexão com o banco.
- Testes de regressão: `node --test tests/impressao-colorida.test.cjs`. Esta revisão não modifica tabelas, cadastro, autorização, controle de materiais ou a ativação de fotografias clínicas.

## Nova versão — catálogo, impressão e planilhas
- Página de entrada responsiva com fotografia da fachada fornecida para o projeto, timbre SESAPI e símbolo provisório do setor.
- Catálogo paginado; pesquisa por nome ou Cartão SUS; identificação cadastrada uma única vez. O identificador do paciente é usado em ambas as fichas.
- Atendimento novo nunca abre o registro anterior para edição automática. Selecione explicitamente uma ficha na lista para consultar ou editar um registro próprio.
- Ficha impressa em A4, com valores estáticos (inclusive textos longos e opções marcadas), timbre, identificação, assinatura profissional e espaço para assinatura do paciente/responsável.
- Relatório de consumo deriva das fichas de curativo **salvas**, soma materiais e coberturas por item e unidade e atualiza após salvamento. As duas exportações CSV (resumo e detalhamento por atendimento, sem identificação de pacientes) podem ser abertas no Excel ou LibreOffice. Informe quantidades, por exemplo `2 pacotes` ou `100 mL`; valores que não são quantificáveis ficam sinalizados. Não confundir o total de uso com o saldo de estoque.
- Acesso institucional: a criação de conta e a solicitação profissional não liberam dados clínicos. A administração deve aprovar individualmente após verificação de identidade, COREN e vínculo. O login falha de forma segura se não conseguir verificar a autorização.

### Integração com Supabase — verificada em 16/12/2026
O projeto voltou a responder. As quatro tabelas existentes e as políticas foram inspecionadas. A migração real `hgv_autorizacao_e_catalogo_pacientes` criou a lista de autorização, identificou a conta de administração confirmada e instalou o índice único normalizado para CNS. A migração `hgv_otimizacao_politicas_e_trigger` otimizou políticas e fixou o search_path do trigger. Nenhum registro clínico foi apagado ou criado permanentemente.
- Uma conta administradora confirmada foi autorizada; as demais contas existentes não foram aprovadas automaticamente. Registrar explicitamente os profissionais autorizados com a administração.
- Testes de banco com RLS simulada: inserção de paciente, rejeição de CNS duplicado, dois atendimentos distintos, leitura de histórico, materiais e coberturas, negativa de leitura/escrita não autorizada. Todos passaram em transação revertida.
- O registro de administrador está no banco; a tela administrativa permite aprovar, rejeitar e suspender solicitações de acesso.
- Antes do uso clínico real: validar login no navegador com conta autorizada, impressão física das duas fichas e autorização de uso institucional das marcas. Não usar dados reais na prévia.
- Advisor: resta o aviso de proteção contra senhas vazadas. Confirmar requisitos e disponibilidade antes de habilitar, sem alterar plano de cobrança.
- Para replicar em outro ambiente, revisar o esquema, fazer backup e aplicar SQL 03, 04 e 05 após identificar administradores. O e-mail privado de bootstrap não está versionado.

### Testes
`node tests/servicos.test.cjs` — suíte mockada, sem rede, sem banco real: cadastro, pesquisa, duplicidade, histórico, preservação e relatório CSV.
`node --check js/*.js` — execute individualmente para cada arquivo.
`node tests/painel.test.cjs` — teste E2E com Playwright e Chromium instalados; permite `CHROMIUM_PATH` e `TEST_ARTIFACTS`. Não depende do Supabase real: a biblioteca é interceptada e substituída por um mock. Não publicar o mock como parte do runtime. A execução E2E desta revisão foi bloqueada pela ausência do binário Chromium no ambiente.

## Versão 2.1 — cadastro e administração
- [Sistema HGV](https://ledrajsevla710-max.github.io/estomaterapia-ambulatorio-azul-hgv/)
- [Solicitar cadastro profissional](https://ledrajsevla710-max.github.io/estomaterapia-ambulatorio-azul-hgv/cadastro-profissional.html): criar conta, confirmar e-mail, entrar e enviar nome, COREN e unidade; acompanhar a situação.
- [Painel de administração](https://ledrajsevla710-max.github.io/estomaterapia-ambulatorio-azul-hgv/admin.html): entrar com conta administrativa, verificar os profissionais e decidir; a aprovação exige conferência humana. Suspensão remove acesso clínico no banco. O histórico registra mudanças.
- Botão Sair: encerra a sessão local e retorna ao login; se houver mudanças não salvas, solicita confirmação; em falha de conexão, informa erro.
- As migrações 06 e 07 acrescentam solicitações, auditoria e índices. Teste no Supabase em transação revertida verificou criação de solicitação, impossibilidade de autoaprovação, privacidade, aprovação, suspensão e auditoria. Testar fluxo de confirmação de e-mail e interface no ambiente publicado antes de uso real.
- URLs de páginas novas dependem da atualização do GitHub Pages; verificar a implantação em Actions.

## Documentação e integração futura
- [Dossiê técnico INPI (minuta)](docs/INPI.md) — memorial, checklist, identificação a confirmar, preparação de arquivo e hash. Não constitui registro concedido.
- [Arquitetura de interoperabilidade](docs/INTEROPERABILIDADE.md) — gov.br, SUS/RNDS e Passo Seguro. Contrato de gateway experimental em `integrations/gateway.cjs`, desativado e limitado a dados sintéticos. Nenhuma conexão oficial habilitada.
- `node tests/integrations.test.cjs` — teste de recusa por padrão, bloqueio de produção e chamada sintética.
- Suporte técnico: [jardelalves@id.uff.br](mailto:jardelalves@id.uff.br).

**Ambiente institucional:** validar marcas, autorização de funcionamento, titularidade, segurança e regras de tratamento de dados antes de cadastrar pessoas reais.


### Revisão do fluxo de atendimento
- Botão Sair destacado no cabeçalho; no celular fica disponível mesmo durante a rolagem.
- Após salvar, o paciente é selecionado automaticamente e o painel abre a área de atendimento. O catálogo volta à lista sem filtros.
- Busca por nome ou CNS, automática enquanto digita ou através do botão Buscar. Ao selecionar, a identificação já cadastrada acompanha as fichas; os atendimentos anteriores permanecem separados.
- Teste no Supabase com paciente exclusivamente sintético: cadastro completo, consulta por nome e CNS, vínculo de histórico e curativo pelo mesmo ID, transação revertida.
- Suíte local de serviços e saída passou; o teste Playwright depende do navegador Chromium completo e não foi executado neste ambiente.


### Publicação da revisão de atendimento

- Implantação solicitada em 16/12/2026 pelo GitHub Pages, a partir de main. Conferir o status em Actions e validar a interface publicada com dados fictícios antes de uso institucional.


### Correção de identificação e preenchimento das fichas
- A ausência do perfil não desabilita mais os campos de uma ficha nova vinculada a um paciente. A identificação é solicitada ao salvar, com aviso no próprio atendimento e preservação do preenchimento.
- O profissional salva seu nome e COREN uma vez; retorna à ficha e conclui o salvamento. Não há alteração das regras de RLS nem liberação de acesso não autorizado.
- Teste `node tests/painel-perfil.test.cjs`: perfil ausente, campos editáveis, solicitação de identificação, preservação dos dados e gravação das duas fichas (DOM e banco simulados). Teste adicional no Supabase aceitou os payloads completos, com rollback.

- Republicação da correção solicitada após os testes de preenchimento e identificação profissional.


### Isolamento de atendimento na troca de pacientes
- Ao trocar de paciente, os campos das duas fichas e assinaturas são limpos imediatamente, consultas anteriores são invalidadas, a impressão pendente é cancelada e o novo contexto exige o identificador do paciente antes de preencher/salvar/imprimir.
- Fichas anteriores permanecem no banco; somente aparecem no formulário quando abertas explicitamente. O nome do paciente selecionado permanece visível durante o preenchimento no celular.
- A suíte `node tests/painel-perfil.test.cjs` cobre alternância entre pacientes fictícios, limpeza de campos e assinaturas, bloqueio de impressão e preservação do histórico salvo. Não usa registros reais.

### Identidade do projeto
- Curativo Azul — gestão do atendimento em estomaterapia, Ambulatório Azul do HGV. Nome de trabalho; não há reivindicação de registro de marca. O endereço existente e os modelos de impressão institucionais foram preservados.


## Instalação no celular (PWA)

- Na tela inicial e no painel profissional, use **Instalar aplicativo**. No Android/Chrome, quando o navegador oferecer instalação, confirme na janela nativa; no iPhone/iPad, abra no Safari e use Compartilhar > Adicionar à Tela de Início.
- Ícone próprio com coração azul, manifesto e modo independente (standalone). Não há APK nem publicação em loja.
- O sistema permanece online, com o mesmo login e banco de dados. O service worker não armazena prontuários, respostas de API, fotos ou fichas em cache; offline, apenas informa que a conexão é necessária. Nenhuma alteração de banco, autorização, autenticação, cadastro ou impressão nesta revisão.

- Ícone v2: coração azul com curativo adesivo e pequeno símbolo médico de cruz branca sobre fundo coral. A identidade e as demais funcionalidades foram preservadas.

- Ícone v3: curativo ampliado atravessando o coração na diagonal, para maior legibilidade no celular.


### Alta, readmissão e reincidência
- No painel da enfermeira, abra **Alta e readmissão** e selecione o paciente. A alta registra a decisão da enfermeira responsável; o sistema não determina alta clínica. O painel administrativo é exclusivo para gerenciamento de acessos profissionais.
- O cadastro e CNS são os mesmos na readmissão. O ciclo incrementa, a resposta Sim/Não para reincidência é registrada e apenas Sim aumenta o contador. O histórico de transições registra horário do servidor, conta da enfermeira autorizada, observação opcional e ciclo.
- Por padrão os cadastros existentes são considerados em atendimento no ciclo 1; não foram inferidas altas ou reincidências anteriores. Regularizar a situação com a equipe assistencial.
- As fichas de ciclos encerrados continuam disponíveis para consulta e impressão, mas são protegidas contra novas gravações ou edições. Novas fichas após readmissão são vinculadas ao ciclo atual.
- Migração `sql/08_ciclos_atendimento.sql`: aplicada no Supabase com RLS, auditoria imutável pelas contas do aplicativo, verificação no banco, atualizada pela migração 14 para enfermeiras aprovadas e proteção contra transições concorrentes. Teste transacional com dados exclusivamente fictícios, revertido, verificou alta, readmissão com/sem reincidência, bloqueio de gravações diretas/fora do ciclo, preservação das fichas e acesso não autorizado. Testes locais: `node tests/admin-pacientes.test.cjs` e `node tests/painel-perfil.test.cjs`. Validar o fluxo publicado com dados sintéticos antes do uso institucional.

### Declaração de Comparecimento

- No painel profissional, selecione o paciente e clique em **Declaração**, na ficha ou no atendimento. Escolha: comparecimento do paciente, acompanhante/responsável ou acompanhamento em período.
- O documento utiliza o cadastro do paciente e a identificação do profissional autenticado. As datas de comparecimento devem existir nas fichas do ciclo selecionado. O modelo em período inclui a data de admissão, o intervalo efetivamente registrado e, opcionalmente, as datas e a frequência. Não substitui laudo médico nem atesta incapacidade laboral.
- CPF, CNS e CID permanecem desmarcados por padrão. Só inclua informações necessárias e autorizadas. Confira os dados, gere a prévia, imprima em A4 ou salve em PDF e assine/carimbe manualmente. Nenhuma assinatura automática ou imagem de assinatura será usada.
- Implementação: `js/declaracoes.js`, `css/declaracoes.css`, integração em `ambulatorio.html` e `js/painel.js`. Sem migrações, gravação de declarações ou alteração de permissões; as fichas existentes permanecem intactas.
- Testes locais com dados fictícios: `node --test tests/*.test.cjs`. Validar o fluxo de impressão no navegador utilizado pela instituição e obter aprovação do modelo antes de emitir documentos oficiais.


### Equipe de enfermagem: técnicos e auxiliares (dezembro de 2026)
- Cadastro e aprovação institucional incluem categoria profissional e COREN. As contas profissionais precisam de categoria aprovada; a conta exclusivamente administrativa não possui acesso assistencial. O papel administrativo continua separado da categoria.
- Na área de enfermeiros, **Equipe e anotações** permite buscar um paciente, vincular profissional técnico/auxiliar aprovado ao ciclo corrente e registrar a referência ao cuidado prescrito. O colaborador entra com seu próprio login e acessa o cadastro administrativo; as anotações do atendimento exigem ciclo e supervisão ativos.
- Anotações ficam vinculadas ao paciente/ciclo, ao autor aprovado (nome, COREN e categoria) e ao enfermeiro responsável; permitem registrar procedimentos, materiais e quantidades, características/queixas e intercorrências. O enfermeiro consulta as anotações na área de equipe. Não há alteração ou remoção de anotações salvas; correções são novas entradas.
- A ficha clínica existente, declarações, alta e operações privativas continuam restritas aos enfermeiros no banco. Não há acesso direto pelos técnicos às tabelas clínicas antigas. A anotação técnica não constitui prescrição, diagnóstico ou laudo.
- Migração `sql/09_equipe_enfermagem.sql` aplicada com sucesso. `tests/equipe-db.sql` confirmou aprovação, bloqueio de autopromoção e acesso direto, vínculo, anotação, consulta pelo enfermeiro e revogação, em transação com contas e pacientes fictícios revertida. Os registros de materiais da nova anotação são texto e ainda não alimentam automaticamente o relatório de consumo; anexos de fotos não estão disponíveis nesse módulo. Confirmar fluxo com equipe institucional e validar navegador antes de uso clínico.

## Avisos de atualização — 18/12/2026

- As cinco telas principais verificam `versao.json` ao abrir, voltar ao aplicativo, recuperar conexão e a cada dois minutos enquanto visíveis. O aviso não armazena dados pessoais, não interrompe atendimentos e jamais recarrega automaticamente.
- Em cada publicação relevante, incremente `versao.json` (formato AAAA.MM.DD.N), escreva a mensagem de release e altere `data-versao` no script de atualização das cinco telas (index, cadastro-profissional, ambulatorio, equipe e admin), no mesmo commit. Incremente também a revisão de scripts e estilos alterados no HTML.
- Aviso dentro do aplicativo; não é Web Push em segundo plano. Usuários que já reconheceram a versão não voltam a receber o mesmo aviso no mesmo navegador.
- Cadastro: mensagem específica para e-mail já cadastrado, limites temporários e senha inválida; nenhuma alteração nas autorizações ou nas contas existentes.

- Revisão de cadastro: se a tentativa de criação identificar um e-mail existente, o sistema tenta retomar a conta **somente** com a mesma senha informada. Se autenticar, consulta o estado de solicitação e continua o cadastro; caso contrário, informa que já existe uma conta. Não há aprovação automática nem exclusão de contas. A consulta de solicitação pode ser repetida na própria tela.

### Notificações em segundo plano

- Cada profissional autorizado pode ativar ou desativar os avisos no seu aparelho. Em iOS, é necessário instalar o PWA na tela inicial em uma versão compatível; no Android, o navegador e o sistema devem permitir notificações.
- O worker mostra apenas um aviso genérico de atualização, sem conteúdo clínico. Tocar no aviso abre a entrada ou retorna ao Curativo Azul, sem recarregar registros em edição.
- A função Edge `curativo-atualizacoes` valida sessão/autorizações e mantém assinaturas em esquema privado protegido por RLS. As chaves VAPID e o token de agendamento ficam no Vault, e somente service_role executa a RPC interna. URLs de push são limitadas a provedores conhecidos.
- O agendamento Supabase Cron verifica o manifesto público a cada 30 minutos e envia apenas versões posteriores às últimas registradas em cada assinatura. Assinaturas expiradas (404/410) são removidas; falhas temporárias são tentadas novamente. Não envie dados de pacientes nem mensagens personalizadas por esse canal.
- A entrega depende de permissões, conexão e políticas do dispositivo. Necessário teste real em aparelho inscrito antes de afirmar entrega ponta a ponta.

### Cadastro administrativo pela equipe técnica
- Técnicos e auxiliares com categoria aprovada podem consultar o catálogo, cadastrar e editar dados administrativos do paciente, sem permissão direta de leitura das tabelas clínicas. O cadastro é compartilhado com o painel de enfermeiros e as alterações são identificadas no registro de auditoria.
- Declarações: exclusivas da enfermeira aprovada. As RPCs antigas de preparo são bloqueadas também no banco.

### Revisão de impressão e de notificações
- O botão Imprimir / salvar PDF valida os dados diretamente, sem exigir a geração prévia. A prévia continua disponível. Erros ficam visíveis junto aos botões; dados e autorização continuam sendo conferidos antes de imprimir. Reconhece registros COREN-PI em formatos como PI seguido de número.
- Ajustes de notificações ficam recolhidos no final do painel, em Configurações de notificações; o menu fecha depois de ativar ou desativar. As permissões do aparelho e a possibilidade de cancelar a inscrição são preservadas.

### Revisão das declarações no celular
- O nome e o COREN da própria enfermeira autorizada são preenchidos automaticamente.
- A declaração autorizada é convertida em PDF A4 local, com os dois logotipos institucionais, identificação e espaço de assinatura manuscrita. Não depende de `window.print()` nem envia o conteúdo a um serviço de PDF externo. O usuário pode abrir o PDF para imprimir ou baixar pelo navegador. URLs locais são revogadas ao fechar ou alterar os dados.

### Revisão de acesso e navegação — 19/12/2026
- Migrações 13 e 14: cadastro e catálogo administrativo para técnicos e auxiliares aprovados; declarações e alta restritas a enfermeiras aprovadas; administrador sem aprovação profissional não acessa prontuários. Uma enfermeira administradora mantém os dois painéis separados.
- O botão Voltar percorre os módulos e não executa logout; o login usa substituição do histórico e retoma uma sessão existente. O botão Sair mantém confirmação.
- Teste de banco com registros fictícios e rollback: `tests/tecnico-cadastro-db.sql`.

- Migração 15 (histórica): os relatórios da equipe foram substituídos pela gestão administrativa da migração 16.

### Gestão de materiais e segurança da conta — 19/12/2026
- Migração 16: relatórios geral e individual, exportação CSV e impressão somente para administradores e enfermeiras administradoras. Técnicos e auxiliares registram consumo no atendimento, mas não acessam relatórios. A enfermeira não administradora mantém funções clínicas; declarações e alta permanecem exclusivas de enfermeiras aprovadas.
- O administrador pode promover ou retirar a função administrativa de outra enfermeira aprovada, sem alterar sua categoria. A operação é auditada, restrita no banco e protege o administrador fundador. O cadastro administrativo de pacientes fica destacado no painel da equipe.
- Testes com dados fictícios: `tests/admin-materiais-db.sql` (migração 16; substitui o teste histórico de consumo da equipe).
- Voltar percorre os módulos sem encerrar a sessão; Sair exige confirmação. A entrada permite recuperar senha por e-mail; os painéis têm Alterar senha. A troca autenticada exige a senha atual, a nova senha tem ao menos 8 caracteres e a confirmação deve coincidir. Após salvar, solicita encerramento das sessões pelo Supabase.
- Configurar em Supabase Authentication > URL Configuration a URL de redirecionamento `https://ledrajsevla710-max.github.io/estomaterapia-ambulatorio-azul-hgv/senha.html?modo=nova`, mantendo a URL inicial correta do projeto. O link de recuperação também é encaminhado da entrada para a tela de senha. Verificar SMTP, limites de envio e entrega com uma conta de teste autorizada; o código não garante o recebimento do e-mail.

## Encerramento e exclusão de conta — 19/12/2026
- Excluir minha conta fica junto de Alterar senha. A senha atual é confirmada no servidor; o usuário confirma explicitamente o encerramento. A última conta administrativa ativa é protegida.
- O pedido bloqueia acesso à API e às tabelas protegidas, encerra permissões e vínculos aplicáveis, revoga sessões de atualização e tenta o soft-delete da credencial Auth, preservando as referências de atendimento. Se não for possível excluir a credencial, a função tenta bloqueá-la e registra a pendência; os prontuários não são apagados automaticamente. A administração consulta solicitações e analisa os dados remanescentes conforme a política aplicável. Nunca há chave de serviço no cliente.
- As solicitações são restritas à administração e não exibem dados clínicos. A instalação não apaga contas. Antes de processar dados de saúde, validar as regras de conservação e eliminação com o responsável pelo tratamento e testar com uma conta fictícia autorizada.
