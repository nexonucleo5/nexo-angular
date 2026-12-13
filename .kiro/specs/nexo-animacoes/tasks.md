# Implementation Plan: nexo-animacoes

## Overview

Plano das SPECs 2 a 21 do arquivo de animações (19 princípios do reel) na branch `31` (repositório `C:\nexo-angular-31`, front-end em `nexo/`). A ordem é: SPEC 19 e SPEC 13 primeiro (base), depois as demais, em grupos de 2 a 4 SPECs por commit. Cada grupo termina com `npm run test:ci`, `npm run build`, verificação no Chrome sem interface (Verificador_CDP) e commit na branch `31` com mensagem `FEAT: descrição em português`.

Convenções:

- Sem biblioteca nova e sem alteração de `package.json`; se um budget do `angular.json` precisar subir, no máximo 20% acima do medido, com registro na Documentacao.
- Toda duração, atraso e easing vem de `var(--nx-...)`.
- Só `transform` e `opacity` (cores de pintura em hover e foco, conforme a Decisão 7 do `requirements.md`).
- Componentes novos ou alterados: standalone, `ChangeDetectionStrategy.OnPush`, estado em `signal` (Angular 21 sem zone.js).
- Antes de cada tarefa, reconferir no código se o lugar citado existe e atualizar a tabela "Divergências encontradas no código" do `requirements.md`.
- Não alterar backend nem contratos de API.
- Evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\<grupo>\`; scripts em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\animacoes\`.
- Credenciais por variáveis de ambiente `NEXO_ALUNO`, `NEXO_PROFESSOR`, `NEXO_DIRETOR` e `NEXO_ADMIN`; sem credencial, registrar o Perfil como "não medido" com o motivo.
- O design não tem Correctness Properties (feature de CSS, estados de interface e medição), então não há tarefas de teste de propriedade.

## Tasks

- [x] 1. Grupo 1: SPEC 19 (tokens e movimento reduzido), SPEC 13 (tempo certo) e conciliação com o mobile
  - [x] 1.1 Criar os tokens de animação e a regra global de movimento reduzido
    - Em `nexo/src/styles/nexo-tokens.scss`, no `:root` (fora do `$nx-escopo`), definir `--nx-dur-feedback`, `--nx-dur-antecipacao`, `--nx-dur-fast`, `--nx-dur-base`, `--nx-dur-slow`, `--nx-dur-loading`, `--nx-ease`, `--nx-ease-elastic`, `--nx-ease-out`, `--nx-dist-1/2/3`, `--nx-escala-*` e `--nx-atraso-*`
    - Em `styles.scss`, criar a regra `@media (prefers-reduced-motion: reduce)` global (durações em 0,01 ms, atraso zero, uma iteração) e alinhar `.sem-animacoes` a ela; incluir `::view-transition-*`
    - Criar `nexo/src/styles/movimento.scss` (vazio por enquanto, com o cabeçalho) e importá-lo em `styles.scss`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 1.7, 1.8, 1.9_
  - [x] 1.2 Migrar os literais de `styles.scss` e `nexo-tokens.scss` para tokens
    - Trocar cada `transition` e `animation` com valor literal por `var(--nx-dur-*)` e `var(--nx-ease*)`, mapeando ao token mais próximo (0.2s e 0.25s para `--nx-dur-base` ou `--nx-dur-fast`, 0.28s e 0.3s para `--nx-dur-base`, 0.5s para `--nx-dur-slow`, 0.6s de `nx-draw` para `--nx-dur-slow`, esqueleto para `--nx-dur-loading`)
    - Trocar `nx-draw` e `nx-pop` por durações de token e `nx-rise` de 500 ms para `--nx-dur-slow`
    - Registrar a tabela "seletor, antes, token" para a Documentacao
    - _Requirements: 1.5, 2.1, 2.2, 2.3, 2.4, 2.6_
  - [x] 1.3 Migrar os literais dos SCSS de componentes
    - Cobrir `meus-niveis-notas`, `gestao-evasao`, `dashboards`, `relatorios-diretor`, `login`, `chat`, `notas-engajamento`, `admin-dashboard`, `disciplina-detalhe`, `cadastro`, `dashboard-professor`, `materias`, `settings-base` e os demais com `transition` ou `animation` (listar por busca)
    - Substituir propriedades de layout ou `box-shadow` em `transition` por `transform` e `opacity`
    - Sobrescrever com token as durações literais que vêm do Bootstrap, ou registrar a exceção
    - Criar `nexo/src/app/core/animacao-excecoes.ts` com as exceções de Loading (esqueleto, `girando`, pulsos de gravação) e o motivo de cada uma
    - Conferir que `anyComponentStyle` não estoura o budget
    - _Requirements: 1.5, 1.12, 2.1, 2.3, 2.4, 3.3, 3.4_
  - [x] 1.4 Conciliar com a spec mobile anterior
    - Remover de `nexo-tokens.scss` o bloco `@media (max-width: 767.98px)` que aplica `animation: none !important` e o `hover` com `transform: none`; manter `--nx-shadow-mobile`, a sombra estática do mobile e os 44 px
    - Reescrever `nexo/src/app/core/mobile-css.spec.ts` conforme a Decisão 2 (animações de entrada existem em 390 px com duração de token; 44 px e `--nx-shadow-mobile` seguem; `.sem-animacoes` e `prefers-reduced-motion` desligam)
    - Registrar o conflito resolvido na Documentacao
    - _Requirements: 3.1, 3.2, 3.6, 22.5_
  - [x] 1.5 Escrever os testes de varredura, escala e movimento reduzido
    - Criar `nexo/src/app/core/animacao-tokens.spec.ts`: sem duração, atraso ou easing literal fora de `nexo-tokens.scss` e `animacao-excecoes.ts`; sem propriedades proibidas em `transition` e keyframes; escala 150, 250 e 350 ms; nenhum token acima de 500 ms exceto `--nx-dur-loading`
    - Teste de movimento reduzido: a regra global e `.sem-animacoes` zeram durações; esqueleto estático
    - _Requirements: 1.10, 1.11, 2.7, 3.7_
  - [x] 1.6 Criar o Verificador_CDP
    - Em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\animacoes\`, criar a base `lib-anim.mjs` (Chrome sem interface, WebSocket nativo, login por perfil, emulação 390x844 e 1280x800, tema claro e escuro) derivada de `lib.mjs`, `medir.mjs` e `login.mjs`
    - Criar `anim-getanimations.mjs`, `anim-reduzido.mjs` e `anim-fps.mjs` (CPU 4x, rolagem de 5 s no Catálogo e no chat, FPS e `longtask`)
    - Não alterar código de aplicação
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.6, 23.7, 23.8, 23.9_
  - [x] 1.7 Fechar o grupo 1
    - `npm run test:ci` e `npm run build` em `nexo/`
    - Rodar `anim-getanimations`, `anim-reduzido` e `anim-fps` nas telas principais (login, menu, Meus Conteúdos, Catálogo, chat, configurações) em 390 px e 1280 px, claro e escuro; salvar em `animacoes\grupo1\`
    - Registrar na `DOCUMENTACAO-PROJETO-APLICADO.md` a seção "Animações" (tokens, tabela de durações, Decisões 1 e 2, divergências, resultado por SPEC 19 e 13 como OK, FALHOU ou NÃO TESTADO)
    - Commit na branch `31`: `FEAT: tokens de animação, movimento reduzido e escala de duração`
    - _Requirements: 2.5, 3.8, 3.9, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11_

- [ ] 2. Grupo 2: SPEC 6 (resposta rápida), SPEC 20 (achatar e esticar) e SPEC 3 (origem do toque)
  - [ ] 2.1 Feedback imediato e achatar em `movimento.scss`
    - Criar a regra global de `:active` para `button`, `.btn`, `.gradient-btn` e `[role='button']` com `transform: scale(var(--nx-escala-pressionado))`, `opacity` e `transition` em `--nx-dur-feedback`
    - Criar `.nx-achatar` (`scale(x, y)` com tokens) aplicada a botões de ação, interruptores, cards e selos, combinada com o feedback em uma única regra `transform`; aplicar ao invólucro quando houver texto ou ícone, sem distorcê-los; sem mudar layout nem a área de toque
    - Desativar sob movimento reduzido e `.sem-animacoes`
    - _Requirements: 8.1, 8.2, 10.6, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_
  - [ ] 2.2 Estado otimista com reversão em Publicar, Despublicar e interruptores
    - Criar `nexo/src/app/core/acao-otimista.ts` (`executarOtimista` com `signal`)
    - Aplicar ao Publicar e Despublicar do Catálogo (`catalogo.ts` e `catalogo.html`, linha 119) e aos interruptores de configurações (`settings-store.ts` e telas `configuracao-*`)
    - Reverter o estado e mostrar erro em português se a chamada falhar; usar `aria-busy` e `role="alert"`
    - _Requirements: 8.3, 8.4, 8.7, 8.10_
  - [ ] 2.3 Loading imediato em Salvar e Enviar
    - Em `meus-conteudos` (Publicar agora e Salvar alterações), chat (enviar), `quiz-desafio` (enviar respostas), login (Entrar), trocar-senha e formulários de configuração: estado `salvando` ou `enviando` imediato, botão desabilitado com `aria-busy`, sem sucesso antes da resposta, texto preservado em caso de erro
    - _Requirements: 8.5, 8.6, 8.7, 8.10_
  - [ ] 2.4 Diretiva de ripple e aplicação
    - Criar `nexo/src/app/core/nx-ripple.ts` (diretiva standalone `[nxRipple]` e função pura `origemDoToque`), com `transform` e `opacity` em `--nx-dur-base`, remoção no `animationend`, e escurecimento sem movimento sob movimento reduzido
    - Aplicar à lista de Alertas (equivalente de notificações), aos contatos e às mensagens do chat, às linhas de conteúdo e matérias do Catálogo e de Meus Conteúdos, aos cards e aos botões `.gradient-btn` e `.btn`
    - Registrar a divergência "lista de notificações" na tabela
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8_
  - [ ] 2.5 Escrever os testes do grupo 2
    - `nx-ripple.spec.ts` (origem do toque em cantos diferentes, sem `<span>` com movimento reduzido), `acao-otimista.spec.ts` (sucesso, falha com reversão, chamadas seguidas), testes do Catálogo (reversão ao falhar) e CSS (`:active` com tokens, achatar sem propriedade proibida)
    - _Requirements: 5.6, 8.3, 8.4, 20.1_
  - [ ] 2.6 Fechar o grupo 2
    - Criar `anim-feedback40.mjs` (toque por `Input.dispatchTouchEvent`, primeiro quadro com mudança de estilo, meta de 40 ms ou menos) e testar publicar com rede lenta e com falha simulada
    - `npm run test:ci`, `npm run build`, verificação em 390 px e 1280 px, claro e escuro; evidências em `animacoes\grupo2\`
    - Registrar na Documentacao (SPEC 6, 20 e 3) e commit: `FEAT: feedback imediato, achatar e esticar e ripple no toque`
    - _Requirements: 8.8, 8.9, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11, 23.5_

- [ ] 3. Grupo 3: SPEC 2 (exagero), SPEC 5 (efeito elástico) e SPEC 12 (destaque do diferente)
  - [ ] 3.1 Exagero
    - Em `movimento.scss`, criar `@keyframes nx-exagero` e `.nx-exagero` (`--nx-escala-exagero`, `--nx-dur-base`, `--nx-ease-out`, até 300 ms)
    - Aplicar ao selo de estado de Publicar e Despublicar, ao marcador de `btn-concluir` em `disciplina-detalhe` e aos selos `badge-compliance` e `priority-tag` quando o valor muda (classe reaplicada por `signal`, reiniciando a animação)
    - Registrar as divergências de curtir e favoritar e de selo de notificação
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_
  - [ ] 3.2 Efeito elástico
    - Em `movimento.scss`, criar `.nx-elastico` com `--nx-ease-elastic` e `--nx-dur-slow`, aplicar ao botão de `.custom-switch` (`settings-base.scss`, passando a `role="switch"` e `aria-checked`), ao selo de estado do Publicar e ao controle de troca de tema, sem animar as cores da página
    - Garantir resposta a toques rápidos
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_
  - [ ] 3.3 Destaque do diferente
    - Criar `.nx-destaque` e aplicar ao item ativo do menu, à matéria selecionada (Catálogo e Meus Conteúdos) e ao conteúdo atual do leitor; um por grupo, com barra lateral e `aria-current`
    - Registrar as divergências "destaque recomendado" e "badge novo" como NÃO APLICÁVEL
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_
  - [ ] 3.4 Escrever os testes do grupo 3
    - Testes de CSS (exagero com `transform`, 300 ms ou menos, `aria-checked`) e dos componentes (um único `aria-current` por grupo; três acionamentos seguidos terminam no estado final)
    - _Requirements: 4.4, 4.5, 7.5, 14.3, 14.5_
  - [ ] 3.5 Fechar o grupo 3
    - `npm run test:ci`, `npm run build`; Verificador_CDP: favoritar 3x seguidas (equivalente: publicar e despublicar), ligar e desligar 3x o interruptor, `.selecionada[aria-current]` único no Catálogo; claro e escuro, 390 px e 1280 px; evidências em `animacoes\grupo3\`
    - Registrar na Documentacao (SPEC 2, 5 e 12) e commit: `FEAT: exagero, efeito elástico e destaque do item atual`
    - _Requirements: 14.7, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11_

- [ ] 4. Grupo 4: SPEC 9 (entradas e saídas), SPEC 14 (interrupção) e SPEC 16 (profundidade)
  - [ ] 4.1 Menu lateral por `transform` e `opacity`
    - Em `styles.scss` (linhas 133 a 170) e `app.scss`, trocar a transição de `margin-left`, `width` e `max-width` por `transform` e `opacity` em `--nx-dur-base`, nos dois sentidos; o fundo escurecido anima `opacity`; desktop sem animar a margem do conteúdo (registrar a mudança de visual na Documentacao)
    - O estado vem de `menuAberto()` (signal já existente), sem temporizadores em cadeia
    - _Requirements: 3.5, 11.1, 15.1, 15.4, 15.5_
  - [ ] 4.2 Modais, avisos, mensagens e dropdowns com entrada e saída
    - Criar as classes `.nx-modal-entra` e `.nx-modal-sai` e aplicar `animate.enter` e `animate.leave` (ou classe por `signal`) em `apagar-janela`, `detalhe-modal`, `aviso-versao`, mensagens de sucesso e erro do Catálogo, `dropdown-menu-custom` e `menu-usuario`
    - Entrada de telas de detalhe por `opacity` e `transform` em `--nx-dur-slow`; remoção do DOM no fim da saída, com timeout de segurança de 600 ms
    - Registrar a divergência "toast não existe" e não criar componente
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8_
  - [ ] 4.3 Profundidade por camada de sombra
    - Criar `.nx-camada-sombra` e aplicar a cards, botões, ao menu aberto e ao `aviso-versao`: pressionar ou focar sobe `translateY(-4px)` e a `opacity` da camada; fundo escurecido em todo modal; sombra nunca some de repente
    - Substituir `transition` de `box-shadow` em `nexo-tokens.scss` (linha 172) e nos SCSS de componentes
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_
  - [ ] 4.4 Garantir interrupção das animações
    - Revisar menu, interruptores e transições de lista: sem estados presos, no máximo uma animação ativa por elemento e propriedade
    - Criar `anim-interrupcao.mjs` (3 toques rápidos no menu, 5 no interruptor, navegação no meio da transição; `getAnimations().length === 0` em até 600 ms)
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_
  - [ ] 4.5 Escrever os testes do grupo 4
    - Testes de CSS (sem `margin-left` nem `width` em `transition` da sidebar; sem `box-shadow` em `transition`), de componente (modal permanece até a saída terminar; foco) e do menu (alterna `menuAberto` três vezes e termina no estado do último toque)
    - _Requirements: 3.5, 11.6, 15.1, 17.6_
  - [ ] 4.6 Fechar o grupo 4
    - `npm run test:ci`, `npm run build`; Verificador_CDP (abrir e fechar menu, modal e aviso; `transition-property` sem `box-shadow`; interrupção); claro e escuro, 390 px e 1280 px; evidências em `animacoes\grupo4\`
    - Registrar na Documentacao (SPEC 9, 14 e 16) e commit: `FEAT: entradas e saídas suaves, animações interrompíveis e profundidade`
    - _Requirements: 17.6, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11_

- [ ] 5. Grupo 5: SPEC 4 (escalonamento), SPEC 11 (movimento em curva) e SPEC 15 (ação secundária)
  - [ ] 5.1 Escalonamento de listas
    - Em `movimento.scss`, criar `.nx-entrada` e `@keyframes nx-entrada` (`opacity` e `translateY(var(--nx-dist-2))`), com `animation-delay: min(calc(var(--i) * var(--nx-atraso-item)), 250ms)` e `both`
    - Aplicar com `[style.--i]="$index"` e `track` por id em Meus Conteúdos, Catálogo, Alertas, mensagens do chat, matérias, conteúdos de `disciplina-detalhe` e listas de inscrições; só os itens novos de "Carregar mais" animam
    - Substituir a entrada `nx-rise` por colunas (70 ms por item) pelo token e pelo limite de 250 ms de atraso
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_
  - [ ] 5.2 Movimento em curva
    - Criar keyframes de dois eixos (`translate` em X e Y com `scale` pequena) para a entrada do menu e de cards; usar os easings dos tokens
    - Registrar as divergências de botão flutuante e arrastar e soltar
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_
  - [ ] 5.3 Follow-through
    - Itens do menu seguem o painel com `--nx-atraso-secundario` (50 a 80 ms) e o texto dos selos segue a escala do selo
    - Registrar a divergência "arrastar card"
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_
  - [ ] 5.4 Escrever os testes do grupo 5
    - Testes de CSS (`--i` e o limite de atraso; durações de token) e de componente (item já exibido não reanima ao rolar; "Carregar mais" acrescenta apenas itens novos)
    - _Requirements: 6.2, 6.4, 6.5, 16.3_
  - [ ] 5.5 Fechar o grupo 5
    - `npm run test:ci`, `npm run build`; Verificador_CDP (stagger de Meus Conteúdos e Catálogo em até 500 ms; FPS a 390 px com CPU 4x); evidências em `animacoes\grupo5\`
    - Registrar na Documentacao (SPEC 4, 11 e 15) e commit: `FEAT: escalonamento de listas, movimento em curva e ação secundária`
    - _Requirements: 3.9, 6.2, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11_

- [ ] 6. Grupo 6: SPEC 7 (antecipação), SPEC 10 (continuidade) e SPEC 17 (frequência de uso)
  - [ ] 6.1 Antecipação
    - Classe `.menu-abrindo` com recuo de `--nx-dist-1` por 100 ms (`--nx-dur-antecipacao`) antes do deslize do menu, e recuo no item movido pelas setas Subir e Descer do Catálogo; a ação principal não espera o recuo
    - Omitir sob movimento reduzido; registrar as divergências "arrastar card", "puxar para atualizar" e "deslizar entre abas" como NÃO APLICÁVEL
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [ ] 6.2 Continuidade com View Transitions
    - Em `app.config.ts`, acrescentar `withViewTransitions()` (e `withInMemoryScrolling` com restauração de rolagem)
    - `materias.html` e `disciplina-detalhe.html`: `view-transition-name` único por instante (`materia-<id>`, `conteudo-<id>`) definido por `signal` no item clicado; `::view-transition-*` em `--nx-dur-slow`, só `transform` e `opacity`; fallback silencioso e sem transição sob movimento reduzido
    - Registrar as divergências "card do Catálogo para detalhe", "notificação para tela" (NÃO APLICÁVEL) e "imagem de conteúdo"
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10_
  - [ ] 6.3 Confirmação clara e velocidade por frequência
    - Criar `nexo/src/app/core/confirmacao/` (standalone, OnPush, foco preso e devolução ao botão) e usá-lo para Despublicar no Catálogo, reaproveitando o padrão de `apagar-janela` do chat; entrada em `--nx-dur-slow`
    - Ações frequentes (abrir conteúdo, enviar mensagem) em `--nx-dur-fast`
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7_
  - [ ] 6.4 Escrever os testes do grupo 6
    - `app.config.spec.ts` (`withViewTransitions`), componente de confirmação (cancelar mantém o estado, foco), nomes de transição únicos e testes do menu (antecipação não atrasa a ação)
    - _Requirements: 9.4, 12.1, 12.5, 18.5, 18.6_
  - [ ] 6.5 Fechar o grupo 6
    - `npm run test:ci`, `npm run build`; Verificador_CDP (abrir matéria e voltar sem salto; despublicar com confirmação; navegador sem suporte via desativação da API); evidências em `animacoes\grupo6\`
    - Registrar na Documentacao (SPEC 7, 10 e 17) e commit: `FEAT: antecipação, continuidade entre telas e confirmação de ações raras`
    - _Requirements: 12.4, 12.6, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11_

- [ ] 7. Grupo 7: SPEC 8 (Lei de Fitts), SPEC 18 (regra do pico e do fim) e SPEC 21 (Lei de Hick)
  - [ ] 7.1 Auditar e garantir alvos de 44 px
    - Criar `anim-alvos44.mjs` e medir menu, chat e Meus Conteúdos a 390 px; corrigir qualquer alvo menor com padding ou pseudo-elemento; conferir que feedback, achatar e exagero não reduzem a área; manter 8 px entre alvos adjacentes
    - Registrar as posições do botão de enviar e do menu em relação ao polegar sem mover elementos
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_
  - [ ] 7.2 Pico e fim dos fluxos
    - Publicar conteúdo (`meus-conteudos`): confirmação com ícone e animação em `--nx-dur-base`; desafio (`quiz-desafio`): placar e XP animados; chat: mensagem enviada com entrada curta; login: confirmação visual em até 400 ms sem tela vazia; erros com causa e ação possível
    - `role="status"` na confirmação e `role="alert"` no erro; sem animação sob movimento reduzido
    - Registrar "onboarding" como NÃO APLICÁVEL
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9_
  - [ ] 7.3 Menu com poucas opções e formulário com "Mais opções"
    - `menu-itens.ts`: criar `MENU_AGRUPADO` (6 principais e o restante em "Mais" para diretor e professor); `menu.html`: item "Mais" com `aria-expanded` e `aria-controls`, expansão por `opacity` e `transform`
    - `meus-conteudos.html`: título e conteúdo visíveis; "Resumo", "Na prática" e "Tempo de leitura" em "Mais opções"
    - Sem criar filtros no Catálogo nem em Meus Conteúdos (registrar a divergência)
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6_
  - [ ] 7.4 Escrever os testes do grupo 7
    - Atualizar `menu-itens.spec.ts` e `menu.spec.ts` (principais até 7, união igual à lista original, "Mais" acessível por teclado), testes de `quiz-desafio` e `meus-conteudos` (confirmação com `role="status"`, erro com `role="alert"`)
    - _Requirements: 19.6, 21.7, 21.8_
  - [ ] 7.5 Fechar o grupo 7
    - `npm run test:ci`, `npm run build`; Verificador_CDP (alvos de 44 px, itens do menu por perfil e rotas alcançáveis por "Mais", fluxos de publicar, desafio e chat); evidências em `animacoes\grupo7\`
    - Registrar na Documentacao (SPEC 8, 18 e 21) e commit: `FEAT: alvos de toque, fim de fluxo marcante e menus com menos opções`
    - _Requirements: 21.7, 22.1, 22.2, 22.8, 22.9, 22.10, 22.11_

- [ ] 8. Verificação final e documentação
  - [ ] 8.1 Verificação geral nas telas principais
    - Verificador_CDP completo: login, menu, Meus Conteúdos, Catálogo, chat e configurações, em 390 px e 1280 px, tema claro e escuro, com e sem `prefers-reduced-motion`, com toques rápidos seguidos; FPS e long tasks a 390 px com CPU 4x; alvos de 44 px; primeiro feedback em 40 ms ou menos
    - Evidências em `animacoes\final\`
    - _Requirements: 3.8, 3.9, 23.3, 23.4, 23.5, 23.6, 23.7, 23.8, 23.9_
  - [ ] 8.2 Documentar o resultado
    - Em `DOCUMENTACAO-PROJETO-APLICADO.md`, completar a seção "Animações": tabela de tokens, durações por seletor, decisões, divergências, itens NÃO APLICÁVEIS, medições, resultado por SPEC (OK, FALHOU ou NÃO TESTADO) e as pendências humanas (celular Android real a 60 fps e preferência de movimento do sistema operacional real)
    - Registrar budgets: medido, e qualquer aumento (máximo de 20%)
    - _Requirements: 2.6, 22.3, 22.8, 22.10_
  - [ ] 8.3 Fechar a entrega
    - `npm run test:ci` e `npm run build` finais em `nexo/`
    - Commit na branch `31`: `FEAT: documenta e verifica as animações do Nexo`
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.11, 22.12, 22.13_

- [ ] 9. Checkpoint final
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Ordem obrigatória: grupo 1 (SPEC 19 e 13) antes de todos; os demais grupos seguem a ordem numérica.
- Todos os sub-itens de teste são obrigatórios, porque cada grupo precisa terminar com testes e build verdes.
- Não há tarefas de teste de propriedade: o design não tem seção Correctness Properties (feature de CSS, estados de interface e medição).
- Itens NÃO APLICÁVEIS previstos: curtir e favoritar (usa-se o equivalente), lista de notificações (usa-se Alertas), arrastar card, puxar para atualizar, deslizar entre abas, botão flutuante, notificação para tela, imagem de conteúdo no Catálogo, destaque recomendado, badge "novo" e onboarding.
- Pendente humano: 60 fps em celular real e a preferência de movimento do sistema operacional real.
- Cada commit segue `FEAT: descrição em português` na branch `31`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.6"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["1.7"] },
    { "id": 6, "tasks": ["2.1"] },
    { "id": 7, "tasks": ["2.2"] },
    { "id": 8, "tasks": ["2.3"] },
    { "id": 9, "tasks": ["2.4"] },
    { "id": 10, "tasks": ["2.5"] },
    { "id": 11, "tasks": ["2.6"] },
    { "id": 12, "tasks": ["3.1"] },
    { "id": 13, "tasks": ["3.2"] },
    { "id": 14, "tasks": ["3.3"] },
    { "id": 15, "tasks": ["3.4"] },
    { "id": 16, "tasks": ["3.5"] },
    { "id": 17, "tasks": ["4.1"] },
    { "id": 18, "tasks": ["4.2"] },
    { "id": 19, "tasks": ["4.3"] },
    { "id": 20, "tasks": ["4.4"] },
    { "id": 21, "tasks": ["4.5"] },
    { "id": 22, "tasks": ["4.6"] },
    { "id": 23, "tasks": ["5.1"] },
    { "id": 24, "tasks": ["5.2"] },
    { "id": 25, "tasks": ["5.3"] },
    { "id": 26, "tasks": ["5.4"] },
    { "id": 27, "tasks": ["5.5"] },
    { "id": 28, "tasks": ["6.1"] },
    { "id": 29, "tasks": ["6.2"] },
    { "id": 30, "tasks": ["6.3"] },
    { "id": 31, "tasks": ["6.4"] },
    { "id": 32, "tasks": ["6.5"] },
    { "id": 33, "tasks": ["7.1"] },
    { "id": 34, "tasks": ["7.2"] },
    { "id": 35, "tasks": ["7.3"] },
    { "id": 36, "tasks": ["7.4"] },
    { "id": 37, "tasks": ["7.5"] },
    { "id": 38, "tasks": ["8.1"] },
    { "id": 39, "tasks": ["8.2"] },
    { "id": 40, "tasks": ["8.3"] }
  ]
}
```
