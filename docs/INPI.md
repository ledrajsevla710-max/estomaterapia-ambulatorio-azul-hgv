# Dossiê técnico para registro de programa de computador — minuta

**Projeto:** Curativo Azul — Ambulatório Azul HGV  
**Título de trabalho:** Curativo Azul — Sistema de Gestão de Estomaterapia e Curativos (nome de trabalho, sem registro de marca confirmado)  
**Versão de trabalho:** 2.1 (proposta, a fixar no commit escolhido para depósito)  
**Data da revisão:** 16/12/2026  
**Suporte técnico:** jardelalves@id.uff.br

## 1. Ficha de identificação a confirmar
- Titular dos direitos patrimoniais: [confirmar pessoa física ou jurídica, inclusive eventual vínculo de trabalho ou instituição].
- Autor(es)/contribuinte(s): [preencher nomes, contribuições e documentação de titularidade; distinguir contribuições humanas e ferramentas utilizadas].
- Data de criação e de publicação: [confirmar com histórico Git e documentação].
- Linguagens: HTML, CSS, JavaScript, SQL/PostgreSQL.
- Área funcional: gestão de atendimento ambulatorial, registro de enfermagem, relatórios de consumo.
- Código-base: https://github.com/ledrajsevla710-max/estomaterapia-ambulatorio-azul-hgv
- Versão/commit do depósito: [fixar após homologação].
- Não declarar propriedade exclusiva sobre marcas do HGV, SESAPI, logotipos, fotos de terceiros, bibliotecas e serviços externos. Confirmar autorizações e titularidade com a instituição.

## 2. Memorial descritivo
O programa implementa um fluxo web de identificação de profissionais e pacientes, manutenção de histórico de enfermagem e ficha de avaliação/faturamento de curativos, consulta de atendimentos, impressão A4 com campos preenchidos e assinatura, e exportação tabular do consumo registrado. A arquitetura utiliza frontend estático, autenticação e PostgreSQL/Supabase; regras de acesso no banco controlam quais contas podem consultar ou gravar dados. A administração verifica solicitações e decide aprovar, rejeitar ou suspender profissionais, registrando decisões. O relatório agrega materiais e coberturas informados em fichas salvas, sem equivaler a controle de estoque ou faturamento oficial do SUS.

O software não prescreve tratamentos, não substitui avaliação profissional, e não está integrado ao gov.br, RNDS ou Passo Seguro nesta versão. A integração futura tem especificação própria.

## 3. Material técnico a preservar
- Fontes do frontend, serviços, SQL, testes e documentos próprios, na versão selecionada.
- Manifesto dos arquivos, commit, versão e data.
- Evidências de testes exclusivamente sintéticos e descrição de requisitos.
- Inventário das dependências: SDK Supabase JS, plataforma Supabase/PostgreSQL e hospedagem GitHub Pages; identificar licenças e não incluir direitos de terceiros como próprios.
- Não incluir pacientes, fichas reais, banco exportado, senhas, tokens, chaves privadas, certificados, documentos pessoais ou assinaturas. Rever também imagens/marcas e direitos de uso.

## 4. Congelamento e resumo digital
Depois de confirmar autor/titular e validar a versão, clonar o repositório, conferir o commit e executar `python3 tools/gerar_dossie.py --commit <SHA>` no repositório. O script gera um ZIP técnico restrito a código e documentação, manifesto SHA-256 e resumo SHA-256 do ZIP. Há exclusão de imagens, configuração do ambiente real e arquivos não selecionados. Conferir manualmente o pacote antes de utilizá-lo. Guardar o arquivo exato, sem recomprimir ou modificar; o hash corresponde aos bytes desse ZIP. Conservar backups protegidos e a referência Git.

## 5. Procedimento oficial (não efetuado)
Consultar as instruções e tabela vigente no INPI. Em geral, o pedido eletrônico de registro de programa de computador inclui identificação do titular/autor, resumo digital hash e algoritmo, recolhimento da GRU e Declaração de Veracidade digitalmente assinada (e procuração, se cabível). Confirmar forma de assinatura qualificada ICP-Brasil exigida. Usar o formulário e documentos oficiais; esta minuta não substitui a declaração oficial e não afirma que existe registro concedido. Nenhuma taxa, protocolo ou assinatura foi efetuado.

Fontes oficiais consultadas:
- [INPI — Guia básico](https://www.gov.br/inpi/pt-br/servicos/programas-de-computador/guia-basico/guia-basico)
- [INPI — Perguntas frequentes](https://www.gov.br/inpi/pt-br/acesso-a-informacao/perguntas-frequentes/programas-de-computador)
- [Serviço de registro de programa de computador](https://www.gov.br/pt-br/servicos/solicitar-o-registro-de-programa-de-computador)

Registro do código e registro de marca são procedimentos distintos. Não confundir o título do software com autorização para uso de nome e identidade visual de órgão público.
