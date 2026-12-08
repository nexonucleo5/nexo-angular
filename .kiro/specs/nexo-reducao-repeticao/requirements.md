# Requirements Document

## Introduction

Esta spec reduz a repetição de código e o peso do front-end do NEXO (Angular 21 sem zone.js, backend Spring Boot) sem remover funcionalidade de nenhum perfil. São oito itens, SPEC-01 a SPEC-08, mais requisitos não funcionais comuns (Requirement 9).

Código de referência: `C:\nexo-angular-31`, branch `31` (HEAD `7be90bd`, merge da f30 na develop). Todos os caminhos abaixo são relativos a `nexo/src/app/`, salvo indicação.

**Pré-requisito de ordem:** a spec `nexo-diretor-visual` (bloco D) é implementada ANTES desta. Ela alinha o visual do menu do Diretor ao do Professor (cores por `--nx-brand`/`--nx-brand-deep`, raio 14 px, fonte 17 px, ícone 22 px). O menu unificado do SPEC-02 adota esse visual único como base e não reintroduz o visual antigo do Diretor.

**Regra de estado de tela:** o projeto não usa zone.js. Todo estado de tela que muda depois de uma chamada assíncrona (HTTP, WebSocket, timer, `@defer`) DEVE ser `signal`. Campos comuns mutados em callback não atualizam a tela e já causaram bug.

### Divergências encontradas no código

Cada item foi conferido no código antes de ser escrito. Onde a premissa do pedido não se confirmou, o requisito foi adaptado.

1. **SPEC-01, `dist.zip`: premissa confirmada, escopo reduzido.** Não existe `nexo/dist.zip` na branch 31 e nenhum `.zip` está rastreado (`git ls-files`). O commit `a1e4d43` já o retirou da develop. O `.gitignore` da raiz só tem `/dist`; não há regra para `*.zip`, e `nexo/.gitignore` e `.dockerignore` também não. O CI (`.github/workflows/ci.yml`) não bloqueia arquivos binários. O SPEC-01 vira: impedir a volta (`.gitignore`, `.dockerignore`) e checar no CI.
2. **SPEC-02, menus: confirmado, com dois achados.** Existem quatro componentes de menu lateral (`menu/` do aluno, `menu-professor/`, `menu-diretor/`, `menu-admin/`), escolhidos por `@if` em `app.html`, e os quatro repetem o mesmo esqueleto `aside.sidebar > nav > ul > li > a.sidebar-link` e o mesmo rodapé. Os quatro já usam o sprite `assets/icones/nexo-icons.svg`, não `bi-`. Achados: (a) `menu-admin.ts` reaproveita o SCSS do diretor e `menu/` do aluno tem SCSS próprio; (b) existe a rota `menu-diretor` em `app.routes.ts` (linha 173) que carrega o menu como se fosse uma página, sem uso nos links; (c) seletores `app-menu`, `app-menu-diretor`, `app-menu-professor` e `app-menu-admin` são usados em `styles.scss` (linhas 112 a 155, 356 a 359 e 555 a 558) e em `styles/nexo-tokens.scss` (linhas 114 e 231, incluindo `:has(app-menu-diretor)` no `$nx-escopo`). Esses seletores precisam ser migrados junto.
3. **SPEC-02, `menu-usuario/`: fica fora da unificação.** É o menu do cabeçalho (`<app-menu-usuario>` em `app.html`, linha 66: nome, cargo, foto e troca de tema), igual para todos os perfis e já único. Não é menu lateral.
4. **SPEC-03, chat: o componente e o socket já são únicos.** `chat/chat.ts` (`app-chat`) e `api/chat-socket.service.ts` (`ChatSocketService`, `providedIn: 'root'`, sinais `conectado` e `conectando`) são os únicos do projeto; nenhum outro arquivo abre `WebSocket`. O que repete é outra coisa: `comunicacao/comunicacao.ts` (professor) embute `<app-chat>` na aba "Chat" e ainda carrega `GET /api/mensagens` (`ComunicacaoService.listarConversas`) com um modelo de conversa próprio (`MensagemView`, `mensagemSelecionada`, `textoResposta`, `enviarResposta`) que concorre com o chat em tempo real. Além do chat, `comunicacao/` tem Avisos (publicar e listar), Fila de Dúvidas (responder) e Perfil do Aluno (notas e observações). Estas três abas NÃO podem se perder. O SPEC-03 vira: um só chat (rota `/mensagens`), `/comunicacao` mantém Avisos, Dúvidas e Perfil do Aluno, a aba "Chat" de `/comunicacao` redireciona para `/mensagens`, e o código de conversa legado é removido depois de confirmar que o template não o usa.
5. **SPEC-04, configurações: uma rota, quatro telas.** `/configuracoes` já é uma só rota (`configuracoes/configuracoes.ts`), mas é um `@switch` que renderiza `configuracao-aluno`, `-professor`, `-diretor` ou `-admin`: quatro componentes de 71 a 255 linhas de HTML, cada um com `section-card-title` repetido (aluno 7 seções, professor 6, diretor 4, admin 4) e cada um com seu service e model. O tema já está centralizado: `aplicarTema` e `temaSalvoEscuro` vivem só em `configuracoes/settings-store.ts` (chave `nexo_tema`, atributo `data-theme`), e `app.ts` e `login/login.ts` apenas os chamam. O requisito do tema vira garantir por teste que continua assim.
6. **SPEC-05, perfil: uma rota, três corpos.** `/perfil` é uma rota só (`perfil/perfil.ts`), com cabeçalho comum (`app-foto-perfil`, nome, edição) e corpo por perfil: aluno dentro de `perfil.html`, `app-perfil-professor` e `app-perfil-diretor`. O admin não tem corpo próprio (a conferir em 5.1). `perfil.ts` ainda contém `materiasProgresso` com valores fixos (Biologia 75, Matemática 60…); a tarefa 5.1 confirma se o template usa e, se for dado fictício exibido, registra sem alterar o comportamento. **Achado da 5.1 (confirmado no código e no Chrome):** o template do aluno exibia `materiasProgresso` fixo (Biologia 75, Matemática 60, História 85, Inglês 70) como "Progresso por Matéria", ou seja, dado fictício na tela; o comportamento foi mantido e o limite ficou anotado em `perfil-aluno-bloco.ts` (`shortcut`). O admin não tem corpo próprio: `/perfil` mostra só o cabeçalho (foto, nome, cargo, Editar Perfil, Alterar Senha), e `BLOCOS_POR_PERFIL.admin` é vazio.
7. **SPEC-06, logs: já é uma tela só, mas só do admin.** A rota é `/auditoria` (guard `roleGuard('admin')`). `auditoria/auditoria.ts` tem duas abas, Atividade (trilha, `GET /api/auditoria/eventos`) e Sistema (`logs-sistema/logs-sistema.ts` embutido, `GET /api/auditoria/sistema/logs` e `/resumo`). `logs-sistema` não tem rota própria. No backend, `AuditoriaController` e `LogsSistemaController` têm `@PreAuthorize("hasRole('ADMIN')")`, então hoje o diretor recebe 403, e o comentário em `app.routes.ts` registra isso de propósito. Pedido: "só admin vê nome e IP; diretor não". Isso só faz sentido se o diretor puder abrir os logs sem esses dados. **Decisão desta spec:** o diretor passa a ler a tela de logs com nome e IP omitidos NO SERVIDOR (não só escondidos na tela). Como isso reverte a regra atual de 403, a tarefa 6.1 confirma antes os campos de `EventoAuditoriaDTO` e `LogAplicacaoDTO` e a verificação humana confirma a decisão (ver Verificação). **Decisão humana registrada na execução:** o diretor NÃO ganha acesso; nome e IP são só do admin, como o backend já aplica, e `/logs` é rota só do admin (caminho alternativo da tarefa 6.1: 6.2, 6.3 e a parte do diretor em 6.5 foram puladas).
8. **SPEC-07, Bootstrap e ícones.** `angular.json` carrega `bootstrap.min.css` inteiro e `bootstrap-icons.css` inteiro (fonte de ícones). Há 58 classes `bi-*` distintas em mais de 30 arquivos (HTML, TS e `sobre.scss`), parte delas em dados do TypeScript (`materias/materias.data.ts`, `comunicacao.ts`, `desafios.ts`), então não basta trocar tags no HTML. O sprite `src/assets/icones/nexo-icons.svg` tem 66 símbolos `ic-*`; vários `bi-*` têm equivalente (`bi-fire` → `ic-flame`, `bi-people-fill` → `ic-users`, `bi-graph-up` → `ic-trend`), outros não (por exemplo `bi-dribbble`, `bi-controller`, `bi-easel`, `bi-hdd`, `bi-buildings`, `bi-telephone`, `bi-headset`, `bi-universal-access`), e esses precisam entrar no sprite. Os 832 usos de classes de layout nos HTMLs (`container`, `row`, `col-*`, `d-flex`, `btn`, `card`, `table`, `form-control`, `badge`…) precisam ser medidos para decidir o que sobra do Bootstrap.
9. **SPEC-08, gráficos: quatro telas, todas com import estático.** Usam `BaseChartDirective` com `providers: [provideCharts(withDefaultRegisterables())]` no próprio componente: `diretor-dashboard`, `monitoramento-docente`, `notas-engajamento` e `relatorios-diretor`. Nenhuma outra tela usa Chart.js. As rotas já são `loadComponent`, então o Chart.js não está no bundle inicial; o ganho do SPEC-08 é parar de registrar todos os `registerables` (inclui tipos nunca usados) e de duplicar `provideCharts` em quatro lugares. Os budgets atuais (`initial` 2 MB/5 MB, `anyComponentStyle` 30 kB/100 kB) estão muito acima do uso real e não protegem contra regressão.
10. **Não alteração de código nesta etapa.** Esta spec só descreve a mudança; o código de aplicação não foi alterado.

## Glossary

- **Sistema**: a aplicação NEXO, front-end Angular em `nexo/` e backend Spring Boot em `backend/`.
- **Backend**: a aplicação Spring Boot em `backend/`.
- **CI**: o workflow `.github/workflows/ci.yml`.
- **Perfil**: papel do usuário logado (`RoleCliente`): `aluno`, `professor`, `diretor` ou `admin`.
- **Menu_Lateral**: barra de navegação `aside.sidebar` à esquerda, uma por Perfil.
- **Menu_Unico**: o componente único de Menu_Lateral que substitui `menu/`, `menu-professor/`, `menu-diretor/` e `menu-admin/`.
- **Itens_Do_Menu**: a lista tipada de links (rota, rótulo, ícone) de cada Perfil, na ordem de exibição.
- **Menu_Usuario**: `app-menu-usuario`, menu do cabeçalho com nome, cargo, foto e tema. Fora do Menu_Unico.
- **Chat**: o componente `app-chat` e a rota `/mensagens`.
- **Servico_Socket**: `ChatSocketService`, único cliente WebSocket do Sistema.
- **Central_Comunicacao**: a rota `/comunicacao` do professor, com Avisos, Fila de Dúvidas e Perfil do Aluno.
- **Tela_Configuracoes**: a rota `/configuracoes`.
- **Settings_Store**: `configuracoes/settings-store.ts`, único lugar que aplica e persiste o tema.
- **Tela_Perfil**: a rota `/perfil`.
- **Tela_Logs**: a tela única de logs, na rota `/logs`.
- **Rota_Antiga**: caminho que existia antes desta spec (`/auditoria`, `/menu-diretor`) e que passa a redirecionar.
- **Sprite**: `assets/icones/nexo-icons.svg`, arquivo único de ícones SVG referenciados por `<use href="…#ic-…">`.
- **Icone**: o componente `app-icone`, que recebe o nome do ícone e desenha `<svg><use>` do Sprite.
- **Bootstrap_Enxuto**: o CSS do Bootstrap compilado só com grid, reboot, componentes e utilitários usados.
- **Chunk_Grafico**: o código carregado sob demanda com Chart.js e ng2-charts.
- **Build_Producao**: `npx ng build --configuration production --base-href /` em `nexo/`.
- **Suite_Front**: `npm run test:ci` em `nexo/`.
- **Suite_Back**: `mvnw test` em `backend/`.
- **Evidencias**: capturas e logs em `C:\Users\olafe\Documents\nexo-31-evidencias\`.

## Requirements

### Requirement 1: SPEC-01, impedir a volta de `dist.zip` e de binários de build

**User Story:** Como mantenedor, quero que arquivos de build compactados não entrem no repositório, para que a develop não volte a carregar `dist.zip`.

#### Acceptance Criteria

1. THE Sistema SHALL manter ausente do controle de versão qualquer arquivo `nexo/dist.zip` e qualquer arquivo `*.zip` na raiz de `nexo/`.
2. THE Sistema SHALL listar `dist.zip`, `/nexo/dist.zip` e `/nexo/dist` no `.gitignore` da raiz e `*.zip` e `dist` no `.dockerignore`.
3. WHEN um push ou pull request contiver um arquivo `.zip` rastreado, THE CI SHALL falhar no job `build-frontend` com mensagem que cita o arquivo.
4. WHEN o CI rodar sem arquivos `.zip` rastreados, THE CI SHALL concluir o passo de verificação sem erro.
5. THE Sistema SHALL manter o Build_Producao e a Suite_Front passando após a mudança.

### Requirement 2: SPEC-02, um componente de Menu_Lateral por perfil

**User Story:** Como mantenedor, quero um só componente de menu lateral que desenhe os links de cada perfil a partir de uma lista, para que mudar o visual ou a posição de um item seja uma edição só.

#### Acceptance Criteria

1. THE Menu_Unico SHALL receber o Perfil como entrada e desenhar `aside.sidebar` com um `a.sidebar-link` por entrada de Itens_Do_Menu do Perfil, na ordem da lista, seguido do rodapé `© 2026 NEXO · V. 1.0`.
2. THE Sistema SHALL definir Itens_Do_Menu em um único arquivo TypeScript tipado, com rota, rótulo e nome de ícone do Sprite por item.
3. THE Menu_Unico SHALL exibir, para cada Perfil, os mesmos links, rótulos, ícones e ordem que os quatro menus atuais exibem, com as exceções dos critérios 4, 5 e 6.
4. WHERE o Perfil for `professor`, THE Menu_Unico SHALL exibir o link "Chat" para `/mensagens` imediatamente depois de "Comunicação" (decorrência do Requirement 3).
5. WHERE o Perfil for `diretor` ou `admin`, THE Menu_Unico SHALL exibir o link "Logs" para `/logs` como último item (decorrência do Requirement 6).
6. THE Menu_Unico SHALL usar o visual de menu do Professor já alinhado pela spec `nexo-diretor-visual` (cor `--nx-brand`, raio `--nx-radius-card`, fonte 17 px, ícone 22 px) para todos os Perfis, em um único SCSS.
7. WHEN o usuário navegar até a rota de um item, THE Menu_Unico SHALL marcar esse item com a classe `active` via `routerLinkActive`.
8. THE Sistema SHALL migrar todos os seletores `app-menu-diretor`, `app-menu-professor` e `app-menu-admin` de `styles.scss` e `styles/nexo-tokens.scss` para o seletor do Menu_Unico, preservando o comportamento de abrir e fechar a barra, o recuo do conteúdo, o `$nx-escopo` e a regra própria do admin.
9. THE Sistema SHALL remover os diretórios `menu-professor/`, `menu-diretor/` e `menu-admin/`, e substituir `menu/` pelo Menu_Unico.
10. WHEN um usuário abrir a Rota_Antiga `/menu-diretor`, THE Sistema SHALL redirecionar para `/diretor-dashboards`.
11. THE Sistema SHALL manter o Menu_Usuario inalterado e fora do Menu_Unico.
12. THE Sistema SHALL manter o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança.

### Requirement 3: SPEC-03, um só chat e um só serviço de socket

**User Story:** Como professor, quero conversar pelo mesmo chat que aluno e diretor usam, sem perder avisos e dúvidas, para que não existam duas telas de mensagem diferentes.

#### Acceptance Criteria

1. THE Sistema SHALL ter um único componente de chat (`app-chat`) e um único serviço que abre WebSocket (Servico_Socket).
2. WHEN um usuário aluno, professor ou diretor abrir `/mensagens`, THE Chat SHALL exibir contatos, conversa, anexos e envio como hoje.
3. WHEN um professor abrir `/comunicacao`, THE Central_Comunicacao SHALL exibir as abas Avisos, Fila de Dúvidas e Perfil do Aluno com o mesmo conteúdo e as mesmas ações de hoje (listar e publicar avisos, listar e responder dúvidas, ver notas e observações do aluno).
4. WHEN um professor abrir `/comunicacao?aba=mensagens`, THE Sistema SHALL redirecionar para `/mensagens`.
5. WHEN um professor escolher a aba "Chat" na Central_Comunicacao, THE Sistema SHALL navegar para `/mensagens`.
6. THE Central_Comunicacao SHALL deixar de instanciar `app-chat` e deixar de manter o modelo de conversa próprio (`MensagemView`, `mensagemSelecionada`, `textoResposta`, `enviarResposta`) depois de confirmado que o template não o usa.
7. THE Chat SHALL exibir o estado da conexão com o mesmo texto e a mesma regra em qualquer rota: "Conectando" enquanto `conectando()` for verdadeiro, "Conectado" enquanto `conectado()` for verdadeiro, e "Desconectado" nos demais casos.
8. WHILE o Chat estiver aberto, THE Servico_Socket SHALL manter uma única conexão por usuário logado.
9. THE Sistema SHALL manter em `signal` todo estado do Chat e da Central_Comunicacao que muda depois de chamada assíncrona.
10. THE Sistema SHALL manter o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança.

### Requirement 4: SPEC-04, uma tela de configurações com seções por perfil

**User Story:** Como mantenedor, quero uma tela de configurações que monte as seções a partir do perfil, para que as seções comuns existam uma vez só.

#### Acceptance Criteria

1. THE Tela_Configuracoes SHALL ser um único componente que desenha, para o Perfil logado, a lista de seções definida em um arquivo TypeScript tipado.
2. THE Tela_Configuracoes SHALL exibir para cada Perfil as mesmas seções, campos e ações que as quatro telas atuais exibem (aluno 7 seções, professor 6, diretor 4, admin 4).
3. THE Sistema SHALL implementar cada seção comum a mais de um Perfil (por exemplo Aparência) em um único componente de seção reutilizado.
4. WHEN o usuário alterar uma seção, THE Tela_Configuracoes SHALL salvar pelo Settings_Store com o mesmo debounce e a mesma rota `PATCH /api/configuracoes/{secao}` de hoje.
5. THE Settings_Store SHALL ser o único módulo que lê, grava e aplica o tema (`nexo_tema`, `data-theme`).
6. IF o código fora do Settings_Store ler ou gravar `nexo_tema` ou `data-theme`, THEN THE Suite_Front SHALL falhar em um teste de verificação de fontes.
7. WHEN o usuário alternar o tema pelo Menu_Usuario ou pela Tela_Configuracoes, THE Sistema SHALL aplicar o mesmo tema nos dois e persistir uma vez.
8. THE Sistema SHALL manter em `signal` todo estado da Tela_Configuracoes que muda depois de chamada assíncrona.
9. THE Sistema SHALL manter a rota `/configuracoes` e o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança.

### Requirement 5: SPEC-05, uma tela de perfil com campos extras por perfil

**User Story:** Como mantenedor, quero uma tela de perfil com um cabeçalho comum e blocos extras por perfil, para que foto, nome e edição existam uma vez só.

#### Acceptance Criteria

1. THE Tela_Perfil SHALL ter um único cabeçalho (foto, nome, cargo e edição de nome) usado por todos os Perfis.
2. THE Tela_Perfil SHALL desenhar, abaixo do cabeçalho, os blocos extras do Perfil logado a partir de uma lista tipada de blocos por Perfil.
3. THE Tela_Perfil SHALL exibir para cada Perfil os mesmos campos e indicadores que `perfil/`, `perfil-professor/` e `perfil-diretor/` exibem hoje.
4. WHEN o usuário editar e salvar o nome, THE Tela_Perfil SHALL atualizar o nome no cabeçalho e no Menu_Usuario sem recarregar a página.
5. IF o salvamento do nome falhar, THEN THE Tela_Perfil SHALL exibir a mensagem de erro e manter o nome anterior.
6. THE Sistema SHALL manter em `signal` todo estado da Tela_Perfil que muda depois de chamada assíncrona.
7. THE Sistema SHALL manter a rota `/perfil` e o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança.

### Requirement 6: SPEC-06, uma tela de logs, nome e IP só para o admin

**User Story:** Como diretor, quero consultar os logs sem ver nome nem IP das pessoas, e como admin quero ver tudo, para que a privacidade seja imposta pelo servidor.

#### Acceptance Criteria

1. THE Sistema SHALL ter uma única Tela_Logs, na rota `/logs`, com as abas Atividade e Sistema da tela atual de auditoria.
2. WHEN um usuário abrir a Rota_Antiga `/auditoria`, THE Sistema SHALL redirecionar para `/logs`.
3. WHERE o Perfil for `admin`, THE Tela_Logs SHALL exibir nome do usuário e IP em cada registro que os tenha.
4. WHERE o Perfil for `diretor`, THE Backend SHALL responder aos endpoints de logs sem os campos de nome do usuário e de IP.
5. WHERE o Perfil for `diretor`, THE Tela_Logs SHALL ocultar as colunas e os filtros de nome e de IP.
6. IF o Perfil for `aluno` ou `professor`, THEN THE Sistema SHALL negar o acesso à rota `/logs` e aos endpoints de logs (403 no backend).
7. WHEN o diretor pesquisar texto livre nos logs, THE Backend SHALL ignorar nome e IP no critério de busca.
8. THE Sistema SHALL manter em `signal` todo estado da Tela_Logs que muda depois de chamada assíncrona.
9. THE Sistema SHALL manter o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança, com testes novos do backend para admin com dados completos, diretor sem nome e IP, e aluno e professor negados.

### Requirement 7: SPEC-07, Bootstrap enxuto e ícones pelo sprite

**User Story:** Como usuário em rede lenta, quero que o CSS inicial seja menor, para que a primeira tela abra mais rápido sem perder nenhum ícone.

#### Acceptance Criteria

1. THE Sistema SHALL registrar, antes de qualquer mudança, o tamanho do CSS inicial e a lista de classes `bi-*` e de classes do Bootstrap realmente usadas, medidos com `ng build --stats-json`, em arquivo de medição nas Evidencias.
2. THE Sistema SHALL substituir `bootstrap.min.css` por um Bootstrap_Enxuto compilado do SCSS do Bootstrap com apenas reboot, grid, utilitários e componentes usados.
3. THE Sistema SHALL substituir `bootstrap-icons.css` e todo uso de classe `bi-*` por ícones do Sprite, desenhados pelo Icone.
4. THE Sistema SHALL adicionar ao Sprite um símbolo `ic-*` para cada `bi-*` usado que não tenha equivalente, usando os caminhos SVG do Bootstrap Icons (licença MIT, registrada no arquivo).
5. THE Sistema SHALL manter uma tabela de mapeamento `bi-*` → `ic-*` com os 58 nomes medidos e nenhum nome sem destino.
6. WHEN o código passar o nome do ícone por dado (por exemplo `materias.data.ts`), THE Icone SHALL resolver o nome pelo mesmo mapeamento.
7. THE Sistema SHALL remover `bootstrap-icons` de `package.json` e de `angular.json` depois de zerados os usos de `bi-*`.
8. IF um teste de verificação de fontes encontrar uma classe `bi-` em HTML, TS ou SCSS, THEN THE Suite_Front SHALL falhar.
9. WHEN o Build_Producao terminar, THE CSS inicial SHALL ter tamanho menor que o medido no critério 1, e a diferença SHALL ser registrada nas Evidencias.
10. THE Sistema SHALL manter a aparência das telas: nenhuma tela perde ícone, e a comparação de capturas antes e depois SHALL ser feita por perfil.
11. THE Sistema SHALL manter o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança.

### Requirement 8: SPEC-08, gráficos sob demanda e budgets justos

**User Story:** Como usuário, quero que o código de gráficos só baixe nas telas que têm gráfico, para que as demais telas carreguem menos.

#### Acceptance Criteria

1. THE Sistema SHALL carregar Chart.js e ng2-charts apenas por import dinâmico, no Chunk_Grafico, e nenhuma outra tela SHALL importá-los estaticamente.
2. THE Sistema SHALL ter um único componente de gráfico (`app-grafico`) que recebe tipo, dados e opções, e as quatro telas atuais com gráfico (`diretor-dashboard`, `monitoramento-docente`, `notas-engajamento`, `relatorios-diretor`) SHALL usá-lo dentro de `@defer`.
3. THE Sistema SHALL registrar no Chart.js apenas os controladores, elementos e escalas dos tipos de gráfico efetivamente usados nas quatro telas, e remover `withDefaultRegisterables()`.
4. WHILE o Chunk_Grafico não terminou de carregar, THE tela SHALL exibir um estado de carregamento, e se o carregamento falhar THE tela SHALL exibir mensagem de erro sem quebrar o restante da página.
5. THE Sistema SHALL manter em `signal` os dados do gráfico e o estado de carregamento.
6. WHEN o Build_Producao terminar, THE Sistema SHALL listar nas Evidencias os chunks gerados e confirmar que o Chunk_Grafico não está no bundle inicial.
7. THE Sistema SHALL definir, em `angular.json`, budgets `initial` e `anyComponentStyle` com limite de erro no máximo 20% acima do valor medido no Build_Producao final, e limite de aviso entre o valor medido e o de erro.
8. THE Sistema SHALL manter o Build_Producao, a Suite_Front e a Suite_Back passando após a mudança.

### Requirement 9: requisitos não funcionais comuns

**User Story:** Como mantenedor, quero que a refatoração preserve o sistema inteiro, para que nenhum perfil perca funcionalidade.

#### Acceptance Criteria

1. THE Sistema SHALL concluir o Build_Producao sem erro ao final de cada SPEC.
2. THE Sistema SHALL passar na Suite_Front e na Suite_Back ao final de cada SPEC.
3. THE Sistema SHALL manter para cada Perfil todas as telas, ações e dados acessíveis antes da mudança, com as exceções explícitas dos Requirements 2, 3 e 6.
4. WHEN uma rota for renomeada ou removida, THE Sistema SHALL manter a Rota_Antiga com `redirectTo`.
5. THE Sistema SHALL registrar cada SPEC concluído em `DOCUMENTACAO-PROJETO-APLICADO.md` (seções 2, 3, 6, 9 e 10, e a nova entrada "f31").
6. THE Sistema SHALL fazer um commit por SPEC na branch `31`, com mensagem `PREFIXO: descrição em português`.
7. THE Sistema SHALL guardar em Evidencias, para cada SPEC visual, uma captura por Perfil afetado e o log da verificação.

## Fora de escopo

- Alterar código de aplicação nesta etapa de spec; a implementação ocorre pelas tarefas de `tasks.md`.
- Mudar o Menu_Usuario do cabeçalho, o botão hambúrguer e o comportamento de abrir e fechar a barra (apenas migrar seletores).
- Recriar os quatro `Configuracao*Service` e seus models como um service único; os services por perfil ficam, só a tela e as seções comuns são unificadas.
- Mudar regras de negócio, endpoints de mensagens, avisos e dúvidas, ou o protocolo do WebSocket.
- Reescrever o visual das demais telas do Diretor (cobertas pela spec `nexo-diretor-visual`) e remover o `$nx-escopo` de exclusão do diretor.
- Trocar o Chart.js por outra biblioteca ou mudar o aspecto dos gráficos.
- Corrigir dados fixos de `perfil.ts` (`materiasProgresso`) se forem só registrados na tarefa 5.1.
- Reescrever o histórico do git para remover `dist.zip` de commits antigos.

## Verificação

**Automática** (por SPEC, antes do commit):

- `npx ng build --configuration production --base-href /` em `nexo/` sem erro nem aviso de budget novo.
- `npm run test:ci` em `nexo/` passando, incluindo os testes novos (Itens_Do_Menu por Perfil, estado da conexão do socket, seções por Perfil, verificação de fontes para tema e `bi-`).
- `mvnw test` em `backend/` passando, incluindo os testes novos de logs por Perfil (SPEC-06).
- Medições de `ng build --stats-json` antes e depois (SPEC-07 e SPEC-08), salvas nas Evidencias.

**Humana** (feita por quem decide):

- Confirmar a decisão do SPEC-06: o diretor passa a abrir os logs sem nome e IP, revertendo o 403 atual. Se a resposta for "diretor continua sem acesso", os critérios 4, 5 e 7 do Requirement 6 viram "diretor recebe 403" e o item "Logs" sai do menu do diretor.
- Olhar as capturas por Perfil de menu, configurações, perfil e logs e aprovar que nada ficou fora do lugar.
- Aprovar o visual do Menu_Unico depois que a spec `nexo-diretor-visual` estiver aplicada.

**Visual automatizada** (Chrome sem interface, Chrome em `C:\Program Files\Google\Chrome\Application\chrome.exe`, CDP por WebSocket nativo do Node, scripts e capturas em Evidencias, nunca dentro do repositório): para cada SPEC visual, abrir as rotas afetadas logado em cada Perfil, confirmar ausência de erro de console, existência dos elementos esperados e salvar a captura.
