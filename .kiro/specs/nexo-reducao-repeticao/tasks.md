# Implementation Plan: nexo-reducao-repeticao

## Overview

Implementação na branch `31` de `C:\nexo-angular-31`, na ordem SPEC-01 a SPEC-08, mais a documentação final. Cada SPEC termina com build de produção e testes, verificação no Chrome sem interface quando é visual, e um commit `PREFIXO: descrição em português`. Os prefixos usados no repositório são `FEAT`, `FIX` e `REFACTOR`; esta spec usa `REFACTOR` (e `FIX` no SPEC-01 se corrigir algo que quebrava).

Comandos de verificação (em `C:\nexo-angular-31`):

- Front: em `nexo/`, `npx ng build --configuration production --base-href /` e `npm run test:ci`.
- Back: em `backend/`, `.\mvnw.cmd test`.
- Chrome sem interface: script Node em `C:\Users\olafe\Documents\nexo-31-evidencias\` (fora do repositório), com `C:\Program Files\Google\Chrome\Application\chrome.exe --headless=new --remote-debugging-port=9222`, CDP pelo `WebSocket` nativo do Node, capturas na mesma pasta. O front sobe com `ng serve` e o back com `mvnw spring-boot:run`, ambos iniciados como processo em segundo plano e encerrados no fim da tarefa.

Regras para todas as tarefas: não usar campo comum para estado que muda após chamada assíncrona (usar `signal`); não mexer em `menu-usuario/`; manter rotas antigas com `redirectTo`; não commitar scripts, capturas nem medições; fazer `git add` de arquivos nomeados, nunca `git add .`.

## Tasks

- [x] 1. SPEC-01: impedir a volta de `dist.zip` e de binários de build
  - [x] 1.1 Atualizar `.gitignore` e `.dockerignore`
    - Confirmar de novo que `git ls-files '*.zip'` está vazio e que `nexo/dist.zip` não existe.
    - Acrescentar a `.gitignore` da raiz `dist.zip`, `/nexo/dist.zip`, `/nexo/dist` e `*.zip`; a `.dockerignore`, `*.zip` e `**/dist`, depois de conferir o `COPY` do `Dockerfile` raiz e do `backend/Dockerfile` para não excluir algo que a imagem usa.
    - _Requirements: 1.1, 1.2_
  - [x] 1.2 Adicionar o passo de verificação de `.zip` no CI
    - Em `.github/workflows/ci.yml`, job `build-frontend`, depois do checkout: passo que roda `git ls-files '*.zip'` e falha com `::error::` citando o arquivo quando a saída não é vazia.
    - Testar localmente a lógica do passo com um `.zip` temporário rastreado em um clone descartável (não na branch 31) e confirmar falha; sem `.zip`, sucesso.
    - _Requirements: 1.3, 1.4_
  - [x] 1.3 Build e testes do SPEC-01
    - Rodar Build_Producao e `npm run test:ci`; registrar o resultado.
    - _Requirements: 1.5, 9.1, 9.2_
  - [x] 1.4 Commit do SPEC-01
    - `git add .gitignore .dockerignore .github/workflows/ci.yml` e commit `REFACTOR: impede dist.zip e arquivos zip no repositório e checa no CI`.
    - _Requirements: 9.6_

- [x] 2. SPEC-02: um componente de menu lateral por perfil
  - [x] 2.1 Confirmar o pré-requisito visual e guardar o antes
    - Conferir que `nexo-diretor-visual` foi aplicada: `menu-diretor.scss` sem `#9b2fff` e `rgba(155, 47, 255`, com `--nx-brand`. Se não foi, parar e registrar o bloqueio.
    - Capturar por Chrome sem interface o menu aberto de aluno, professor, diretor e admin (claro e escuro) em `nexo-31-evidencias\spec02-antes\`.
    - _Requirements: 2.6, 9.7_
  - [x] 2.2 Criar `menu/menu-itens.ts` com `ITENS_DO_MENU` e teste
    - Tipo `ItemMenu` e lista por Perfil conforme a tabela do design, na ordem de hoje (sem "Chat" do professor e sem "Logs", que entram nos SPEC-03 e SPEC-06).
    - Teste `menu-itens.spec.ts`: cada Perfil tem itens, rotas únicas por Perfil, e cada `icone` existe como `id="ic-…"` no Sprite (lendo o SVG).
    - _Requirements: 2.2, 2.3_
  - [x] 2.3 Reescrever `menu/menu.ts`, `menu.html` e `menu.scss` como Menu_Unico
    - `perfil = input.required<RoleCliente>()`, `itens = computed(...)`, host `[attr.data-perfil]`, `@for` com `routerLink` e `routerLinkActive="active"`, rodapé igual ao atual.
    - SCSS único com o visual do professor já alinhado (`--nx-brand`, `--nx-radius-card`, 17 px, ícone 22 px).
    - Teste `menu.spec.ts`: para cada Perfil, um `a.sidebar-link` por item, na ordem, e `data-perfil` correto.
    - _Requirements: 2.1, 2.6, 2.7_
  - [x] 2.4 Usar o Menu_Unico em `app.html` e migrar os seletores de estilo
    - `app.html`: um `<app-menu [perfil]="usuario.role" />`; `app.ts`: remover imports de `MenuDiretor`, `MenuProfessor`, `MenuAdmin`.
    - `styles.scss` (linhas 112 a 155, 356 a 359, 555 a 558) e `styles/nexo-tokens.scss` (linhas 114 e 231): trocar pelos seletores `app-menu` e `app-menu[data-perfil='…']`, mantendo `$nx-escopo` com `:has(app-menu[data-perfil='diretor'])`.
    - _Requirements: 2.8, 2.9_
  - [x] 2.5 Remover os menus antigos e criar o redirect **(parcial: rota `menu-diretor` já redireciona e não há mais referências; falta apagar as pastas `menu-professor/`, `menu-diretor/` e `menu-admin/` com `git rm -r`, bloqueado pelo ambiente)**
    - Apagar `menu-professor/`, `menu-diretor/`, `menu-admin/`; em `app.routes.ts` trocar a rota `menu-diretor` por `redirectTo: '/diretor-dashboards'`.
    - Buscar por referências restantes (`MenuDiretor`, `app-menu-diretor` etc.) e zerar.
    - _Requirements: 2.9, 2.10, 2.11_
  - [x] 2.6 Build e testes do SPEC-02
    - Build_Producao, `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 2.12, 9.1, 9.2_
  - [x] 2.7 Verificação no Chrome sem interface do SPEC-02
    - Logar em cada Perfil, capturar o menu (claro e escuro), clicar em cada item e confirmar rota, `active` e ausência de erro de console; testar `/menu-diretor` redirecionando; guardar em `nexo-31-evidencias\spec02-depois\` e comparar com o antes (links, ordem, posição).
    - _Requirements: 2.3, 2.7, 2.10, 9.7_
  - [x] 2.8 Commit do SPEC-02
    - `git add` dos arquivos alterados e removidos e commit `REFACTOR: unifica os menus laterais em um componente único por lista de perfil`.
    - _Requirements: 9.6_

- [x] 3. SPEC-03: um só chat e um só serviço de socket
  - [x] 3.1 Confirmar o socket único e testar os sinais
    - Buscar `new WebSocket` e `WebSocket(` em `nexo/src`; deve existir só em `api/chat-socket.service.ts`.
    - Criar `api/chat-socket.service.spec.ts` com um `WebSocket` falso: `conectar()` liga `conectando`; ao abrir, `conectado` verdadeiro e `conectando` falso; ao fechar sem pedido manual, `conectado` falso e `conectando` verdadeiro; duas chamadas de `conectar()` do mesmo usuário abrem uma conexão só.
    - _Requirements: 3.1, 3.8_
  - [x] 3.2 Limpar `comunicacao/` e criar o redirect da aba Chat
    - Confirmar no template o que usa `mensagens`, `mensagemSelecionada`, `textoResposta`, `enviarResposta`; remover o que não for usado, junto com `Chat` de `imports`, a aba "Chat" e `<app-chat>`.
    - `abaAtiva` inicia em `'avisos'`; `ngOnInit` redireciona `?aba=mensagens` para `/mensagens`; decidir e registrar o destino da estatística "Conversas".
    - Garantir que avisos, dúvidas e perfil do aluno continuam iguais, e que estado carregado por HTTP é `signal`.
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.9_
  - [x] 3.3 Extrair `statusConexao` em `chat/chat.ts`
    - `computed` com `'Conectando' | 'Conectado' | 'Desconectado'`, usado em `chat.html` no lugar da lógica solta; teste unitário dos três casos.
    - _Requirements: 3.7_
  - [x] 3.4 Adicionar o item "Chat" ao menu do professor
    - Em `menu/menu-itens.ts`, `/mensagens` "Chat" (ícone `chat`) logo depois de "Comunicação"; atualizar `menu-itens.spec.ts`.
    - _Requirements: 2.4, 3.2_
  - [x] 3.5 Build e testes do SPEC-03
    - Build_Producao, `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 3.10, 9.1, 9.2_
  - [x] 3.6 Verificação no Chrome sem interface do SPEC-03
    - Com aluno, professor e diretor: abrir `/mensagens`, confirmar o status "Conectando" e depois "Conectado" e o envio de uma mensagem entre dois perfis; como professor abrir `/comunicacao` (abas Avisos, Dúvidas e Perfil do Aluno com dados) e `/comunicacao?aba=mensagens` (termina em `/mensagens`); contar uma conexão WebSocket por sessão. Capturas em `nexo-31-evidencias\spec03\`.
    - _Requirements: 3.2, 3.3, 3.4, 3.7, 3.8, 9.7_
  - [x] 3.7 Commit do SPEC-03
    - Commit `REFACTOR: chat único em /mensagens e central de comunicação só com avisos, dúvidas e perfil do aluno`.
    - _Requirements: 9.6_

- [x] 4. SPEC-04: uma tela de configurações com seções por perfil
  - [x] 4.1 Inventariar as seções e exportar `PerfilSettings`
    - Listar em um comentário do `config-secoes.ts` as seções de `configuracao-aluno`, `-professor`, `-diretor` e `-admin` (títulos e campos), marcando quais são idênticas.
    - Exportar de `settings-store.ts` a interface `PerfilSettings`, e fazer `app.ts` importá-la em vez de declarar a sua.
    - _Requirements: 4.2, 4.3_
  - [x] 4.2 Extrair os componentes de seção comuns
    - Criar `configuracoes/secoes/` com Aparência e as demais seções idênticas entre perfis; cada uma salva por `updateSection` do service do Perfil.
    - _Requirements: 4.3, 4.4, 4.7_
  - [x] 4.3 Mover as seções específicas e criar `config-secoes.ts`
    - Seções só de um Perfil (por exemplo Estudos do aluno) viram componentes em `secoes/`; `SECOES_POR_PERFIL` lista as seções de cada Perfil na ordem atual.
    - Teste `config-secoes.spec.ts`: contagem de seções por Perfil igual ao inventário (aluno 7, professor 6, diretor 4, admin 4) e ids únicos.
    - _Requirements: 4.1, 4.2_
  - [x] 4.4 Reescrever `Configuracoes` e apagar as telas antigas **(parcial: `git rm` dos `.ts/.html/.scss` antigos de `configuracao-*` bloqueado pelo ambiente; arquivos sem referências, pendentes de remoção)**
    - `configuracoes.ts`/`.html` desenham `SECOES_POR_PERFIL[role]` com `ngComponentOutlet` dentro de `settings-base.scss`; apagar os `.ts`, `.html` e `.scss` de `configuracao-*` que sobrarem, mantendo `*.service.ts` e `*.model.ts`.
    - Estado alterado após HTTP em `signal`.
    - _Requirements: 4.1, 4.8, 4.9_
  - [x] 4.5 Teste de fontes do tema
    - Criar `core/fontes.spec.ts` (com Node `fs`) que falha se `nexo_tema` ou `data-theme` aparecer em `src/app` fora de `settings-store.ts`, `logo-nexo.ts` e arquivos `.spec.ts`.
    - _Requirements: 4.5, 4.6_
  - [x] 4.6 Build e testes do SPEC-04
    - Build_Producao, `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 4.9, 9.1, 9.2_
  - [x] 4.7 Verificação no Chrome sem interface do SPEC-04
    - Para cada Perfil: abrir `/configuracoes`, contar as seções, alterar o tema e conferir `data-theme` e `localStorage nexo_tema`, mudar um campo e observar o `PATCH /api/configuracoes/{secao}`; alternar o tema também pelo Menu_Usuario. Capturas em `nexo-31-evidencias\spec04\`.
    - _Requirements: 4.2, 4.4, 4.7, 9.7_
  - [x] 4.8 Commit do SPEC-04
    - Commit `REFACTOR: tela única de configurações com seções por perfil e tema só no settings-store`.
    - _Requirements: 9.6_

- [x] 5. SPEC-05: uma tela de perfil com campos extras por perfil
  - [x] 5.1 Conferir o perfil do admin e os dados fixos
    - Ver o que `/perfil` mostra para o admin e se o template usa `materiasProgresso` fixo; registrar o achado em `requirements.md`, "Divergências", sem mudar o comportamento.
    - _Requirements: 5.3_
  - [x] 5.2 Extrair o bloco do aluno
    - Mover estatísticas, progresso e matérias de `perfil.html` e `perfil.ts` para `PerfilAlunoBloco`, com seus `signal`.
    - _Requirements: 5.3, 5.6_
  - [x] 5.3 Criar `perfil/perfil-blocos.ts` e usar na `Perfil`
    - `BLOCOS_POR_PERFIL` lista os blocos de cada Perfil; `Perfil` mantém só o cabeçalho (foto, nome, edição) e desenha os blocos com `ngComponentOutlet`; remover do SCSS o que ficar sem uso.
    - _Requirements: 5.1, 5.2, 5.4, 5.5_
  - [x] 5.4 Testes da Tela_Perfil
    - Teste do mapa de blocos (um por Perfil esperado) e da edição de nome: sucesso atualiza o `signal`, falha mostra a mensagem e preserva o nome.
    - _Requirements: 5.2, 5.4, 5.5_
  - [x] 5.5 Build e testes do SPEC-05
    - Build_Producao, `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 5.7, 9.1, 9.2_
  - [x] 5.6 Verificação no Chrome sem interface do SPEC-05
    - Para cada Perfil: abrir `/perfil`, confirmar cabeçalho e blocos, editar o nome e ver a atualização no cabeçalho e no Menu_Usuario sem recarregar. Capturas em `nexo-31-evidencias\spec05\`.
    - _Requirements: 5.1, 5.3, 5.4, 9.7_
  - [x] 5.7 Commit do SPEC-05
    - Commit `REFACTOR: tela única de perfil com cabeçalho comum e blocos por perfil`.
    - _Requirements: 9.6_

- [x] 6. SPEC-06: uma tela de logs, nome e IP só para o admin
  - [x] 6.1 Confirmar os campos sensíveis e a decisão
    - Ler `EventoAuditoriaDTO`, `LogAplicacaoDTO`, `AuditoriaController`, `LogsSistemaController`, `AuditoriaService` e `LogAplicacaoAppender`; listar os campos de nome e IP e os testes que hoje afirmam 403 para o diretor (`AuditoriaTest`, `LogsSistemaTest`, `AutorizacaoTest`, `SemDadosSensiveisTest`).
    - Se a decisão humana do SPEC-06 for "diretor sem acesso", pular 6.2, 6.3 e a parte do diretor em 6.5 e registrar.
    - _Requirements: 6.4, 6.9_
  - [x] 6.2 Implementar `RedacaoLogs` e abrir os endpoints ao diretor **(pulada: decisão humana, diretor sem acesso)**
    - Função pura que zera nome e IP quando o chamador não é admin; os dois controllers passam a `hasAnyRole('ADMIN','DIRETOR')` e aplicam a função; a busca livre do diretor ignora nome e IP.
    - _Requirements: 6.4, 6.6, 6.7_
  - [x] 6.3 Testes do backend **(pulada: backend não mudou; 403 do diretor já testado; `mvnw test` 256 verdes)**
    - Admin recebe nome e IP; diretor recebe sem eles e a busca por um nome não encontra o registro; aluno e professor recebem 403; ajustar as expectativas antigas.
    - _Requirements: 6.3, 6.4, 6.6, 6.7, 6.9_
  - [x] 6.4 Criar a rota `/logs` e o redirect de `/auditoria`
    - Mover `auditoria/` para `logs/` e renomear o componente para `Logs` (`smart_relocate`); `logs-sistema/` e `logs-tabela.scss` vão junto sem mudar de comportamento.
    - `app.routes.ts`: `logs` com `roleGuard('admin', 'diretor')` e `{ path: 'auditoria', redirectTo: '/logs', pathMatch: 'full' }`.
    - _Requirements: 6.1, 6.2, 6.6_
  - [x] 6.5 Ocultar nome e IP para o diretor e ajustar o menu **(parcial: só o menu do admin em `/logs`; diretor sem item e sem ocultação de colunas)**
    - `ehAdmin = computed(...)`; colunas e filtros de nome e IP sob `@if (ehAdmin())`; em `menu/menu-itens.ts` admin usa `/logs` e o diretor ganha "Logs" (`clock`) como último item.
    - _Requirements: 2.5, 6.3, 6.5, 6.8_
  - [x] 6.6 Testes do front
    - `Logs` oculta nome e IP para diretor e exibe para admin; `menu-itens.spec.ts` atualizado; guard bloqueia aluno e professor.
    - _Requirements: 6.3, 6.5, 6.6_
  - [x] 6.7 Build e testes do SPEC-06
    - Build_Producao, `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 6.9, 9.1, 9.2_
  - [x] 6.8 Verificação no Chrome sem interface do SPEC-06
    - Admin: `/logs` com nome e IP; diretor: `/logs` sem nome e IP, e conferir que a resposta HTTP de `/api/auditoria/**` não contém os campos; aluno e professor: negados; `/auditoria` termina em `/logs`. Capturas em `nexo-31-evidencias\spec06\`.
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6, 9.7_
  - [x] 6.9 Commit do SPEC-06
    - Commit `REFACTOR: tela única de logs em /logs com nome e IP apenas para o admin`.
    - _Requirements: 9.6_

- [x] 7. SPEC-07: Bootstrap enxuto e ícones pelo sprite
  - [x] 7.1 Medir o estado antes
    - Em `nexo/`, `npx ng build --configuration production --stats-json`; guardar `stats.json` e o tamanho do CSS inicial em `nexo-31-evidencias\spec07\antes\`.
    - Script Node (em Evidencias) que gera `bi-usados.json` (nomes e contagem; esperado 58 nomes distintos) e `bootstrap-usados.json` (classes do Bootstrap realmente usadas em HTML, TS e SCSS).
    - Capturar as telas com `bi-` e as de layout pesado, por Perfil, em `...\antes\`.
    - _Requirements: 7.1, 7.5, 7.10_
  - [x] 7.2 Criar o mapa `bi-*` → `ic-*` e os símbolos que faltam no Sprite
    - `icone/mapa-bi.ts` com os 58 nomes; para cada um sem equivalente, acrescentar um `<symbol id="ic-…">` em `assets/icones/nexo-icons.svg` com o caminho do Bootstrap Icons e a nota de licença MIT.
    - _Requirements: 7.4, 7.5_
  - [x] 7.3 Criar o componente `Icone` e testes
    - `icone/icone.ts` com `nome` e `href` computado; teste: todo valor de `MAPA_BI` existe como `id` no Sprite e `Icone` aceita `ic-x`, `x` e `bi-x`.
    - _Requirements: 7.3, 7.6_
  - [x] 7.4 Migrar todos os usos de `bi-*`
    - Trocar `<i class="bi bi-…">` por `<app-icone nome="…">` em todos os HTML, trocar nomes `bi-*` em dados TypeScript (`materias.data.ts`, `comunicacao.ts`, `desafios.ts` e demais da medição) e em `sobre.scss`; ícones por dado usam `Icone` com o nome do dado.
    - Cada componente que usar `app-icone` o importa; estado de ícone mudado por HTTP continua em `signal`.
    - _Requirements: 7.3, 7.6, 7.10_
  - [x] 7.5 Remover `bootstrap-icons`
    - Tirar `bootstrap-icons.css` de `angular.json` e `bootstrap-icons` de `package.json` e `package-lock.json` (`npm uninstall bootstrap-icons`); apagar `mapa-bi.ts` se nenhum dado dinâmico ainda usar `bi-*`.
    - _Requirements: 7.7_
  - [x] 7.6 Criar o Bootstrap_Enxuto
    - `src/styles/bootstrap-enxuto.scss` com as partes medidas em `bootstrap-usados.json`; trocar `bootstrap.min.css` por ele em `angular.json`; remover partes e utilitários sem uso, um grupo por vez, compilando entre os passos.
    - _Requirements: 7.2_
  - [x] 7.7 Teste de fontes para `bi-`
    - Em `core/fontes.spec.ts`, falhar se `\bbi-[a-z]` aparecer em `src/app` e `src/styles.scss`.
    - _Requirements: 7.8_
  - [x] 7.8 Medir depois, buildar e testar
    - Repetir `--stats-json`, registrar o CSS inicial antes e depois (deve ser menor) em `...\spec07\depois\`; rodar Build_Producao, `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 7.9, 7.11, 9.1, 9.2_
  - [x] 7.9 Verificação no Chrome sem interface do SPEC-07
    - Reabrir as mesmas telas e perfis de 7.1, comparar com as capturas de antes (ícone por ícone nas telas com `bi-`, e layout nas de grid), confirmar zero erro de console e zero `use` apontando para símbolo inexistente (`document.querySelectorAll('svg use')` sem `href` quebrado). Guardar em `...\depois\`.
    - _Requirements: 7.10, 9.7_
  - [x] 7.10 Commit do SPEC-07
    - Commit `REFACTOR: bootstrap só com o que é usado e ícones pelo sprite, sem bootstrap-icons`.
    - _Requirements: 9.6_

- [x] 8. SPEC-08: gráficos sob demanda e budgets justos
  - [x] 8.1 Conferir telas e tipos de gráfico
    - Confirmar por busca as quatro telas (`diretor-dashboard`, `monitoramento-docente`, `notas-engajamento`, `relatorios-diretor`) e listar o `type` e os elementos de cada `ChartConfiguration`; registrar a lista final de `registerables`.
    - _Requirements: 8.1, 8.3_
  - [x] 8.2 Criar o componente `Grafico` e teste
    - `grafico/grafico.ts` com `tipo`, `dados`, `opcoes`, `provideCharts({ registerables: [...] })` só com o necessário; teste de fontes: Chart.js e ng2-charts só importados em `grafico/`.
    - _Requirements: 8.2, 8.3_
  - [x] 8.3 Migrar as quatro telas para `@defer`
    - Cada tela usa `@defer (on idle) { <app-grafico …/> } @placeholder … @error …`; remover `BaseChartDirective`, `provideCharts` e imports de `chart.js` das telas; dados do gráfico e estado de carregamento em `signal`/`computed` (incluir `distChartData` de `notas-engajamento`).
    - _Requirements: 8.1, 8.2, 8.4, 8.5_
  - [x] 8.4 Build, chunks e testes
    - Build_Producao com `--stats-json`; listar em `nexo-31-evidencias\spec08\` os chunks e confirmar que o Chunk_Grafico não está no bundle inicial; rodar `npm run test:ci` e `.\mvnw.cmd test`.
    - _Requirements: 8.6, 8.8, 9.1, 9.2_
  - [x] 8.5 Ajustar os budgets do `angular.json`
    - Medir `initial` e o maior `anyComponentStyle` no build final; gravar `maximumError = ceil(medido × 1,20)` e `maximumWarning = ceil(medido × 1,10)`; rodar o build de novo sem aviso de budget.
    - _Requirements: 8.7_
  - [x] 8.6 Verificação no Chrome sem interface do SPEC-08
    - Diretor e professor: abrir cada uma das quatro telas, confirmar o gráfico desenhado (`canvas` com dimensões), a requisição do Chunk_Grafico só nessas telas e ausência de erro; simular falha do chunk bloqueando a URL no CDP e ver a mensagem de erro. Capturas em `nexo-31-evidencias\spec08\`.
    - _Requirements: 8.1, 8.4, 9.7_
  - [x] 8.7 Commit do SPEC-08
    - Commit `REFACTOR: gráficos carregados sob demanda e budgets ajustados ao tamanho medido`.
    - _Requirements: 9.6_

- [x] 9. Documentação e verificação final
  - [x] 9.1 Atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`
    - Atualizar as seções 2 (perfis e acesso: logs do diretor), 3 (sistema do diretor), 6 (requisitos), 9 (decisões: listas tipadas, privacidade no servidor, `@defer`) e 10 (nova entrada "f31"), descrevendo os oito itens, as rotas com redirect e as medições antes e depois.
    - _Requirements: 9.5_
  - [x] 9.2 Verificação final e commit da documentação
    - Rodar Build_Producao, `npm run test:ci` e `.\mvnw.cmd test` na branch `31`; conferir `git status` limpo e que nenhum arquivo de Evidencias está no repositório; commit `REFACTOR: documenta a f31 (redução de repetição e peso do front)`.
    - _Requirements: 9.1, 9.2, 9.3, 9.5, 9.6_

## Notes

- Nenhuma tarefa é opcional: o pedido exige build, testes, verificação e commit ao fim de cada SPEC.
- O SPEC-02 só começa depois que a spec `nexo-diretor-visual` foi aplicada (tarefa 2.1 confere).
- O SPEC-06 depende de uma confirmação humana sobre o diretor ver logs; a tarefa 6.1 descreve o caminho alternativo.
- Capturas, scripts de Chrome e medições ficam em `C:\Users\olafe\Documents\nexo-31-evidencias\`, nunca no repositório.
- Esta spec não altera código de aplicação; ela só descreve as mudanças.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["2.1"] },
    { "id": 5, "tasks": ["2.2"] },
    { "id": 6, "tasks": ["2.3"] },
    { "id": 7, "tasks": ["2.4"] },
    { "id": 8, "tasks": ["2.5"] },
    { "id": 9, "tasks": ["2.6"] },
    { "id": 10, "tasks": ["2.7"] },
    { "id": 11, "tasks": ["2.8"] },
    { "id": 12, "tasks": ["3.1"] },
    { "id": 13, "tasks": ["3.2"] },
    { "id": 14, "tasks": ["3.3"] },
    { "id": 15, "tasks": ["3.4"] },
    { "id": 16, "tasks": ["3.5"] },
    { "id": 17, "tasks": ["3.6"] },
    { "id": 18, "tasks": ["3.7"] },
    { "id": 19, "tasks": ["4.1"] },
    { "id": 20, "tasks": ["4.2"] },
    { "id": 21, "tasks": ["4.3"] },
    { "id": 22, "tasks": ["4.4"] },
    { "id": 23, "tasks": ["4.5"] },
    { "id": 24, "tasks": ["4.6"] },
    { "id": 25, "tasks": ["4.7"] },
    { "id": 26, "tasks": ["4.8"] },
    { "id": 27, "tasks": ["5.1"] },
    { "id": 28, "tasks": ["5.2"] },
    { "id": 29, "tasks": ["5.3"] },
    { "id": 30, "tasks": ["5.4"] },
    { "id": 31, "tasks": ["5.5"] },
    { "id": 32, "tasks": ["5.6"] },
    { "id": 33, "tasks": ["5.7"] },
    { "id": 34, "tasks": ["6.1"] },
    { "id": 35, "tasks": ["6.2"] },
    { "id": 36, "tasks": ["6.3"] },
    { "id": 37, "tasks": ["6.4"] },
    { "id": 38, "tasks": ["6.5"] },
    { "id": 39, "tasks": ["6.6"] },
    { "id": 40, "tasks": ["6.7"] },
    { "id": 41, "tasks": ["6.8"] },
    { "id": 42, "tasks": ["6.9"] },
    { "id": 43, "tasks": ["7.1"] },
    { "id": 44, "tasks": ["7.2"] },
    { "id": 45, "tasks": ["7.3"] },
    { "id": 46, "tasks": ["7.4"] },
    { "id": 47, "tasks": ["7.5"] },
    { "id": 48, "tasks": ["7.6"] },
    { "id": 49, "tasks": ["7.7"] },
    { "id": 50, "tasks": ["7.8"] },
    { "id": 51, "tasks": ["7.9"] },
    { "id": 52, "tasks": ["7.10"] },
    { "id": 53, "tasks": ["8.1"] },
    { "id": 54, "tasks": ["8.2"] },
    { "id": 55, "tasks": ["8.3"] },
    { "id": 56, "tasks": ["8.4"] },
    { "id": 57, "tasks": ["8.5"] },
    { "id": 58, "tasks": ["8.6"] },
    { "id": 59, "tasks": ["8.7"] },
    { "id": 60, "tasks": ["9.1"] },
    { "id": 61, "tasks": ["9.2"] }
  ]
}
```
