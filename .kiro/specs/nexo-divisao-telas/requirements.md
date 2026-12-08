# Requirements Document

## Introduction

Esta spec divide telas do Nexo que hoje acumulam mais de uma responsabilidade, seguindo o princípio "uma coisa por tela, sem perder dados nem funcionalidade". Cobre os itens SPEC-09 a SPEC-15: Catálogo e Desafios, Alertas do diretor, Correções pendentes do professor, Diário de Classe, Meu progresso do aluno, Chat em telas pequenas e remoção do `inscricoes-wrapper`.

Código de referência: `C:\nexo-angular-31` (branch `31`), Angular 21 sem zone.js e backend Spring Boot. Toda rota antiga continua respondendo por redirect, e todo acesso é protegido por perfil no Angular (`roleGuard`) e no backend (`@PreAuthorize`).

### Dependências de outras specs

Esta spec é implementada DEPOIS de:

- `nexo-diretor-visual` (bloco D): identidade visual do diretor.
- `nexo-reducao-repeticao` (bloco A): um componente de menu único por perfil, chat unificado, configurações, perfil e logs unificados.

O design assume o menu unificado e o chat unificado. No código de referência (branch `31`) ainda existem `menu`, `menu-admin`, `menu-diretor` e `menu-professor` separados e um `chat` único em `chat/chat.ts`. Se o bloco A não estiver aplicado quando esta spec começar, a implementação deve parar e avisar.

### Divergências encontradas no código

Conferidas em `C:\nexo-angular-31` antes de escrever os requisitos:

- **SPEC-09**: o Catálogo (`catalogo/catalogo.ts`) tem de fato duas abas, `conteudos` e `desafios`, controladas por um signal `aba`, sem rota própria. Os desafios NÃO têm reordenação hoje: só há `publicarDesafio` (`PATCH /api/admin/catalogo/desafios/{id}/publicado`) e listagem (`GET /api/admin/catalogo/desafios`). A reordenação (`PATCH .../materias/{id}/ordem`) existe só para conteúdos. Esta spec não cria reordenação de desafios.
- **SPEC-10**: "Alertas Críticos" existe em `diretor-dashboard.html` (linha 80), calculado no cliente pelo computed `alertas` a partir de risco de evasão, frequência baixa, correções pendentes dos docentes e cadastros pendentes. Não há endpoint de alertas no backend; os dados vêm de `GET /api/diretor/dashboard`. A rota `/alertas` não existe. O item "Cadastros Pendentes" depende da configuração `notificacoes.novosCadastrosPendentes`.
- **SPEC-11**: o painel do professor (`dashboard-professor`) mostra "Correções Pendentes" só como um número (`correcoesPendentes`), sem lista. A tela Avaliações (`avaliacoes`) tem a aba "Fila de Correção" com a lista (`GET /api/avaliacoes/fila-correcao`, `hasAnyRole('PROFESSOR','DIRETOR')`). O botão "Corrigir" da fila NÃO tem ação associada (`avaliacoes.html`, linha 95): não existe tela nem endpoint para corrigir entregas. A nova tela é, portanto, SOMENTE A LISTA. Corrigir entregas fica fora de escopo.
- **SPEC-12**: o Diário (`diario-classe-professor`) junta Frequência e Conteúdo ministrado na mesma tela, com os mesmos filtros. Os campos `disciplinaSelecionada` (lista fixa "História, Matemática, Português") e `horarioAula` não são enviados ao backend; só `titulo`, `descricao`, `observacoes` e `data` vão em `registrarConteudo`. O CSV exporta só a frequência. `GET/POST /api/turmas/{id}/frequencia` aceitam professor e diretor; `POST /api/turmas/{id}/conteudos` aceita só professor.
- **SPEC-13**: o painel do aluno (`dashboards`) mostra "Atividades Recentes" com `progresso` por atividade, não por matéria. O progresso por matéria já existe na tela `materias` (e em `GET /api/aluno/materias`, DTO `MateriaProgressoDTO` com `totalConteudos`, `conteudosConcluidos`, `percentual`). Não há tela "Meu progresso". Nenhum dado novo é necessário no backend.
- **SPEC-14**: o `chat` mostra lista e conversa lado a lado (`col-lg-4` + painel) e seleciona automaticamente o primeiro contato (ou o de `?com=`) ao carregar. Abaixo de `lg` (992 px) as duas colunas empilham, sem navegação entre elas. O auto-select precisa deixar de abrir conversa em telas até 768 px.
- **SPEC-15**: `inscricoes-wrapper` serve as rotas `/materias` (guard `aluno`) e `/inscricoes` (apenas `authGuard`). Em `/inscricoes`, aluno e professor recebem hoje a tela de Matérias, sem bloqueio. O backend de inscrições já exige `DIRETOR` ou `ADMIN`.
- **Menus**: no estado atual, as listas de links estão duplicadas em quatro componentes de menu. Esta spec edita o menu unificado do bloco A.

## Glossary

- **Nexo**: sistema web de gestão acadêmica (Angular 21 sem zone.js + Spring Boot).
- **Frontend**: aplicação Angular em `nexo/`.
- **Backend**: aplicação Spring Boot em `backend/`.
- **Menu_Unificado**: componente de menu único por perfil criado pelo bloco A.
- **Chat_Unificado**: componente de chat único criado pelo bloco A, rota `/mensagens`.
- **Catalogo_Conteudos**: tela `/catalogo`, que passa a listar somente conteúdos por matéria.
- **Catalogo_Desafios**: nova tela `/catalogo/desafios`, com os desafios do catálogo.
- **Tela_Alertas**: nova tela `/alertas` do diretor.
- **Painel_Diretor**: tela `/diretor-dashboards`.
- **Tela_Correcoes**: nova tela `/correcoes-pendentes` do professor.
- **Painel_Professor**: tela `/professor-dashboard`.
- **Tela_Frequencia**: nova tela `/diario-classe/frequencia`.
- **Tela_Conteudo_Ministrado**: nova tela `/diario-classe/conteudo`.
- **Tela_Meu_Progresso**: nova tela `/meu-progresso` do aluno.
- **Painel_Aluno**: tela `/dashboards` quando o perfil é aluno.
- **Tela_Materias**: tela `/materias` do aluno (componente `Materias`).
- **Tela_Inscricoes**: tela `/inscricoes` de diretor e admin (componente `Inscricoes`).
- **Roteador**: configuração de rotas em `nexo/src/app/app.routes.ts`.
- **Guard_Perfil**: `authGuard` mais `roleGuard(...)` do Frontend.
- **Politica_Backend**: regras `@PreAuthorize` e `SecurityConfig` do Backend.
- **Viewport_Estreita**: janela com largura de até 768 px.
- **Verificador_Chrome**: script Node que controla o Chrome sem interface via CDP (WebSocket nativo do Node).
- **Documentacao_Projeto**: arquivo `DOCUMENTACAO-PROJETO-APLICADO.md` na raiz do repositório.

## Requirements

### Requirement 1: SPEC-09 - Catálogo só com Conteúdos e Desafios em tela própria

**User Story:** Como diretor ou administrador, quero que Desafios tenha tela própria e o Catálogo mostre só Conteúdos, para fazer uma coisa por tela.

#### Acceptance Criteria

1. WHEN um diretor ou administrador abre `/catalogo`, THE Catalogo_Conteudos SHALL exibir somente a lista de matérias e os conteúdos da matéria selecionada, sem abas.
2. THE Catalogo_Conteudos SHALL manter a publicação e a despublicação de conteúdo e a reordenação de conteúdos por matéria com o mesmo comportamento anterior.
3. WHEN um diretor ou administrador abre `/catalogo/desafios`, THE Catalogo_Desafios SHALL exibir a lista de desafios com título e estado de publicação, obtida de `GET /api/admin/catalogo/desafios`.
4. WHEN o usuário aciona a publicação de um desafio na Catalogo_Desafios, THE Catalogo_Desafios SHALL chamar `PATCH /api/admin/catalogo/desafios/{id}/publicado` e atualizar a linha na tela com a resposta.
5. THE Catalogo_Desafios SHALL NOT oferecer reordenação de desafios, porque o código de referência não possui essa funcionalidade.
6. THE Catalogo_Conteudos SHALL exibir um link para `/catalogo/desafios`, e THE Catalogo_Desafios SHALL exibir um link para `/catalogo`.
7. WHEN um usuário com perfil diferente de diretor e admin acessa `/catalogo` ou `/catalogo/desafios`, THE Roteador SHALL bloquear o acesso por Guard_Perfil.
8. IF o carregamento dos desafios falha, THEN THE Catalogo_Desafios SHALL exibir a mensagem "Não foi possível carregar os desafios." e um botão para tentar de novo.
9. THE Menu_Unificado SHALL manter o item "Catálogo" para diretor e admin e SHALL NOT criar item de menu separado para Desafios do catálogo.

### Requirement 2: SPEC-10 - Alertas do diretor em tela própria

**User Story:** Como diretor, quero uma tela só de alertas, para tratar problemas sem poluir o painel.

#### Acceptance Criteria

1. WHEN o diretor abre `/alertas`, THE Tela_Alertas SHALL exibir todos os alertas hoje exibidos em "Alertas Críticos": Cadastros Pendentes, Risco de Evasão, Correções Pendentes e Baixa Frequência, com título, descrição, tempo e nível.
2. THE Tela_Alertas SHALL calcular os alertas com as mesmas regras do Painel_Diretor atual, incluindo a exibição do alerta de Cadastros Pendentes somente quando a configuração `notificacoes.novosCadastrosPendentes` estiver ligada.
3. WHEN o Painel_Diretor é aberto, THE Painel_Diretor SHALL exibir um resumo com a contagem de alertas e um link para `/alertas`, e SHALL NOT exibir a lista completa de alertas.
4. WHEN não há alertas, THE Tela_Alertas SHALL exibir "Nenhum alerta crítico no momento." e THE Painel_Diretor SHALL exibir a contagem zero.
5. THE Tela_Alertas e THE Painel_Diretor SHALL obter a lista de alertas da mesma função compartilhada, para que a contagem do painel seja igual ao número de itens da tela.
6. WHEN um usuário com perfil diferente de diretor acessa `/alertas`, THE Roteador SHALL bloquear o acesso por Guard_Perfil.
7. THE Backend SHALL continuar restringindo `GET /api/diretor/dashboard`, `GET /api/evasao/risco` e `GET /api/monitoramento/professores` ao perfil DIRETOR.
8. IF o carregamento dos dados falha, THEN THE Tela_Alertas SHALL exibir mensagem de erro e um botão para tentar de novo.
9. THE Menu_Unificado SHALL oferecer o item "Alertas" para o diretor.

### Requirement 3: SPEC-11 - Correções pendentes do professor em tela própria

**User Story:** Como professor, quero uma tela só de correções pendentes, para saber o que falta corrigir sem abrir a gestão de avaliações.

#### Acceptance Criteria

1. WHEN o professor abre `/correcoes-pendentes`, THE Tela_Correcoes SHALL exibir a lista de `GET /api/avaliacoes/fila-correcao` com avaliação, turma, data e número de pendentes, e o total de pendências como contador.
2. THE Tela_Correcoes SHALL ser somente leitura, porque o código de referência não tem tela nem endpoint para corrigir entregas.
3. THE Tela_Correcoes SHALL NOT exibir o botão "Corrigir" sem ação.
4. WHEN o Painel_Professor é aberto, THE Painel_Professor SHALL exibir o card "Correções Pendentes" com o contador e um link para `/correcoes-pendentes`.
5. WHEN a tela Avaliações é aberta, THE Avaliacoes SHALL exibir o contador de pendentes e um link para `/correcoes-pendentes` no lugar da aba "Fila de Correção".
6. THE Avaliacoes SHALL manter as abas e funções restantes (ativas, banco de questões, criação) sem perda de dados.
7. WHEN não há pendências, THE Tela_Correcoes SHALL exibir "Nenhuma avaliação aguardando correção.".
8. WHEN um usuário com perfil diferente de professor acessa `/correcoes-pendentes`, THE Roteador SHALL bloquear o acesso por Guard_Perfil.
9. THE Backend SHALL manter `GET /api/avaliacoes/fila-correcao` restrito a professor e diretor.
10. THE Menu_Unificado SHALL oferecer o item "Correções" para o professor.

### Requirement 4: SPEC-12 - Diário de Classe em duas telas

**User Story:** Como professor, quero Frequência e Conteúdo ministrado em telas separadas, para registrar cada coisa sem rolar uma tela longa.

#### Acceptance Criteria

1. WHEN o professor abre `/diario-classe/frequencia`, THE Tela_Frequencia SHALL exibir filtros de turma e data, os totais (total, presentes, ausentes, taxa), a chamada com marcação individual, "Marcar Todos Presentes", "Salvar Frequência" e "Exportar Diário" (CSV da chamada).
2. WHEN o professor abre `/diario-classe/conteudo`, THE Tela_Conteudo_Ministrado SHALL exibir o filtro de turma, o formulário (título, descrição, observações, data) e o histórico de aulas da turma.
3. WHEN o professor registra um conteúdo com título e descrição preenchidos, THE Tela_Conteudo_Ministrado SHALL chamar `POST /api/turmas/{turmaId}/conteudos` com título, descrição, observações e data, e SHALL adicionar o item ao topo do histórico.
4. IF o título ou a descrição estiver vazio ao registrar, THEN THE Tela_Conteudo_Ministrado SHALL exibir a mensagem de campo obrigatório e SHALL NOT chamar o Backend.
5. THE Tela_Frequencia e THE Tela_Conteudo_Ministrado SHALL manter o comportamento atual de salvar frequência (`POST /api/turmas/{turmaId}/frequencia`) e de listar o histórico (`GET /api/turmas/{turmaId}/conteudos`).
6. THE Tela_Frequencia e THE Tela_Conteudo_Ministrado SHALL remover os campos "Disciplina" e "Horário", porque o código de referência não os envia ao Backend.
7. WHEN o professor acessa `/diario-classe-professor`, THE Roteador SHALL redirecionar para `/diario-classe/frequencia`.
8. THE Menu_Unificado SHALL oferecer dois itens para o professor, "Frequência" e "Conteúdo ministrado", no lugar do item único "Diário de Classe".
9. WHEN um usuário com perfil diferente de professor acessa as rotas do diário, THE Roteador SHALL bloquear o acesso por Guard_Perfil.
10. THE Backend SHALL manter `POST /api/turmas/{turmaId}/conteudos` restrito ao perfil PROFESSOR.
11. WHILE uma chamada ao Backend está em andamento na Tela_Frequencia ou na Tela_Conteudo_Ministrado, THE tela SHALL exibir o botão de envio desabilitado, usando signal para o estado.

### Requirement 5: SPEC-13 - Tela "Meu progresso" do aluno

**User Story:** Como aluno, quero ver meu progresso por matéria numa tela própria, para acompanhar o estudo sem encher o painel.

#### Acceptance Criteria

1. WHEN o aluno abre `/meu-progresso`, THE Tela_Meu_Progresso SHALL exibir, para cada matéria de `GET /api/aluno/materias`, o nome, `conteudosConcluidos` de `totalConteudos` e `percentual` em barra de progresso.
2. THE Tela_Meu_Progresso SHALL exibir o progresso médio geral calculado a partir das mesmas matérias.
3. WHEN o Painel_Aluno é aberto, THE Painel_Aluno SHALL exibir um resumo do progresso geral e um link para `/meu-progresso`.
4. THE Painel_Aluno SHALL manter "Atividades Recentes", XP, ofensiva, ranking e tarefas do dia sem alteração.
5. THE Tela_Meu_Progresso SHALL oferecer em cada matéria um link para `/disciplina/{id}`.
6. IF o aluno não tem matérias, THEN THE Tela_Meu_Progresso SHALL exibir "Nenhuma matéria disponível para a sua etapa.".
7. IF o carregamento falha, THEN THE Tela_Meu_Progresso SHALL exibir mensagem de erro e um botão para tentar de novo.
8. WHEN um usuário com perfil diferente de aluno acessa `/meu-progresso`, THE Roteador SHALL bloquear o acesso por Guard_Perfil.
9. THE Menu_Unificado SHALL oferecer o item "Meu progresso" para o aluno.
10. THE Backend SHALL manter `/api/aluno/**` restrito ao perfil ALUNO, sem criar endpoint novo.

### Requirement 6: SPEC-14 - Chat em telas separadas na Viewport_Estreita

**User Story:** Como usuário de celular, quero ver a lista de contatos e a conversa em telas separadas, para ler e escrever sem espremer duas colunas.

#### Acceptance Criteria

1. WHILE a largura da janela é de até 768 px, THE Chat_Unificado SHALL exibir somente a lista de contatos quando nenhuma conversa está aberta.
2. WHEN o usuário toca em um contato na Viewport_Estreita, THE Chat_Unificado SHALL exibir somente a conversa, com um botão "Voltar" no cabeçalho.
3. WHEN o usuário aciona "Voltar" na Viewport_Estreita, THE Chat_Unificado SHALL voltar à lista de contatos sem perder as mensagens já carregadas das demais conversas.
4. WHILE a largura da janela é maior que 768 px, THE Chat_Unificado SHALL manter o layout atual de lista e conversa lado a lado, sem botão "Voltar".
5. WHEN a página abre na Viewport_Estreita sem o parâmetro `?com=`, THE Chat_Unificado SHALL NOT abrir conversa automaticamente.
6. WHEN a página abre com `?com=<id>` válido, THE Chat_Unificado SHALL abrir a conversa com esse contato em qualquer largura.
7. WHEN a página abre na largura maior que 768 px sem `?com=`, THE Chat_Unificado SHALL selecionar o primeiro contato, como hoje.
8. WHEN a janela é redimensionada entre as duas faixas, THE Chat_Unificado SHALL manter o contato selecionado e SHALL reavaliar qual painel exibir.
9. THE Chat_Unificado SHALL manter envio de texto, anexos, gravação de áudio, apagar, ocultar e o status de conexão, nas duas faixas de largura.
10. THE Chat_Unificado SHALL guardar o estado da faixa de largura e da visão ativa em signals, porque o Angular roda sem zone.js.

### Requirement 7: SPEC-15 - Remover `inscricoes-wrapper` e rotear por perfil

**User Story:** Como mantenedor, quero rotas diretas por perfil, para eliminar o componente intermediário que escolhe a tela por if.

#### Acceptance Criteria

1. THE Roteador SHALL carregar `Materias` diretamente em `/materias` com Guard_Perfil de aluno.
2. THE Roteador SHALL carregar `Inscricoes` diretamente em `/inscricoes` com Guard_Perfil de diretor e admin.
3. WHEN um aluno acessa `/inscricoes`, THE Roteador SHALL redirecionar para `/materias`.
4. WHEN um professor acessa `/inscricoes`, THE Roteador SHALL redirecionar para o painel do professor.
5. WHEN um diretor ou admin acessa `/materias`, THE Roteador SHALL redirecionar para `/inscricoes`.
6. WHEN um professor acessa `/materias`, THE Roteador SHALL redirecionar para o painel do professor.
7. THE Frontend SHALL remover a pasta `nexo/src/app/inscricoes-wrapper/` e todas as referências a ela.
8. THE Roteador SHALL manter o redirect `/matriculas` para `/inscricoes`.
9. THE Backend SHALL manter `/api/inscricoes/**` restrito a DIRETOR e ADMIN.

### Requirement 8: Rotas antigas, guards e menus

**User Story:** Como usuário com links salvos, quero que endereços antigos continuem funcionando, para não cair em página de erro.

#### Acceptance Criteria

1. THE Roteador SHALL registrar todas as rotas novas (`/catalogo/desafios`, `/alertas`, `/correcoes-pendentes`, `/diario-classe/frequencia`, `/diario-classe/conteudo`, `/meu-progresso`) com `canActivate: [authGuard, roleGuard(...)]` e `loadComponent`.
2. THE Roteador SHALL manter `/diario-classe-professor` como redirect para `/diario-classe/frequencia`.
3. WHEN um usuário sem sessão acessa qualquer rota nova, THE Roteador SHALL redirecionar para `/login`.
4. WHEN um usuário autenticado sem o perfil exigido acessa rota nova, THE Roteador SHALL redirecionar para o painel do seu próprio perfil.
5. THE Menu_Unificado SHALL listar apenas links de rotas existentes, e nenhum link SHALL apontar para rota removida.
6. THE Frontend SHALL tratar todo estado que muda após chamada assíncrona nas telas novas e alteradas como signal.

### Requirement 9: Requisitos não funcionais

**User Story:** Como mantenedor, quero builds e testes verdes e documentação atualizada, para entregar cada item com segurança.

#### Acceptance Criteria

1. WHEN cada SPEC é concluída, THE Frontend SHALL compilar com `npm run build` em `nexo/` sem erros e sem estourar os budgets do `angular.json`.
2. WHEN cada SPEC é concluída, THE Frontend SHALL passar em `npm run test:ci` em `nexo/`.
3. WHEN cada SPEC que altera o Backend ou suas regras de acesso é concluída, THE Backend SHALL passar em `mvnw test` em `backend/`.
4. WHEN a última SPEC é concluída, THE Documentacao_Projeto SHALL descrever as rotas novas, os redirects, a remoção do `inscricoes-wrapper`, o comportamento do chat na Viewport_Estreita e a matriz de acesso por perfil atualizada.
5. THE Frontend SHALL ter testes unitários para os Guard_Perfil e redirects novos, para o cálculo compartilhado de alertas e para a seleção de painel do chat por largura.
6. THE Backend SHALL ter testes em `AutorizacaoTest` (ou classe equivalente) confirmando que os endpoints usados pelas telas novas negam acesso aos perfis não autorizados.
7. THE Frontend SHALL NOT introduzir dependência nova de produção.

### Requirement 10: Verificação no navegador

**User Story:** Como revisor, quero evidência visual de cada SPEC, para confirmar o resultado sem rodar tudo manualmente.

#### Acceptance Criteria

1. WHEN uma SPEC termina, THE Verificador_Chrome SHALL abrir o Chrome sem interface em `C:\Program Files\Google\Chrome\Application\chrome.exe` e conduzi-lo via CDP por WebSocket nativo do Node.
2. THE Verificador_Chrome SHALL fazer login com o perfil da SPEC, abrir cada rota nova e cada redirect e conferir a URL final e o conteúdo principal.
3. THE Verificador_Chrome SHALL salvar capturas de tela em `C:\Users\olafe\Documents\nexo-31-evidencias\`.
4. WHERE a SPEC envolve layout móvel (SPEC-14), THE Verificador_Chrome SHALL emular 390 px de largura e capturar lista, conversa e a volta à lista.
5. WHEN o Verificador_Chrome acessa uma rota com perfil não autorizado, THE Verificador_Chrome SHALL confirmar o redirect para o painel do perfil.

### Requirement 11: Controle de versão

**User Story:** Como mantenedor, quero um commit por SPEC, para revisar e reverter por item.

#### Acceptance Criteria

1. WHEN uma SPEC termina com build, testes e verificação aprovados, THE implementador SHALL criar um commit na branch `31`.
2. THE implementador SHALL escrever a mensagem no formato `PREFIXO: descrição em português`.
3. THE implementador SHALL adicionar ao commit apenas os arquivos da SPEC em curso.

## Fora de escopo

- Reordenação de desafios (não existe no código de referência).
- Corrigir entregas de avaliações (não existe tela nem endpoint); a Tela_Correcoes é somente leitura.
- Novos endpoints de alertas no Backend; os alertas continuam calculados no cliente.
- Persistir "Disciplina" e "Horário" do diário.
- Mudanças visuais da identidade do diretor (spec `nexo-diretor-visual`).
- Unificação de menus, chat, configurações, perfil e logs (spec `nexo-reducao-repeticao`).
- Mudanças de modelo de dados ou migrações de banco.
- Chat: novos recursos, e alterações de comportamento em largura acima de 768 px.
- Mudanças na tela de detalhe da disciplina (`/disciplina/:id`).

## Verificação

- `npm run build` e `npm run test:ci` em `C:\nexo-angular\nexo` ao fim de cada SPEC.
- `mvnw test` em `C:\nexo-angular\backend` nas SPECs que tocam o Backend (testes de autorização) e ao fim da última SPEC.
- Verificador_Chrome por SPEC, com capturas em `C:\Users\olafe\Documents\nexo-31-evidencias\`.
- Conferência manual do `git status` antes de cada commit.
