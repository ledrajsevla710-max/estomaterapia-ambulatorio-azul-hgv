# Acompanhamento no Curativo Azul

## Validação antes da publicação

1. Em uma base de homologação com dados fictícios e migrações até a 16, confirme os gatilhos de atualização de `updated_at` da migração 02. Aplique `sql/17_seguimento.sql` uma vez. A migração adiciona duas colunas opcionais, um índice e duas consultas com as permissões de quem as executa. Não preenche registros antigos.
2. Execute `tests/seguimento-db.sql` nessa base isolada, sem outras fichas em janeiro de 2099. O teste termina com rollback. Confira os perfis de enfermeiro, técnico e enfermeiro administrador e simule a retirada de acesso.
3. Na raiz, rode `node tests/servicos.test.cjs` e `node --test tests/impressao-colorida.test.cjs tests/seguimento.test.cjs`. Com Playwright e Chromium instalados, execute também `node tests/painel.test.cjs`.
4. Em duas abas autenticadas, abra o mesmo cadastro. Salve uma edição na primeira e confira a recusa na segunda. Repita para histórico e curativo. A proteção vale para as edições feitas pelo painel de enfermagem atualizado. Recarregue abas antigas após publicar.
5. Na ficha de curativo, agende um retorno e abra o catálogo para consultar a agenda. Registre uma avaliação posterior e confira a substituição da data. Verifique alta e readmissão, inclusive a separação de ciclos. Confirme a impressão das duas fichas em A4.
6. Valide os totais e o CSV com dados fictícios antes de aplicar a migração no ambiente de uso. Se necessário, reverta a interface à versão anterior mantendo as colunas e os dados. Sem a migração, agenda e campos novos ficam ocultos e a consulta de indicadores fica indisponível.

## Uso e limites

- Em Histórico de atendimentos, abra Linha do tempo e evolução das feridas. Compare comprimento, largura e profundidade em cm. As barras são relativas à maior medida de cada grupo. Número e local podem mudar entre avaliações. Confirme a correspondência da lesão.
- O botão Guardar rascunho mantém uma cópia por tipo de ficha na memória da aba. Restaurar exige o mesmo paciente, ciclo, ficha e versão. O conteúdo é perdido ao recarregar ou sair. Salve a ficha para registrar o atendimento.
- A agenda usa a avaliação de curativo mais recente do ciclo ativo, ordenada por data e, em caso de empate, pela criação e pelo identificador. Uma nova avaliação sem data de retorno retira o agendamento anterior.
- Indicadores mensais exige enfermagem aprovada e função administrativa. O total em acompanhamento é atual. Município usa o cadastro atual. A produção conta fichas, inclusive histórico e curativo realizados no mesmo dia. Materiais continuam em Materiais e planilhas.
- A proporção de reincidência usa readmissões como denominador. O tempo médio vai do primeiro curativo do ciclo à primeira confirmação explícita de cicatrização completa. Ciclos sem confirmação ficam fora da média.
- O CSV mensal contém apenas mês, número de pacientes distintos e total de fichas. O mínimo de dez pacientes é uma escolha de implementação. Não garante anonimato. Avalie a possibilidade de identificação por cruzamento de dados antes de compartilhar.
