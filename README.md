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
