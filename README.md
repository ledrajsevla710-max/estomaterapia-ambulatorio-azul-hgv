# Estomaterapia — Ambulatório Azul (HGV)

Sistema web privado para registro, busca, edição, assinatura e impressão das fichas de atendimento de estomaterapia no **Ambulatório Azul** do **Hospital Getúlio Vargas (HGV)**, em Teresina, Piauí, utilizando **HTML/CSS/JavaScript modular**, **GitHub** e **Supabase** (autenticação e banco de dados PostgreSQL com RLS).

## Funcionalidades

* **Acesso privado por login:** autenticação via e-mail e senha no Supabase para restringir o acesso ao enfermeiro responsável pelo ambulatório[cite: 2].
* **Perfil do profissional (com COREN):** registro e edição dos dados do enfermeiro (nome completo, e-mail, registro COREN e função/especialidade) após o login, para compor o preenchimento e a assinatura das fichas[cite: 2].
* **Busca rápida e cadastro/edição de pacientes:** pesquisa por nome ou número do Cartão SUS, com carregamento dos dados salvos e possibilidade de atualizar informações cadastrais e clínicas[cite: 2].
* **Preenchimento digital das duas fichas do ambulatório:**
  * **Histórico de Enfermagem para Pacientes com Feridas:** identificação, dados clínicos, sinais vitais/antropometria, avaliação da ferida, mapas/localização, história da ferida e observações[cite: 2].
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

## Nova versão — catálogo, impressão e planilhas
- Página de entrada responsiva com fotografia da fachada fornecida para o projeto, timbre SESAPI e símbolo provisório do setor.
- Catálogo paginado; pesquisa por nome ou Cartão SUS; identificação cadastrada uma única vez. O identificador do paciente é usado em ambas as fichas.
- Atendimento novo nunca abre o registro anterior para edição automática. Selecione explicitamente uma ficha na lista para consultar ou editar um registro próprio.
- Ficha impressa em A4, com valores estáticos (inclusive textos longos e opções marcadas), timbre, identificação, assinatura profissional e espaço para assinatura do paciente/responsável.
- Relatório de consumo deriva das fichas de curativo **salvas**, soma materiais e coberturas por item e unidade e atualiza após salvamento. As duas exportações CSV (resumo e detalhamento por atendimento, sem identificação de pacientes) podem ser abertas no Excel ou LibreOffice. Informe quantidades, por exemplo `2 pacotes` ou `100 mL`; valores que não são quantificáveis ficam sinalizados. Não confundir o total de uso com o saldo de estoque.
- Acesso institucional: não há autocadastro público. A administração deve criar e autorizar as contas. O login falha de forma segura se não conseguir verificar a autorização.

### Implantação — não mesclar antes de validar
O projeto Supabase retornou hibernação/timeout em 16/12/2026. Esta revisão foi feita a partir do esquema versionado, não do banco em produção. Antes de publicar:
1. Reativar o acesso ao projeto Supabase; conferir tabelas, colunas, chaves, políticas existentes e logs, e fazer backup. Não utilizar dados reais em ambiente de teste.
2. Confirmar os UUIDs dos profissionais ativos com a administração. Revisar `sql/03_autorizacao_profissional.sql`; a migração exige pelo menos uma autorização explicitamente inserida e aborta se a lista estiver vazia. A migração não foi executada nesta revisão. Confirmar que usuários não aprovados e anônimos não acessam nenhuma informação.
3. Conferir duplicidades CNS existentes, revisar `sql/04_cartao_sus_unico.sql` e aplicar somente se não houver conflito. Nenhuma ficha ou paciente é apagado pelas propostas.
4. Validar cadastro, novo atendimento, recuperação, edição por profissional, impressão em A4 com duas fichas e exportações CSV em ambiente de teste com registros sintéticos. O cadastro clínico e documentos devem ser validados pelo responsável do ambulatório antes do uso real.
5. Confirmar autorização de uso institucional da foto e da marca fornecidas. O símbolo geométrico azul é uma identidade visual provisória, não um logotipo oficial do HGV.
6. Só então publicar no GitHub Pages e testar com as contas autorizadas.

### Testes
`node tests/servicos.test.cjs` — suíte mockada, sem rede, sem banco real: cadastro, pesquisa, duplicidade, histórico, preservação e relatório CSV.
`node --check js/*.js` — execute individualmente para cada arquivo.
`node tests/painel.test.cjs` — teste E2E com Playwright e Chromium instalados; permite `CHROMIUM_PATH` e `TEST_ARTIFACTS`. Não depende do Supabase real: a biblioteca é interceptada e substituída por um mock. Não publicar o mock como parte do runtime. A execução E2E desta revisão foi bloqueada pela ausência do binário Chromium no ambiente.
