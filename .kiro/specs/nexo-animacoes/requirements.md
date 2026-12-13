# Requirements Document

## Introduction

Esta spec leva ao Nexo os 19 princípios de animação do reel de ericsampx, conforme as seções "Contexto" e "SPEC 2" a "SPEC 21" do arquivo `.kiro/specs/_fonte/specs-animacao-nexo-2026-12-09.md` (texto original do usuário, 09/12/2026). A SPEC 1 (cor do menu do diretor) e os Blocos B, C e D ficam fora desta spec.

Código de referência: `C:\nexo-angular-31`, branch `31`. O front-end fica em `nexo/` (Angular 21 sem zone.js: estado que muda após uma operação assíncrona precisa ser `signal`). Os tokens de design ficam em `nexo/src/styles/nexo-tokens.scss` e `nexo/src/styles.scss`.

**Regra geral (do Contexto da fonte).** Animar somente `transform` e `opacity` (nunca `width`, `height`, `top`, `left`, `margin` nem propriedade que force reflow), respeitar `prefers-reduced-motion` e verificar em ~390 px e em desktop. A propriedade `filter` só entra onde a fonte pede.

### Decisões

1. **Ordem de implementação.** SPEC 19 (tokens de animação e `prefers-reduced-motion`) vem PRIMEIRO, por ser a base. Depois a SPEC 13 (escala de duração). Depois as demais, agrupadas em commits pequenos de 2 a 4 SPECs (ver `tasks.md`).
2. **Conflito com a spec anterior `nexo-mobile-desempenho`.** A SPEC-19 antiga desligou as animações de entrada até 768 px, e o teste `nexo/src/app/core/mobile-css.spec.ts` garante isso. As SPECs novas, mais recentes, pedem animações também no mobile (~390 px) a 60 fps. **As novas prevalecem**, com estas travas: somente `transform` e `opacity` (e `filter` só onde a fonte pede); durações vindas dos tokens; nada acima de 500 ms, exceto skeleton e loading; sombra nunca animada diretamente (anima-se `opacity` ou `transform` de uma camada de sombra); `prefers-reduced-motion` e a opção existente `.sem-animacoes` desligam tudo; os alvos de toque de 44 px continuam. Os testes antigos de `mobile-css.spec.ts` são atualizados de acordo (Requirement 3).
3. **Nada de funcionalidade de produto inventada só para animar.** Antes de cada requisito o lugar citado foi conferido no código. Quando existe, a animação se aplica. Quando não existe, aplica-se ao equivalente mais próximo que exista, registrado em "Divergências encontradas no código". Sem equivalente, o item fica NÃO APLICÁVEL, com motivo.
4. **SPEC 6 (40 ms).** Todo botão de ação tem feedback visual imediato em `:active`, com escala vinda de token. Atualização otimista com reversão só onde a ação é reversível e segura (publicar e despublicar, interruptores de configuração). Salvar e enviar mostram estado imediato e loading, sem fingir sucesso.
5. **SPEC 10.** Usa a View Transitions API pelo router do Angular (`withViewTransitions`), com `view-transition-name` nos elementos compartilhados. Sem suporte do navegador, o fallback é silencioso. Respeita `prefers-reduced-motion`.
6. **Budgets do `angular.json`.** Sem biblioteca de animação nova: só CSS e o que o Angular já tem. Se um budget precisar subir, no máximo 20% acima do medido, com registro na Documentacao.
7. **Interpretação de "só transform e opacity".** Ficam proibidos nas transições e keyframes: propriedades de layout (`width`, `height`, `top`, `left`, `right`, `bottom`, `margin*`, `padding*`, `max-width`, `max-height`, `flex*`) e `box-shadow`. Transições de cor de pintura (`color`, `background-color`, `border-color`, `outline-color`) em hover e foco continuam permitidas, com duração de token, porque não causam reflow e a troca de tema depende delas. Qualquer outra propriedade exige exceção registrada. O skeleton (`esqueleto-brilho`, que anima `background-position`) é exceção de loading, mantida e registrada.
8. **Itens do Bloco D.** D-1 a D-6 não fazem parte desta spec. A SPEC 17 e a SPEC 9 aqui continuam valendo; onde um item do Bloco D colidir (por exemplo, D-6 pede menu sem animação), a fonte determina que o Bloco D não duplique estas SPECs, então prevalece o texto da SPEC 9 e da SPEC 17.

### Divergências encontradas no código

Conferência feita em `C:\nexo-angular-31\nexo\src` antes de redigir os requisitos.

| Item | O que foi conferido | Resultado | Adaptação |
| SPEC 11 | Botão flutuante e arrastar e soltar | Não existem no Nexo (nenhum botão flutuante nem lista reordenável por arraste; a ordem do Catálogo usa as setas Subir e Descer). | NÃO APLICÁVEL. O movimento em curva (`nx-curva`) vai na entrada do menu e do cartão de detalhe. |
| SPEC 15 | Arrastar card | Não existe arrastar card. | NÃO APLICÁVEL. Follow-through nos itens do menu e no ícone do selo. |
| SPEC 7 | Arrastar card, puxar para atualizar e deslizar entre abas | Nenhum dos três existe no Nexo (a ordem do Catálogo usa as setas; não há pull-to-refresh nem abas deslizantes). | NÃO APLICÁVEL. A antecipação vale para o menu e para as setas Subir e Descer. |
| SPEC 10 | Card do Catálogo para detalhe, notificação para tela e imagem de conteúdo | O Catálogo não tem tela de detalhe, não existe tela de notificações e os conteúdos não têm imagem. | Card de Minhas Matérias para `disciplina-detalhe` (`materia-<id>`) e cartão de conteúdo para o leitor (`conteudo-<id>`). Notificação para tela e imagem: NÃO APLICÁVEL. |
| SPEC 17 | Confirmação de ação rara | Só o chat tinha uma janela de confirmação (`apagar-janela`, sem foco preso). Despublicar no Catálogo agia direto. | `core/confirmacao/` novo, usado em Despublicar; o chat não foi alterado. |
|---|---|---|---|
| SPEC 19 | Tokens de animação | Existe só `--nx-ease: cubic-bezier(0.2, 0.8, 0.2, 1)` em `nexo-tokens.scss` (linha 11). Durações são literais soltos: 22 ocorrências de `transition`/`animation` em `styles.scss`, 10 em `nexo-tokens.scss` e dezenas em SCSS de componentes (por exemplo 8 em `meus-niveis-notas.scss`, 7 em `login.scss` e em `chat.scss`). | Criar a escala de tokens e migrar todos os literais (Requirement 1 e 2). |
| SPEC 19 | `prefers-reduced-motion` | Existe só em trechos: `styles.scss` (esqueleto, linha 860) e `nexo-tokens.scss` (linha 261, apenas para o escopo do redesign). `.sem-animacoes` zera `transition-duration` e `animation-duration` globalmente (`styles.scss`, linha 569). | Criar regra global de movimento reduzido equivalente à `.sem-animacoes`. |
| SPEC 13 | Duração de keyframes | `nx-rise` 500 ms (colunas, ao limite), `nx-draw` 600 ms (barras de progresso), `nx-pop` 400 ms, sidebar 280 ms, esqueleto 1,2 s (loading, permitido). | `nx-draw` e `nx-pop` migram para tokens; `nx-rise` vai para 350 ms. |
| Regra geral | Animação de layout | A sidebar anima `margin-left`, `width` e `max-width` (`styles.scss`, linhas 141 e 166), o que força reflow. O esqueleto anima `background-position`. | Sidebar passa a deslizar por `transform` (mobile) e a reflow do conteúdo desktop deixa de ser animada. Esqueleto fica como exceção de loading. |
| Mobile | Teste antigo | `core/mobile-css.spec.ts` exige `animation: none !important` para `.main-content .row > [class*='col']`, `.login-form` etc. em `max-width: 767.98px`, e `hover` com `transform: none`. `nexo-tokens.scss` (linhas 279 a 302) implementa isso. | Remover essa regra de desligamento e reescrever o teste (Requirement 3). Mantém-se o token `--nx-shadow-mobile` (sombra de 6 px) e os 44 px. |
| SPEC 2 | Curtir e favoritar conteúdo | NÃO EXISTE. Nenhuma ocorrência de `curtir`, `favorit` ou ícone de coração/estrela no sprite. | Equivalente: botão Publicar e Despublicar no Catálogo (`catalogo.html`, linha 119) e botão de concluir conteúdo (`disciplina-detalhe.html`, linha 123, classe `btn-concluir`). |
| SPEC 2 | Selo de notificação | NÃO EXISTE selo numérico de notificação. Existem `badge-compliance` (contagem "N/M no ar" na lista de matérias do Catálogo) e `priority-tag` na tela de Alertas do diretor. | Equivalente: selo `badge-compliance` e `priority-tag` quando o valor muda. |
| SPEC 3 | Lista de notificações | NÃO EXISTE tela de notificações. Existe a tela de Alertas (`alertas.html`, lista de `alerta of alertas()`). "Notificações" no código são só preferências de configuração. | Equivalente: lista de Alertas do diretor. |
| SPEC 3, 4 | Itens de lista | Existem: matérias e conteúdos do Catálogo, Meus Conteúdos, contatos e mensagens do chat, matérias, conteúdos de `disciplina-detalhe`, alertas. | Aplicar nesses. |
| SPEC 4 | Turmas | Não há lista de "turmas" como tela; há `materias` (`materias.html`) e listas em `inscricoes` e `gestao-evasao`. | Aplicar em `materias` e nas listas existentes. |
| SPEC 5 | Interruptores | Existe `.custom-switch` em `configuracoes/settings-base.scss` (linha 68). Publicar e Despublicar é botão, não interruptor. Não há seletor de troca de tema com marca própria em HTML (tema é aplicado por `aplicarTema()` em `settings-store.ts`). | Aplicar o elástico ao `.custom-switch`; no Publicar e Despublicar, ao selo de estado. Filtro do Catálogo: só a troca de matéria. |
| SPEC 7, 15 | Arrastar card, puxar para atualizar, deslizar entre abas | NÃO EXISTEM. Nenhum `cdkDrag`, `touchmove`, `pointerdown`, `swipe` ou pull-to-refresh. A reordenação do Catálogo usa botões Subir e Descer. | Gesto de arrastar fica NÃO APLICÁVEL. Antecipação e follow-through aplicam-se à abertura do menu lateral e à reordenação por botões. |
| SPEC 7 | Botão flutuante | NÃO EXISTE botão flutuante (nenhum `fab` nem `floating`). | SPEC 11 aplica-se ao menu lateral e ao aviso de versão. |
| SPEC 9 | Menu, modal, toast, dropdown, detalhe | Menu lateral existe (`app.html`, `menuAberto`, `menu-travado`). Modais existem: `apagar-janela` (`chat.html`, linha 185) e `detalhe-modal` (`avaliacoes`, `inscricoes`, `gestao-evasao`). Toast NÃO EXISTE como componente; o equivalente é `aviso-versao` (`app/aviso-versao/`) e as mensagens `acaoSucesso` do Catálogo. Dropdown: `dropdown-menu-custom` e `menu-usuario`. | Aplicar nos existentes; não criar componente de toast. |
| SPEC 10 | Card do Catálogo para o detalhe | O Catálogo é uma lista de linhas (`conteudo-row`) sem rota de detalhe; o detalhe do conteúdo existe em `disciplina/:id` (`disciplina-detalhe`) para o aluno. Alertas não têm rota de destino. | Continuidade: Matérias (`materias`) para `disciplina/:id` e linha de conteúdo para o leitor de `disciplina-detalhe`. Notificação para tela: NÃO APLICÁVEL. |
| SPEC 10 | `withViewTransitions` | `app.config.ts` usa `provideRouter(routes, withComponentInputBinding())`, sem transições. | Acrescentar `withViewTransitions`. |
| SPEC 10 | Imagem de conteúdo no Catálogo | NÃO EXISTE imagem nos conteúdos. As imagens existentes são foto de perfil, avatares do chat e anexos de imagem do chat. | Elemento compartilhado é o título. |
| SPEC 12 | Destaque do Catálogo, badge "novo" | O Catálogo tem a matéria selecionada (`.selecionada`) e `fora-do-ar`. Não há "recomendado" nem badge "novo". | Destaque aplica-se à matéria selecionada, ao item ativo do menu e ao conteúdo atual do leitor. Badge "novo": NÃO APLICÁVEL. |
| SPEC 16 | Elevação | Já há sombras e `hover` com `translateY` nos cards (`nexo-tokens.scss`, linha 172). Modais têm fundo escurecido (`.detalhe-overlay`, `styles.scss`, linha 599). | Padronizar por token e camada de sombra. |
| SPEC 17 | Excluir com confirmação | Existe confirmação ao apagar mensagem (`apagar-janela`). Excluir e despublicar conteúdo: o Catálogo despublica sem confirmação. | Acrescentar confirmação clara ao despublicar. |
| SPEC 18 | Fins de fluxo | Publicar (`meus-conteudos`: "Publicar agora"), concluir desafio (`quiz-desafio.html`, linha 32 e seguintes, com placar), enviar mensagem, login. Não há onboarding. | Onboarding: NÃO APLICÁVEL. |
| SPEC 21 | Opções visíveis | Menu do diretor tem 11 itens e o do professor 9 (`menu-itens.ts`); aluno 6; admin 6. Catálogo e Meus Conteúdos só têm troca de matéria, sem filtros. Formulário de criar conteúdo tem 5 campos. | Agrupar o excedente de 7 do menu em "Mais"; sem criar filtros. |
| Orçamento | Budgets | `angular.json`: `anyComponentStyle` com aviso em 7.766 bytes e erro em 8.472 bytes; `initial` com aviso em 543.373 bytes e erro em 592.770 bytes. | Respeitar; qualquer aumento fica limitado a 20% sobre o medido. |

| Execução, grupo 1 | Transições do Bootstrap | `$x: null` não vale para variável com `!default` (o Bootstrap sobrescreve). Havia `box-shadow`, `width` e `height` vindos de `$btn-transition`, `$input-transition`, `$transition-collapse` e `$progress-bar-transition`. | Sobrescritos em `bootstrap-enxuto.scss` com tokens ou `none`. |
| Execução, grupo 1 | Recuo do conteúdo com a barra aberta | `.main-content` (`styles.scss`) e o contêiner de `app.scss` ainda animam `margin-left`, `width` e `max-width`. | Mantidos com tokens até a tarefa 4.1; `animacao-tokens.spec.ts` os lista em `PENDENTE_GRUPO_4`. |
| Execução, grupo 1 | Barras de dados | `transition` de `width` e `height` em `dashboards`, `dashboard-professor`, `monitoramento-docente`, `relatorios-diretor` e `perfil-base`. | Removido (layout). As barras com `nx-draw` seguem animando por `scaleX`; as demais passam a mudar sem transição. |
| Execução, grupo 1 | Sombra dos cards | `transition` de `box-shadow` em `nexo-tokens.scss`, `login` e `meus-niveis-notas`. | Removido. A sombra troca no hover sem transição até a Camada_de_Sombra do grupo 4. |
| Execução, grupo 1 | Atrasos literais | `0,15 s`, `0,2 s` e `25 ms * i` em `animation`. | Tokens novos `--nx-atraso-entrada` (150 ms) e `--nx-atraso-barra-item` (25 ms). |
| Execução, grupo 2 | SPEC 6, `:active` por toque | No Chrome sem interface o `:active` por toque só liga depois do gesto; no Safari do iPhone exige ouvinte de toque. | `core/feedback-toque.ts` liga `[data-pressionado]` no `pointerdown` de toque; o CSS trata como `:active`. |
| Execução, grupo 2 | SPEC 6 e 20, `transform` único | Componentes definem `transform` no hover, com mais especificidade que a regra global. | Pressionar e achatar usam a propriedade `scale`, que compõe com o `transform` deles. |
| Execução, grupo 2 | SPEC 6, interruptores | O interruptor já mudava no toque e o PATCH (adiado em 600 ms) só registrava falha em `console.warn`. | `settings-store.ts` reverte a seção ao valor anterior e `configuracoes.html` mostra o erro em `role="alert"`. |
| Execução, grupo 2 | SPEC 6, chat | Mensagem de texto vai por WebSocket e aparece no eco; só anexos usam `enviando`. | Feedback do botão pelo `:active`; `aria-busy` ligado a `enviando()`. |
| Execução, grupo 2 | SPEC 3, lista de notificações | Não existe; o equivalente é a lista de Alertas do diretor. | `nxRipple` em `alert-card`. |
| Execução, grupo 3 | SPEC 2, curtir e favoritar | Não existe. | Exagero (`core/nx-exagero.ts`, `[nxExagero]`) no selo de estado do Publicar e Despublicar, em `btn-concluir`, em `badge-compliance` e em `priority-tag`. |
| Execução, grupo 3 | SPEC 2, selo de notificação | Não existe selo numérico. | Exagero no `badge-compliance` (contagem "N/M no ar" e estado "No ar") e no `priority-tag`. |
| Execução, grupo 3 | SPEC 5, troca de tema | O botão `.btn-tema` (login) e os dois botões de `menu-usuario` trocam o tema; não há interruptor de tema. | Ícones com `.nx-elastico`: o do login recua ao pressionar e volta com overshoot; o do tema ativo no menu cresce com overshoot. As cores da página seguem sem transição (`trocando-tema`). |
| Execução, grupo 3 | SPEC 5, `.custom-switch` | É um `<input type="checkbox">`, não um botão. | `role="switch"` e `aria-checked` no `config-switch.ts`; o botão interno (`::before`) usa `--nx-ease-elastic` em `--nx-dur-slow`. |
| Execução, grupo 3 | SPEC 12, Meus Conteúdos | A matéria é escolhida num `<select>`, sem lista de matérias. | Matéria selecionada: NÃO APLICÁVEL. O destaque vai à linha de conteúdo em edição (`aria-current`). |
| Execução, grupo 3 | SPEC 12, conteúdo atual do leitor | O leitor mostra um só conteúdo (`article.reading-card`). | `aria-current="true"` e barra lateral, sem escala (cartão largo). Linhas largas (Meus Conteúdos) também ficam sem escala (`.nx-destaque-fixo`). |
| Execução, grupo 3 | SPEC 12, destaque recomendado e badge "novo" | Não existem. | NÃO APLICÁVEL. |
| Execução, grupo 3 | Verificação CDP | O ambiente bloqueou subir o backend e o servidor de arquivos (processos que abrem portas locais). | Grupos 3 e 4 sem medição no Chrome: NÃO TESTADO. Cobertos por testes de unidade e CSS. |
| Execução, grupo 4 | SPEC 9, recuo do conteúdo | `.main-content` (`styles.scss` e `app.scss`) animava `margin-left`, `width` e `max-width`. | Removido: o conteúdo muda de lugar de uma vez quando a barra abre ou fecha no desktop (mudança de visual registrada na Documentacao). A barra já deslizava por `transform` e ganhou `opacity`. `PENDENTE_GRUPO_4` saiu do `animacao-tokens.spec.ts`. |
| Execução, grupo 4 | SPEC 9, fundo escurecido do menu | O menu não tem fundo escurecido: no desktop empurra o conteúdo e no celular cobre a tela inteira. | Sem fundo a animar. O fundo escurecido de todo modal (`.detalhe-overlay` e `.apagar-fundo`) anima por `opacity`. |
| Execução, grupo 4 | SPEC 9, `dropdown-menu-custom` | Só existe como seletor em `nexo-tokens.scss`; nenhum template o usa. | Aplicado ao `dropdown-panel` de `menu-usuario` (o dropdown que existe). |
| Execução, grupo 4 | SPEC 9, timeout de segurança de 600 ms | `animate.leave` do Angular decide quando remover o nó (espera `animationend`, com limite próprio de 4 s). | Sem temporizador próprio. Todas as saídas duram 250 ms, bem abaixo do limite. |
| Execução, grupo 4 | SPEC 16, sombra do menu aberto | A barra rola (`overflow-y: auto`) e cortaria uma sombra própria. | `div.menu-camada-sombra` (decorativa, `aria-hidden`) em `app.html`, com `opacity` ligada a `.menu-aberto`; desligada no celular, onde a barra cobre a tela. |
| Execução, grupo 4 | SPEC 16, elevação e `:focus-within` | Cards grandes contêm formulários. | A elevação de `-4px` vale para `:active`, `[data-pressionado]` e `:focus-visible`; `:focus-within` só no `aviso-versao`. |
| Execução, grupo 2 | SPEC 20, cards e selos | Esticar um card largo em 5% desloca a borda dezenas de pixels; selos não são tocáveis. | Achatar completo nas ações e interruptores; cards `[role=button]` só com o feedback genérico. |

Divergências que só podem ser confirmadas na implementação são acrescentadas a esta tabela durante a execução.

## Glossary

- **Nexo**: Aplicação web educacional (front-end Angular 21 em `nexo/`, backend Spring Boot em `backend/`).
- **Tokens_de_Animacao**: Variáveis CSS `--nx-dur-*`, `--nx-ease*`, `--nx-dist-*`, `--nx-escala-*` e `--nx-atraso-*`, definidas em `nexo/src/styles/nexo-tokens.scss` junto aos tokens de cor.
- **Duracao_Micro**: Duração de micro-interação, de 150 ms a 250 ms.
- **Duracao_Transicao**: Duração de transição de tela, de 300 ms a 400 ms.
- **Limite_de_Duracao**: 500 ms, teto de qualquer animação que não seja Loading.
- **Loading**: Skeleton (`esqueleto`) e indicadores de carregamento, únicos autorizados a passar de 500 ms.
- **Movimento_Reduzido**: Preferência do sistema `prefers-reduced-motion: reduce`.
- **Modo_Sem_Animacoes**: Estado com a classe `sem-animacoes` aplicada em `html` ou `body` pela opção existente de configuração (`settings-store.ts`).
- **Propriedades_Permitidas**: `transform`, `opacity`, `filter` (só onde a fonte pede) e, em hover e foco, `color`, `background-color`, `border-color` e `outline-color` (Decisão 7).
- **Camada_de_Sombra**: Pseudo-elemento ou elemento irmão que carrega a sombra e tem `opacity` ou `transform` animados no lugar do `box-shadow`.
- **Feedback_Imediato**: Mudança visual do estado `:active` em até 40 ms após o toque ou clique.
- **Acao_Reversivel**: Ação sem efeito destrutivo que o usuário pode desfazer: publicar, despublicar e interruptores de configuração.
- **Menu_Lateral**: Barra lateral (`app-menu`, `.sidebar`) aberta e fechada por `menuAberto` em `app.ts`.
- **Mobile**: Largura de viewport de 390 px de referência, até 767,98 px.
- **Alvo_de_Toque**: Botão, link ou controle clicável.
- **Fluxo_Principal**: Publicar conteúdo, concluir desafio ou atividade, enviar mensagem e login.
- **Verificador_CDP**: Conjunto de scripts Node que controlam o Chrome sem interface por CDP usando WebSocket nativo, derivados de `nexo/scripts/` e de `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\`.
- **Evidencias**: Pasta `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\` com capturas e números brutos.
- **Suite_Front**: Testes de `npm run test:ci` em `nexo/`.
- **Build_de_Producao**: Resultado de `npm run build` em `nexo/`.
- **Documentacao**: Arquivo `DOCUMENTACAO-PROJETO-APLICADO.md` na raiz do repositório.

## Requirements

### Requirement 1: Tokens globais de animação e movimento reduzido

**User Story:** Como mantenedor, eu quero uma escala única de durações, easings e distâncias com opção de reduzir movimento, para que toda animação seja coerente, acessível e a 60 fps no celular.

#### Acceptance Criteria

1. THE Nexo SHALL definir em `:root` de `nexo/src/styles/nexo-tokens.scss` as durações `--nx-dur-feedback` (40 ms), `--nx-dur-fast` (150 ms), `--nx-dur-base` (250 ms), `--nx-dur-slow` (350 ms), `--nx-dur-antecipacao` (100 ms) e `--nx-dur-loading` (1200 ms).
2. THE Nexo SHALL definir em `:root` os easings `--nx-ease` (padrão, valor atual preservado), `--nx-ease-elastic` (com overshoot) e `--nx-ease-out` (saída suave).
3. THE Nexo SHALL definir em `:root` as distâncias `--nx-dist-1` (4 px), `--nx-dist-2` (8 px) e `--nx-dist-3` (16 px).
4. THE Nexo SHALL definir em `:root` os tokens de escala `--nx-escala-pressionado`, `--nx-escala-exagero` (1,25), `--nx-escala-achatar-x` (1,05) e `--nx-escala-achatar-y` (0,92) e os de atraso `--nx-atraso-item` (40 ms) e `--nx-atraso-secundario` (60 ms).
5. THE Nexo SHALL declarar todo valor de duração, atraso e easing de `transition` e `animation` por `var(--nx-...)`, sem valor literal em `ms`, `s` ou `cubic-bezier`.
6. WHILE o Movimento_Reduzido está ativo, THE Nexo SHALL zerar as durações de `transition` e `animation` em qualquer largura e deixar cada elemento no estado final.
7. WHILE o Modo_Sem_Animacoes está ativo, THE Nexo SHALL zerar as durações de `transition` e `animation` em qualquer largura.
8. WHILE o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THE Nexo SHALL exibir o Loading de forma estática.
9. THE Nexo SHALL reutilizar a classe `sem-animacoes` e a media query `prefers-reduced-motion` já existentes, sem criar um terceiro mecanismo.
10. WHEN um teste varre `nexo/src` (SCSS, CSS, HTML e estilos inline de TypeScript), THE Suite_Front SHALL falhar se encontrar duração, atraso ou easing literal em `transition`, `animation` ou `@keyframes` fora do arquivo de tokens e da lista de exceções registrada.
11. WHEN um teste lê o `@media (prefers-reduced-motion: reduce)` e a regra `.sem-animacoes`, THE Suite_Front SHALL verificar que ambos zeram `transition-duration` e `animation-duration` para todos os elementos.
12. WHERE uma classe do Bootstrap define `transition` com duração literal, THE Nexo SHALL sobrescrever essa duração com tokens ou registrar a exceção.

### Requirement 2: Tempo certo com escala de duração

**User Story:** Como usuário, eu quero que as animações tenham duração coerente, para que nada pareça lento nem brusco.

#### Acceptance Criteria

1. THE Nexo SHALL limitar cada micro-interação a uma duração entre 150 ms e 250 ms.
2. THE Nexo SHALL limitar cada transição de tela a uma duração entre 300 ms e 400 ms.
3. THE Nexo SHALL manter toda animação em 500 ms ou menos, exceto o Loading.
4. WHEN uma animação existente excede 500 ms, THE Nexo SHALL reduzi-la para um token da escala (`nx-draw` de 600 ms para `--nx-dur-slow`).
5. WHEN o Verificador_CDP lista `document.getAnimations()` e as durações computadas das telas principais, THE Nexo SHALL apresentar nenhuma duração acima de 500 ms fora do Loading.
6. THE Nexo SHALL registrar na Documentacao a lista de durações usadas, por seletor, com o token correspondente.
7. WHEN um teste varre as durações resolvidas dos tokens, THE Suite_Front SHALL falhar se `--nx-dur-fast`, `--nx-dur-base` ou `--nx-dur-slow` sair da escala 150, 250 e 350 ms.

### Requirement 3: Animações de entrada no mobile e propriedades permitidas

**User Story:** Como usuário de celular, eu quero as mesmas animações do desktop a 60 fps, para que o app pareça fluido sem pesar.

#### Acceptance Criteria

1. THE Nexo SHALL remover de `nexo-tokens.scss` a regra que aplica `animation: none !important` às animações de entrada até 767,98 px, mantendo `--nx-shadow-mobile` e os 44 px de altura mínima.
2. WHILE a largura do viewport é de 767,98 px ou menos, THE Nexo SHALL executar as animações de entrada, com as durações dos Tokens_de_Animacao.
3. THE Nexo SHALL animar somente as Propriedades_Permitidas em `transition` e em `@keyframes`, sem `box-shadow`, `width`, `height`, `top`, `left`, `right`, `bottom`, `margin*`, `padding*` nem `max-width`.
4. WHEN uma sombra precisa mudar com o estado, THE Nexo SHALL animar `opacity` ou `transform` de uma Camada_de_Sombra, nunca o `box-shadow`.
5. WHEN a sidebar abre ou fecha, THE Nexo SHALL animá-la por `transform` e `opacity`, sem animar `margin-left`, `width` nem `max-width`.
6. THE Nexo SHALL atualizar `nexo/src/app/core/mobile-css.spec.ts`: remover a expectativa de `animation: none !important` no mobile e acrescentar a expectativa de que as animações de entrada existem em 390 px com duração de token.
7. WHEN um teste varre `@keyframes` e `transition-property`, THE Suite_Front SHALL falhar se encontrar propriedade fora das Propriedades_Permitidas, exceto o skeleton registrado.
8. WHEN o Verificador_CDP emula 390 px e lê `document.getAnimations()` nas telas principais, THE Nexo SHALL mostrar apenas `transform`, `opacity` e as propriedades de cor permitidas nas animações em execução.
9. WHEN o Verificador_CDP rola a lista do Catálogo e o chat a 390 px com CPU 4x mais lenta, THE Nexo SHALL registrar FPS e long tasks, com meta de 55 FPS ou mais e nenhuma long task acima de 100 ms causada por animação.

### Requirement 4: Exagero

**User Story:** Como usuário, eu quero um pequeno exagero visível nas interações, para que eu perceba que a ação foi registrada.

#### Acceptance Criteria

1. WHEN o usuário aciona Publicar ou Despublicar no Catálogo, THE Nexo SHALL escalar o selo de estado até `--nx-escala-exagero` (1,25) e devolvê-lo ao tamanho original em até 300 ms.
2. WHEN o usuário conclui um conteúdo em `disciplina-detalhe` (botão `btn-concluir`), THE Nexo SHALL aplicar o mesmo exagero ao marcador de conclusão.
3. WHEN o valor de um selo `badge-compliance` ou `priority-tag` muda, THE Nexo SHALL aplicar o mesmo exagero ao selo.
4. THE Nexo SHALL animar o exagero somente por `transform`, usando `--nx-ease-out`.
5. WHEN o usuário aciona o mesmo controle 3 vezes seguidas, THE Nexo SHALL reiniciar a animação a partir do estado atual, terminar no tamanho original e permanecer responsivo.
6. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL trocar o exagero por mudança instantânea de estado.
7. WHERE curtir ou favoritar conteúdo não existe, THE Nexo SHALL registrar o item como divergência e aplicar o exagero ao equivalente listado na tabela de divergências.

### Requirement 5: Origem do toque

**User Story:** Como usuário, eu quero que o feedback nasça onde toquei, para que a resposta pareça física.

#### Acceptance Criteria

1. WHEN o usuário toca um botão, um item de lista ou um card, THE Nexo SHALL exibir um ripple cuja origem é o ponto do toque, em até 100 ms.
2. WHEN o usuário solta o toque, THE Nexo SHALL completar o fade do ripple em até `--nx-dur-base`.
3. THE Nexo SHALL animar o ripple somente por `transform` e `opacity`, sem criar nó fora do elemento tocado depois do fim da animação.
4. THE Nexo SHALL aplicar o ripple aos botões, aos itens da lista de Alertas, aos contatos e mensagens do chat, às linhas de conteúdo e matérias do Catálogo e de Meus Conteúdos e aos cards.
5. THE Nexo SHALL implementar o ripple como diretiva standalone com `signal`, sem biblioteca nova.
6. WHEN o usuário toca em cantos diferentes do mesmo botão, THE Nexo SHALL posicionar a origem do ripple no ponto tocado, com erro de no máximo 2 px.
7. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL trocar o ripple por escurecimento imediato sem movimento.
8. WHERE a lista de notificações não existe, THE Nexo SHALL registrar a divergência e aplicar o ripple à lista de Alertas.

### Requirement 6: Escalonamento

**User Story:** Como usuário, eu quero que os itens de uma lista entrem um depois do outro, para que a tela pareça organizada.

#### Acceptance Criteria

1. WHEN uma lista é exibida pela primeira vez, THE Nexo SHALL animar cada item com `opacity` e `translateY` de `--nx-dist-2`, com atraso de `--nx-atraso-item` por item.
2. THE Nexo SHALL limitar o conjunto visível a 500 ms de animação total, limitando o atraso acumulado a 250 ms.
3. THE Nexo SHALL aplicar o escalonamento a Meus Conteúdos, ao Catálogo, aos Alertas, às mensagens do chat, às matérias e aos conteúdos de `disciplina-detalhe`.
4. WHEN o usuário rola uma lista, THE Nexo SHALL manter sem nova animação os itens que já foram exibidos.
5. WHEN o usuário aciona "Carregar mais", THE Nexo SHALL animar apenas os itens acrescentados.
6. THE Nexo SHALL calcular o atraso por índice com uma propriedade CSS `--i`, sem temporizador em TypeScript.
7. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL exibir todos os itens no estado final.
8. WHERE existe lista de turmas, THE Nexo SHALL aplicar o escalonamento a ela; WHERE não existe, THE Nexo SHALL aplicá-lo às listas de matérias e inscrições e registrar a divergência.

### Requirement 7: Efeito elástico

**User Story:** Como usuário, eu quero que interruptores passem do ponto e voltem, para que a troca de estado seja inequívoca e agradável.

#### Acceptance Criteria

1. WHEN o usuário aciona um `.custom-switch` de configurações, THE Nexo SHALL mover o botão do interruptor com `--nx-ease-elastic` em até 350 ms, com overshoot de até 15% da distância.
2. WHEN o usuário aciona Publicar ou Despublicar, THE Nexo SHALL aplicar o efeito elástico ao selo de estado.
3. WHEN o tema muda, THE Nexo SHALL aplicar o efeito elástico ao controle que dispara a troca, sem animar as cores de toda a página (a troca atômica de `trocando-tema` permanece).
4. THE Nexo SHALL animar o efeito somente por `transform`.
5. WHEN o usuário alterna o mesmo controle 3 vezes seguidas, THE Nexo SHALL partir do estado atual a cada toque e terminar no estado final correspondente ao último toque.
6. THE Nexo SHALL manter o estado final legível sem depender do overshoot, por posição e por `aria-checked` ou rótulo.

### Requirement 8: Resposta rápida

**User Story:** Como usuário, eu quero que todo botão responda na hora, para que o app nunca pareça travado esperando a rede.

#### Acceptance Criteria

1. WHEN o usuário pressiona um botão de ação, THE Nexo SHALL aplicar o Feedback_Imediato com `transform: scale(var(--nx-escala-pressionado))` e `opacity` em até 40 ms.
2. THE Nexo SHALL cobrir com o Feedback_Imediato os botões Publicar, Salvar, Enviar mensagem, Entrar, Concluir, Enviar respostas e demais `button`, `.btn` e `.gradient-btn`.
3. WHEN o usuário aciona uma Acao_Reversivel, THE Nexo SHALL atualizar a interface de forma otimista antes da resposta do servidor.
4. IF a Acao_Reversivel falha, THEN THE Nexo SHALL reverter o estado visual para o anterior e exibir mensagem de erro em português.
5. WHEN o usuário aciona Salvar ou Enviar, THE Nexo SHALL mostrar o botão em estado de carregamento imediato e desabilitado, sem exibir sucesso antes da confirmação do servidor.
6. IF Salvar ou Enviar falha, THEN THE Nexo SHALL reabilitar o botão e exibir o erro sem perder o texto digitado.
7. WHILE uma ação aguarda a rede, THE Nexo SHALL manter o botão com rótulo de carregamento e `aria-busy="true"`.
8. WHEN o Verificador_CDP simula toque e mede o primeiro quadro com mudança de estilo, THE Nexo SHALL registrar tempo de 40 ms ou menos nos botões testados.
9. WHEN o Verificador_CDP aplica throttling de rede e falha simulada na publicação, THE Nexo SHALL mostrar o estado otimista, reverter e exibir o erro.
10. THE Nexo SHALL usar `signal` para o estado otimista e a reversão, compatível com Angular 21 sem zone.js.

### Requirement 9: Antecipação

**User Story:** Como usuário, eu quero um pequeno recuo antes do movimento principal, para que a ação pareça natural.

#### Acceptance Criteria

1. WHEN o usuário abre o Menu_Lateral, THE Nexo SHALL aplicar um recuo de `--nx-dist-1` na direção contrária ao movimento por 100 ms (token `--nx-dur-antecipacao`), antes do deslizamento principal.
2. WHEN o usuário aciona Subir ou Descer na reordenação do Catálogo, THE Nexo SHALL aplicar o recuo ao item movido.
3. THE Nexo SHALL somar a antecipação à duração da ação principal sem ultrapassar o Limite_de_Duracao.
4. THE Nexo SHALL executar a ação (abrir, mover) sem esperar o término do recuo.
5. WHERE arrastar card, puxar para atualizar ou deslizar entre abas não existem no código, THE Nexo SHALL registrar o gesto como NÃO APLICÁVEL e aplicar a antecipação à abertura do Menu_Lateral e à reordenação por botões.
6. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL omitir o recuo.

### Requirement 10: Lei de Fitts

**User Story:** Como usuário de celular, eu quero alvos de toque grandes, para que eu acerte o controle sem toque acidental.

#### Acceptance Criteria

1. WHILE a largura do viewport é de 767,98 px ou menos, THE Nexo SHALL manter todo Alvo_de_Toque com área de pelo menos 44 px por 44 px, incluindo menu, botões, interruptores, enviar do chat e ícones de ação.
2. WHEN o Verificador_CDP mede `getBoundingClientRect` dos Alvos_de_Toque no Menu_Lateral, no chat e em Meus Conteúdos a 390 px, THE Nexo SHALL registrar nenhum alvo menor que 44 px por 44 px.
3. WHERE um controle visual precisa ser menor, THE Nexo SHALL ampliar a área de toque por padding ou pseudo-elemento sem mudar o tamanho visual.
4. THE Nexo SHALL manter o botão de enviar do chat e o botão do menu em posição alcançável pelo polegar, na metade inferior ou na lateral da tela, sem mover elementos além do que já existe.
5. THE Nexo SHALL manter 8 px ou mais de espaço entre alvos adjacentes para evitar toque acidental.
6. WHEN as animações de feedback, achatar e exagero são aplicadas, THE Nexo SHALL preservar a área de toque original do alvo.

### Requirement 11: Entradas e saídas suaves

**User Story:** Como usuário, eu quero que menu, janelas e avisos entrem e saiam suavemente, para que a interface não pisque.

#### Acceptance Criteria

1. WHEN o usuário abre ou fecha o Menu_Lateral, THE Nexo SHALL animar `opacity` e `transform` em 250 ms, nos dois sentidos.
2. WHEN o usuário abre ou fecha um modal (`apagar-janela`, `detalhe-modal`), THE Nexo SHALL animar `opacity` e `transform` entre 200 ms e 300 ms, nos dois sentidos, incluindo o fundo escurecido.
3. WHEN o `aviso-versao` ou uma mensagem de sucesso ou erro aparece ou some, THE Nexo SHALL animar `opacity` e `transform` entre 200 ms e 300 ms, nos dois sentidos.
4. WHEN um dropdown (`dropdown-menu-custom`, `menu-usuario`) abre ou fecha, THE Nexo SHALL animar `opacity` e `transform` entre 200 ms e 300 ms.
5. WHEN o usuário abre uma tela de detalhe, THE Nexo SHALL animar a entrada por `opacity` e `transform` em duração de Duracao_Transicao.
6. THE Nexo SHALL manter o elemento de saída no DOM até o fim da animação de saída e então removê-lo, usando `animate.leave` do Angular ou classe controlada por `signal`.
7. WHERE toast não existe como componente, THE Nexo SHALL registrar a divergência e aplicar a entrada e saída ao `aviso-versao` e às mensagens existentes, sem criar componente de toast.
8. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL exibir e remover o elemento sem animação.

### Requirement 12: Continuidade

**User Story:** Como usuário, eu quero que o elemento tocado continue no lugar ao mudar de tela, para que eu não me perca.

#### Acceptance Criteria

1. THE Nexo SHALL registrar `withViewTransitions` em `provideRouter` de `nexo/src/app/app.config.ts`.
2. WHEN o usuário abre uma matéria a partir de `materias`, THE Nexo SHALL expandir o título e o ícone da matéria até o cabeçalho de `disciplina/:id` por `view-transition-name` único por item, com o restante em fade.
3. WHEN o usuário abre um conteúdo no leitor de `disciplina-detalhe`, THE Nexo SHALL expandir o título do conteúdo até o cabeçalho do leitor.
4. WHEN o usuário volta para a lista, THE Nexo SHALL restaurar a rolagem para a posição anterior e reverter a transição para o mesmo item.
5. THE Nexo SHALL usar um `view-transition-name` por elemento visível no mesmo instante, sem nomes repetidos na página.
6. IF o navegador não suporta a View Transitions API, THEN THE Nexo SHALL navegar normalmente, sem erro no console.
7. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL navegar sem transição.
8. THE Nexo SHALL limitar a transição a Duracao_Transicao e animar somente `transform` e `opacity` pelas regras `::view-transition-*`.
9. WHERE a navegação de notificação para a tela correspondente não existe, THE Nexo SHALL registrar o item como NÃO APLICÁVEL.
10. WHERE não há imagem de conteúdo no Catálogo, THE Nexo SHALL registrar a divergência e usar o título como elemento compartilhado.

### Requirement 13: Movimento em curva

**User Story:** Como usuário, eu quero trajetórias em arco, para que o movimento pareça natural.

#### Acceptance Criteria

1. THE Nexo SHALL aplicar curvas de Bézier dos Tokens_de_Animacao a toda animação que muda de posição.
2. WHEN o Menu_Lateral abre, THE Nexo SHALL combinar `translateX` com `translateY` de até `--nx-dist-1` em keyframes de dois eixos, formando um arco, dentro de Duracao_Transicao.
3. WHEN os itens de lista e cards entram, THE Nexo SHALL combinar `translateY` e `scale` pequena para formar a curva de entrada.
4. WHERE botão flutuante ou arrastar e soltar não existem, THE Nexo SHALL registrar a divergência e aplicar a curva ao Menu_Lateral e às transições de tela.
5. THE Nexo SHALL manter o tempo total de cada curva dentro da escala do Requirement 2.

### Requirement 14: Destaque do diferente

**User Story:** Como usuário, eu quero achar o item destacado de imediato, para que eu decida mais rápido.

#### Acceptance Criteria

1. THE Nexo SHALL destacar o item ativo do Menu_Lateral, a matéria selecionada do Catálogo e de Meus Conteúdos e o conteúdo atual do leitor com a cor do token `--nx-brand`, escala de até 1,03 e elevação por Camada_de_Sombra.
2. THE Nexo SHALL manter os demais itens do mesmo grupo neutros.
3. THE Nexo SHALL admitir um único destaque por grupo.
4. THE Nexo SHALL indicar o destaque também por marca não cromática (barra lateral, ícone ou peso da fonte), para não depender só de cor.
5. THE Nexo SHALL expor o estado atual com `aria-current` ou `aria-pressed`.
6. WHERE destaque recomendado e badge "novo" não existem, THE Nexo SHALL registrar o item como NÃO APLICÁVEL e destacar os elementos do critério 1.
7. WHEN o Verificador_CDP carrega o Catálogo, THE Nexo SHALL mostrar o destaque único na matéria selecionada, verificável pelo seletor `.selecionada[aria-current]`.

### Requirement 15: Animação interrompível

**User Story:** Como usuário, eu quero que toques rápidos e navegação no meio da animação não travem a tela, para que eu mantenha o controle.

#### Acceptance Criteria

1. WHEN o usuário toca duas ou mais vezes seguidas no botão do menu, THE Nexo SHALL partir de cada toque a partir do estado visual atual e terminar no estado do último toque.
2. WHEN o usuário navega no meio de uma animação, THE Nexo SHALL cancelar a animação em curso e exibir a tela de destino sem estado preso.
3. WHEN o usuário alterna um interruptor várias vezes, THE Nexo SHALL responder a cada toque sem enfileirar animações.
4. THE Nexo SHALL implementar as animações por `transition` de CSS e por classes ou `signal`, que reiniciam a partir do valor computado, e não por temporizadores em cadeia.
5. THE Nexo SHALL manter no máximo uma animação ativa por elemento e propriedade.
6. WHEN o Verificador_CDP dispara 3 toques rápidos no menu, um toggle rápido e uma navegação no meio da transição, THE Nexo SHALL terminar com `getAnimations().length` igual a 0 em até 600 ms e o estado final correto.

### Requirement 16: Ação secundária

**User Story:** Como usuário, eu quero que elementos secundários acompanhem o principal com pequeno atraso, para que o movimento tenha profundidade.

#### Acceptance Criteria

1. WHEN o Menu_Lateral abre, THE Nexo SHALL animar os itens da lista com atraso de `--nx-atraso-secundario` (60 ms) depois do painel, na mesma direção.
2. WHEN um selo ou contador muda de valor, THE Nexo SHALL animar o texto do selo com `--nx-atraso-secundario` depois da escala do selo.
3. THE Nexo SHALL manter o atraso entre 50 ms e 80 ms.
4. THE Nexo SHALL manter o atraso somado à animação principal dentro do Limite_de_Duracao.
5. WHERE arrastar card não existe, THE Nexo SHALL registrar a divergência e aplicar o follow-through ao Menu_Lateral e aos selos.
6. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL omitir o atraso e a animação.

### Requirement 17: Profundidade

**User Story:** Como usuário, eu quero que a elevação acompanhe o estado, para que eu entenda o que está em primeiro plano.

#### Acceptance Criteria

1. WHEN o usuário pressiona ou foca um card, THE Nexo SHALL elevá-lo com `translateY` negativo de `--nx-dist-1` e aumentar a Camada_de_Sombra por `opacity`.
2. THE Nexo SHALL aplicar o mesmo comportamento a botões, ao Menu_Lateral aberto e ao `aviso-versao`.
3. WHEN um modal abre, THE Nexo SHALL exibir o fundo escurecido (`.detalhe-overlay` e o fundo de `apagar-janela`) por `opacity`, e todo modal SHALL ter fundo escurecido.
4. THE Nexo SHALL animar a sombra por `opacity` de uma Camada_de_Sombra, de modo que a sombra nunca desapareça de repente.
5. THE Nexo SHALL manter o token `--nx-shadow-mobile` como sombra estática do mobile e não animar `box-shadow`.
6. WHEN o Verificador_CDP lê as propriedades de `transition` dos cards e botões, THE Nexo SHALL registrar nenhum `box-shadow` entre as propriedades animadas.

### Requirement 18: Frequência de uso

**User Story:** Como usuário, eu quero que ações frequentes sejam rápidas e as perigosas sejam deliberadas, para que eu seja eficiente e seguro.

#### Acceptance Criteria

1. WHEN o usuário abre um conteúdo ou envia uma mensagem, THE Nexo SHALL animar em 200 ms ou menos.
2. WHEN o usuário despublica um conteúdo ou apaga uma mensagem, THE Nexo SHALL exibir confirmação clara com animação de entrada de 300 ms ou mais e menos de 500 ms.
3. WHEN o usuário aciona Despublicar no Catálogo, THE Nexo SHALL abrir a confirmação antes de executar a ação.
4. THE Nexo SHALL tornar as ações frequentes as mais rápidas da escala (`--nx-dur-fast`) e as raras ou perigosas mais lentas (`--nx-dur-slow`).
5. IF o usuário cancela a confirmação, THEN THE Nexo SHALL manter o estado anterior sem efeito colateral.
6. THE Nexo SHALL manter o foco do teclado dentro da confirmação enquanto ela está aberta e devolvê-lo ao botão de origem ao fechar.
7. WHERE a confirmação de apagar mensagem já existe (`apagar-janela`), THE Nexo SHALL reaproveitá-la e apenas ajustar a duração.

### Requirement 19: Regra do pico e do fim

**User Story:** Como usuário, eu quero que os fluxos terminem com uma confirmação nítida, para que eu lembre da experiência como boa.

#### Acceptance Criteria

1. WHEN o usuário conclui Publicar conteúdo com sucesso, THE Nexo SHALL exibir mensagem de confirmação em português com ícone de sucesso e animação de entrada de `--nx-dur-base`.
2. WHEN o usuário conclui um desafio (`quiz-desafio`), THE Nexo SHALL animar o placar e o XP ganho com `opacity` e `transform`.
3. WHEN o envio de uma mensagem do chat termina, THE Nexo SHALL animar a mensagem na lista com entrada curta e removê-la do estado "enviando".
4. WHEN o login conclui, THE Nexo SHALL mostrar confirmação visual antes de a primeira tela autenticada aparecer, em até 400 ms, sem tela vazia.
5. IF um Fluxo_Principal termina em erro, THEN THE Nexo SHALL exibir mensagem com causa e ação possível, sem tela vazia e sem erro técnico bruto.
6. THE Nexo SHALL anunciar a confirmação em região `role="status"` e o erro em `role="alert"`.
7. THE Nexo SHALL animar apenas `transform` e `opacity` nos efeitos de pico.
8. WHERE onboarding não existe, THE Nexo SHALL registrar o item como NÃO APLICÁVEL e cobrir login, publicar, desafio e chat.
9. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL exibir a confirmação sem animação, mantendo texto e ícone.

### Requirement 20: Achatar e esticar

**User Story:** Como usuário, eu quero que o toque deforme levemente o controle, para que ele pareça macio.

#### Acceptance Criteria

1. WHEN o usuário pressiona um botão de ação, um interruptor, um card ou um selo, THE Nexo SHALL aplicar `transform: scale(var(--nx-escala-achatar-x), var(--nx-escala-achatar-y))` e voltar ao formato exato em até 250 ms.
2. THE Nexo SHALL animar a deformação somente por `transform`, sem mudar o layout ao redor.
3. THE Nexo SHALL aplicar a deformação a um invólucro ou à Camada_de_Sombra quando o conteúdo interno tiver texto ou ícone, mantendo texto e ícone sem distorção visível.
4. WHEN o usuário solta o toque, THE Nexo SHALL restaurar `transform: none` e `getBoundingClientRect` original do elemento (variação de 0 px no layout).
5. WHERE o Feedback_Imediato (Requirement 8) já usa `scale`, THE Nexo SHALL combinar os dois efeitos em uma única regra `transform`, sem conflito.
6. IF o Movimento_Reduzido ou o Modo_Sem_Animacoes está ativo, THEN THE Nexo SHALL omitir a deformação.

### Requirement 21: Lei de Hick

**User Story:** Como usuário, eu quero ver poucas opções por vez, para que eu ache a ação principal rápido.

#### Acceptance Criteria

1. THE Nexo SHALL exibir no máximo 7 escolhas principais por vez em cada Menu_Lateral.
2. WHERE o Perfil tem mais de 7 itens de menu (diretor com 11 e professor com 9), THE Nexo SHALL manter os 6 mais usados visíveis e agrupar os demais sob o item "Mais", sem remover nenhum item.
3. WHEN o usuário aciona "Mais", THE Nexo SHALL expandir a lista secundária por `opacity` e `transform`, com foco e `aria-expanded` corretos.
4. THE Nexo SHALL exibir o formulário de criar conteúdo com os campos essenciais (título, conteúdo) visíveis e agrupar "Resumo", "Na prática" e "Tempo de leitura" em "Mais opções".
5. WHERE o Catálogo e Meus Conteúdos não têm filtros, THE Nexo SHALL registrar a divergência e não criar filtros.
6. THE Nexo SHALL manter a ação principal de cada tela localizável em menos de 1 s, sem esconder nada essencial.
7. WHEN o Verificador_CDP percorre o menu de cada Perfil, THE Nexo SHALL contar no máximo 7 itens principais visíveis e a mesma lista de rotas alcançável por "Mais".
8. THE Nexo SHALL manter o teste de `menu-itens.spec.ts` e `menu.spec.ts` atualizado para a lista agrupada.

### Requirement 22: Requisitos não funcionais e entrega

**User Story:** Como mantenedor, eu quero que cada grupo de SPECs seja entregue verificado e documentado, para que a branch `31` permaneça estável.

#### Acceptance Criteria

1. THE Nexo SHALL concluir `npm run build` em `nexo/` sem erro ao final de cada grupo de tarefas.
2. THE Nexo SHALL concluir `npm run test:ci` em `nexo/` sem falha ao final de cada grupo de tarefas.
3. THE Nexo SHALL manter o Build_de_Producao dentro dos budgets de `angular.json`; IF um budget precisar subir, THEN THE Nexo SHALL elevá-lo no máximo 20% acima do valor medido e registrar na Documentacao.
4. THE Nexo SHALL não adicionar biblioteca de animação nem dependência nova em `nexo/package.json`.
5. THE Nexo SHALL funcionar em desktop e em 390 px, nos temas claro e escuro.
6. THE Nexo SHALL usar `signal` e `ChangeDetectionStrategy.OnPush` nos componentes novos ou alterados, compatível com Angular 21 sem zone.js.
7. THE Nexo SHALL manter a acessibilidade existente (rótulos, foco visível e contraste) nas telas alteradas.
8. WHEN um grupo de SPECs conclui, THE Nexo SHALL registrar na Documentacao o resumo, as divergências e os números medidos.
9. WHEN um grupo altera comportamento visível, THE Nexo SHALL executar o Verificador_CDP e salvar capturas e números brutos em Evidencias.
10. THE Nexo SHALL registrar na Documentacao os resultados por SPEC como OK, FALHOU ou NÃO TESTADO.
11. THE Nexo SHALL entregar cada grupo em um commit na branch `31`, com mensagem `FEAT: descrição em português`.
12. THE Nexo SHALL escrever textos de interface, mensagens, comentários e commits em português do Brasil.
13. THE Nexo SHALL não alterar o backend nem contratos de API.

### Requirement 23: Verificação automatizada no Chrome sem interface

**User Story:** Como mantenedor, eu quero comprovar as animações com medições reais, para que a entrega não dependa de olhar a tela.

#### Acceptance Criteria

1. THE Verificador_CDP SHALL usar `C:\Program Files\Google\Chrome\Application\chrome.exe` sem interface, com WebSocket nativo do Node, sem pacote novo.
2. THE Verificador_CDP SHALL reaproveitar as bases de `C:\nexo-angular-31\nexo\scripts\` e `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\`.
3. THE Verificador_CDP SHALL registrar `document.getAnimations()` e as durações computadas das telas principais em 390 px e 1280 px, nos temas claro e escuro.
4. THE Verificador_CDP SHALL verificar que as propriedades animadas são apenas as Propriedades_Permitidas.
5. THE Verificador_CDP SHALL medir o tempo do primeiro feedback visual após o clique, com meta de 40 ms ou menos.
6. WHEN o Verificador_CDP emula `prefers-reduced-motion: reduce` por `Emulation.setEmulatedMedia`, THE Verificador_CDP SHALL confirmar que nenhuma animação está em execução e que as durações computadas são zero.
7. WHEN o Verificador_CDP rola uma lista a 390 px com CPU 4x mais lenta (`Emulation.setCPUThrottlingRate`), THE Verificador_CDP SHALL registrar FPS e long tasks.
8. THE Verificador_CDP SHALL salvar capturas PNG e JSON bruto em Evidencias, com nome que identifica SPEC, tema e largura.
9. IF o login de algum Perfil não tem credencial disponível ao agente, THEN THE Verificador_CDP SHALL registrar o Perfil como "não medido" com o motivo.

## Fora de escopo

- SPEC 1 (cor do menu do diretor), Bloco B (segurança de upload), Bloco C (SEO) e Bloco D (detalhes de design), que têm specs próprias.
- Funcionalidades de produto novas só para animar: curtir e favoritar, central de notificações, botão flutuante, arrastar card, puxar para atualizar, deslizar entre abas, imagens de conteúdo, badge "novo", filtros do Catálogo.
- Bibliotecas de animação (GSAP, Lottie, Motion) e `@angular/animations` novo.
- Mudanças no backend ou nos contratos de API.
- Os exemplos Antes e Depois de Achatar e esticar e da Lei de Hick que o reel não mostrou e que a fonte pede para não inventar.

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Animar no mobile derruba o FPS em celular modesto | Jank a 390 px | Só `transform` e `opacity`; medição de FPS com CPU 4x; `will-change` só durante a animação |
| Migrar dezenas de literais de duração muda o visual | Regressão visual | Mapear cada literal ao token mais próximo; capturas antes e depois; teste de varredura |
| `withViewTransitions` causa piscada em navegador sem suporte ou em tela com `OnPush` | Salto na navegação | Fallback silencioso; teste manual e no CDP; respeito a movimento reduzido |
| Remover o desligamento mobile quebra `mobile-css.spec.ts` | Suite vermelha | Atualizar o teste no mesmo commit do Requirement 3 |
| Estado otimista mostra sucesso falso | Confiança do usuário | Otimismo só em Acao_Reversivel, com reversão e erro visível; salvar e enviar sem sucesso antecipado |
| Agrupar itens do menu em "Mais" esconde rota essencial | Perda de acesso | Nenhum item removido; teste confirma a mesma lista de rotas |
| Budget `anyComponentStyle` estoura por CSS novo | Build vermelho | CSS comum em `styles.scss`; no máximo 20% de aumento, registrado |
| Chrome sem interface não reproduz toque real | Medição de 40 ms imprecisa | Despachar `Input.dispatchTouchEvent` e medir por `requestAnimationFrame`; registrar como indicador auxiliar |

## Verificação

- `npm run build` e `npm run test:ci` em `nexo/` ao final de cada grupo.
- Verificador_CDP por grupo, com evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\`.
- Resultado por SPEC na Documentacao: OK, FALHOU ou NÃO TESTADO.
