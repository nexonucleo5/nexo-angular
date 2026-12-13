# Design Document

## Overview

O design entrega as SPECs 2 a 21 do arquivo de animações (19 princípios do reel) sobre três bases: uma escala de tokens de animação em `nexo/src/styles/nexo-tokens.scss`, uma regra global de movimento reduzido e um conjunto pequeno de utilitários CSS e diretivas Angular. Nada de biblioteca nova: CSS (`transition`, `@keyframes`, `::view-transition-*`) e recursos que o Angular 21 já tem (`withViewTransitions`, `animate.enter` e `animate.leave`, `signal`).

Princípios do design:

- **Só `transform` e `opacity`** nas animações (mais `filter` onde a fonte pede e cores de pintura em hover e foco, conforme Decisão 7 do `requirements.md`). Sombra nunca é animada; anima-se a `opacity` de uma camada de sombra.
- **Toda duração, atraso e easing vem de token.** Um teste varre `nexo/src` e falha se achar literal.
- **Movimento reduzido e `.sem-animacoes` desligam tudo** por uma regra global única, não por exceções espalhadas.
- **As SPECs novas prevalecem sobre o desligamento mobile da spec antiga** `nexo-mobile-desempenho` (Decisão 2).
- **Sem estado novo fora de signals.** O estado que muda após operação assíncrona (otimista, aberto e fechado, leaving) é `signal`, pois o Angular 21 roda sem zone.js.

### Pesquisa e fontes

- A API de View Transitions no router do Angular (`withViewTransitions`) chama `document.startViewTransition` na navegação e aceita um callback `onViewTransitionCreated`. Sem suporte do navegador ela não faz nada, o que atende o fallback silencioso (Requirement 12.6). Ver [Angular: Route transition animations](https://angular.dev/guide/routing/route-transition-animations).
- O Angular 20.2 em diante tem `animate.enter` e `animate.leave` para animação nativa de CSS na entrada e saída de elementos controlados por `@if` e `@for`, substituindo `@angular/animations`. Ver [Angular: Animating your applications](https://angular.dev/guide/animations). Na implementação, confirmar a versão instalada em `nexo/package.json` e, se a diretiva não estiver disponível, usar classe controlada por `signal`.
- Conteúdo de terceiros foi parafraseado, não copiado.

## Architecture

```mermaid
flowchart TD
    T[nexo-tokens.scss<br/>--nx-dur-*, --nx-ease*, --nx-dist-*, --nx-escala-*, --nx-atraso-*] --> M[styles.scss<br/>movimento.scss: utilitários]
    T --> C[SCSS de componentes<br/>só var tokens]
    RM[prefers-reduced-motion<br/>.sem-animacoes] -->|zera durações| M
    M --> U1[.nx-pressionar: feedback 40 ms e achatar]
    M --> U2[.nx-entrada: stagger por --i]
    M --> U3[.nx-camada-sombra: elevação por opacity]
    M --> U4[.nx-exagero e .nx-elastico]
    D1[NxRipple diretiva] --> U1
    D2[AcaoOtimistaService + signal] --> UI[botões Publicar, switches]
    R[provideRouter withViewTransitions] --> VT[::view-transition-* + view-transition-name]
    V[Verificador CDP] -->|getAnimations, FPS, 40 ms| E[Evidencias]
    TS[Teste de varredura] -->|bloqueia literais| T
```

### Ordem de entrega

1. SPEC 19 (tokens e movimento reduzido), SPEC 13 (escala de duração) e a reescrita do teste mobile (Requirement 1, 2 e 3).
2. Feedback: SPEC 6, 20 e 3 (Requirement 8, 20 e 5).
3. Exagero, elástico, destaque: SPEC 2, 5 e 12 (Requirement 4, 7 e 14).
4. Entradas e saídas, interrupção, profundidade: SPEC 9, 14 e 16 (Requirement 11, 15 e 17).
5. Stagger, curva, follow-through: SPEC 4, 11 e 15 (Requirement 6, 13 e 16).
6. Antecipação, continuidade, frequência: SPEC 7, 10 e 17 (Requirement 9, 12 e 18).
7. Fitts, pico e fim, Hick: SPEC 8, 18 e 21 (Requirement 10, 19 e 21).

## Components and Interfaces

### 1. Tokens de animação (Requirement 1)

Arquivo: `nexo/src/styles/nexo-tokens.scss`, no `:root`, ao lado dos tokens de cor.

| Token | Valor | Uso |
|---|---|---|
| `--nx-dur-feedback` | 40ms | `:active` de botões (SPEC 6) |
| `--nx-dur-antecipacao` | 100ms | recuo antes do movimento (SPEC 7) |
| `--nx-dur-fast` | 150ms | hover, ripple, ações frequentes (SPEC 17), ícones |
| `--nx-dur-base` | 250ms | menu, modais, toasts, exagero, confirmação |
| `--nx-dur-slow` | 350ms | transição de tela, barras, elástico, ações perigosas |
| `--nx-dur-loading` | 1200ms | esqueleto (única exceção acima de 500 ms) |
| `--nx-ease` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | padrão (valor atual) |
| `--nx-ease-elastic` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | overshoot (SPEC 2 e 5) |
| `--nx-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | saída suave |
| `--nx-dist-1` / `-2` / `-3` | 4px / 8px / 16px | deslocamentos |
| `--nx-escala-pressionado` | 0.97 | feedback imediato |
| `--nx-escala-exagero` | 1.25 | SPEC 2 |
| `--nx-escala-achatar-x` / `-y` | 1.05 / 0.92 | SPEC 20 |
| `--nx-atraso-item` | 40ms | stagger |
| `--nx-atraso-secundario` | 60ms | follow-through |

Os tokens vão no `:root` global, fora do `$nx-escopo` (que exclui o layout do diretor), para valerem em todos os perfis.

### 2. Movimento reduzido (Requirement 1.6 a 1.9)

No fim de `styles.scss`, uma única regra reutiliza o mecanismo existente:

```scss
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-delay: 0s !important;
    animation-iteration-count: 1 !important;
  }
}
/* `.sem-animacoes` (já existente) fica equivalente e a regra de `::view-transition-*` abaixo também zera. */
::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 0.01ms; }
```

`0.01ms` em vez de `0s` mantém os eventos `animationend` e `transitionend` disparando, para que a remoção do DOM após `animate.leave` continue funcionando. Os testes confirmam que a regra existe e que o esqueleto fica estático.

### 3. Utilitários de movimento (`nexo/src/styles/movimento.scss`, importado por `styles.scss`)

Arquivo novo para os utilitários comuns, a fim de não estourar o budget `anyComponentStyle`.

| Classe | Função | SPEC |
|---|---|---|
| `.nx-pressionar` | `transition: transform var(--nx-dur-feedback) var(--nx-ease)`; `:active` com `scale(var(--nx-escala-pressionado))` e `opacity: .9`. Aplicada por seletor global a `button`, `.btn`, `.gradient-btn`, `[role=button]` para não editar centenas de HTML. | 6 |
| `.nx-achatar` | `:active` com `scale(var(--nx-escala-achatar-x), var(--nx-escala-achatar-y))`, volta em `--nx-dur-base`. Combina com `.nx-pressionar` em uma só regra `transform`. | 20 |
| `.nx-exagero` | `@keyframes nx-exagero` (`1` para `var(--nx-escala-exagero)` para `1`) em `--nx-dur-base` com `--nx-ease-out`. Reaplicada ao mudar o valor por troca de classe via `signal`. | 2 |
| `.nx-elastico` | `transition: transform var(--nx-dur-slow) var(--nx-ease-elastic)` para o botão do interruptor e para o selo de estado. | 5 |
| `.nx-entrada` | `@keyframes nx-entrada` (`opacity 0` e `translateY(var(--nx-dist-2))` para estado final) em `--nx-dur-base`; `animation-delay: min(calc(var(--i, 0) * var(--nx-atraso-item)), 250ms)` com `both`. | 4 |
| `.nx-camada-sombra` | Pseudo-elemento `::after` com a sombra estática em `opacity: 0` ou `.6` e `transition: opacity var(--nx-dur-base)`; o estado `:hover`, `:focus-visible` e `:active` sobe a `opacity` e o pai ganha `translateY(calc(var(--nx-dist-1) * -1))`. | 16 |
| `.nx-destaque` | Item ativo: cor `--nx-brand`, `transform: scale(1.03)`, barra lateral e `aria-current`. Um por grupo. | 12 |

O atraso de 250 ms (`min`) garante que o conjunto de uma lista termine em 500 ms: 250 ms de atraso acumulado mais 250 ms de animação. O índice vem do `@for` com `[style.--i]="$index"`. Itens já exibidos mantêm a classe sem reanimar porque a animação só roda quando o elemento é inserido no DOM (a `@for` com `track` por id não reinsere nós existentes). "Carregar mais" só insere novos nós.

Regra de visibilidade: `will-change: transform, opacity` só durante a animação (aplicado e removido por `animationend`), para não reter camadas de GPU.

### 4. Ripple (Requirement 5)

`nexo/src/app/core/nx-ripple.ts`: diretiva standalone `[nxRipple]` (`ChangeDetectionStrategy` não se aplica a diretivas).

```ts
@Directive({ selector: '[nxRipple]', host: { '(pointerdown)': 'aoTocar($event)', style: 'position: relative; overflow: hidden' } })
export class NxRipple {
  aoTocar(e: PointerEvent): void { /* calcula x,y relativo ao retângulo do host, cria <span class="nx-ripple"> com --x e --y, remove no animationend */ }
}
export function origemDoToque(ev: { clientX: number; clientY: number }, ret: DOMRect): { x: number; y: number } { /* função pura testável */ }
```

O `<span>` anima só `transform: scale(0 → 1)` e `opacity`, em `--nx-dur-base`. `pointerdown` aparece antes de `click`, o que cumpre os 100 ms. A diretiva é aplicada por atributo nos botões globais (via `host` em um seletor `button:not([nxRipple=false])` não é possível em Angular), então ela é adicionada nos templates onde há itens de lista (alertas, contatos, linhas do Catálogo, cards) e aos botões com `.gradient-btn` e `.btn`. Para botões espalhados em muitos templates, o escurecimento imediato por `:active` (item 2) cobre o feedback, e o ripple fica nos itens listados no Requirement 5.4. Sob movimento reduzido, o `<span>` não é criado (a diretiva consulta `matchMedia('(prefers-reduced-motion: reduce)')` e a classe `sem-animacoes` do `body`).

### 5. Estado otimista (Requirement 8)

`nexo/src/app/core/acao-otimista.ts`, função pura mais utilitário de `signal`:

```ts
export interface ResultadoOtimista<T> { valor: T; revertido: boolean; erro: string | null }
export async function executarOtimista<T>(
  estado: WritableSignal<T>, novo: T, chamada: () => Promise<unknown>, mensagemErro: string,
  erro: WritableSignal<string | null>,
): Promise<void> { /* anterior = estado(); estado.set(novo); try { await chamada(); } catch { estado.set(anterior); erro.set(mensagemErro); } */ }
```

Usado em Publicar e Despublicar do Catálogo (`catalogo.ts`) e nos interruptores de configurações (`settings-store.ts`). Salvar e enviar não usam otimismo: o botão entra em `salvando()` imediatamente com `aria-busy`, e o sucesso aparece só após a resposta. Se duas chamadas se sobrepõem, a última prevalece e a reversão restaura o valor capturado antes da chamada (cada chamada guarda o seu `anterior`).

### 6. Menu lateral (Requirements 3.5, 9, 11, 15, 16, 21)

Hoje a sidebar anima `margin-left`, `width` e `max-width` (`styles.scss`, linhas 141 a 170). Novo comportamento:

- **Mobile (cobre a tela):** o painel desliza por `transform: translateX(-100%)` para `0` com um keyframe de dois eixos (`translate(-100%, var(--nx-dist-1))` para `translate(0, 0)`) em `--nx-dur-base`, mais `opacity`. Fechar roda o caminho inverso. O fundo escurecido anima `opacity`.
- **Desktop (lado a lado):** a sidebar desliza por `transform` e `opacity`; o conteúdo recebe a nova margem sem animar a propriedade (relayout único, sem `transition` de layout). Isso muda o visual atual (hoje o conteúdo desliza); registrar na Documentacao. Alternativa descartada: manter a transição de `margin-left`, por violar a regra geral e pelo custo de reflow por quadro.
- **Antecipação:** classe `.menu-abrindo` aplicada por 100 ms com `translateX(calc(var(--nx-dist-1) * -1))` antes do deslize; a ação principal não espera (os dois efeitos rodam em sobreposição, usando `animation-delay: 0` e o `transform` do keyframe começando do recuo).
- **Follow-through:** `.sidebar-link` recebe `--i` e `animation-delay: calc(var(--nx-atraso-secundario) + var(--i) * var(--nx-atraso-item))` limitado por `min(..., 250ms)`.
- **Interrupção:** o estado é `menuAberto()` (signal já existente). Como a animação vem de `transition` no `transform`, um toque no meio parte do valor computado. Nenhum `setTimeout` encadeado.
- **Hick:** `ITENS_DO_MENU` ganha `principais` (até 6) e `secundarios` por perfil; o `menu.html` renderiza os principais e o item "Mais" (`aria-expanded`, `aria-controls`) que expande a lista secundária. Diretor: 11 itens (6 principais, 5 em "Mais"); professor: 9 (6 e 3); aluno e admin (6) não mudam. `menu-itens.spec.ts` confirma que a união é igual à lista atual.

### 7. Modais, avisos, dropdowns (Requirements 11, 17, 18)

- `apagar-janela` (`chat.html`) e `detalhe-modal` (`avaliacoes`, `inscricoes`, `gestao-evasao`) ganham `animate.enter` e `animate.leave` com classes `.nx-modal-entra` e `.nx-modal-sai` (opacity e `translateY(var(--nx-dist-2))` em `--nx-dur-base`); o fundo (`.detalhe-overlay` e o fundo de `apagar-janela`) anima só `opacity`.
- `aviso-versao` e as mensagens `acaoSucesso` e `acaoErro` do Catálogo usam o mesmo par de classes.
- A confirmação de despublicar no Catálogo reaproveita o padrão de `apagar-janela`, com entrada em `--nx-dur-slow` (350 ms, raras e perigosas) e foco preso. O componente de confirmação é compartilhado em `nexo/src/app/core/confirmacao/` (standalone, OnPush), para não duplicar o markup.
- Ações frequentes (abrir conteúdo, enviar mensagem) usam `--nx-dur-fast`.

### 8. Continuidade (Requirement 12)

- `app.config.ts`: `provideRouter(routes, withComponentInputBinding(), withViewTransitions())`.
- `materias.html`: o card da matéria recebe `[style.view-transition-name]="'materia-' + m.id"` somente no item clicado (definido por `signal` `itemEmTransicao` antes de navegar, para não repetir nomes). `disciplina-detalhe.html` recebe o mesmo nome no cabeçalho.
- Leitor de `disciplina-detalhe`: título do conteúdo com `conteudo-<id>`.
- CSS: `::view-transition-old(root)` e `::view-transition-new(root)` com fade em `--nx-dur-slow`; `::view-transition-group(*)` com `animation-duration: var(--nx-dur-slow)` e `--nx-ease`.
- Voltar: a rolagem é restaurada com `withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })`.
- Como `view-transition-name` depende de nome único por instante, a lista usa o nome só no item clicado.

### 9. Verificador CDP (Requirement 23)

Scripts em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\animacoes\`, derivados de `lib.mjs`, `medir.mjs` e `login.mjs`:

- `anim-getanimations.mjs`: por tela e perfil, emula 390x844 e 1280x800, temas claro e escuro, executa `document.getAnimations()` e lista `animationName`, `duration`, propriedades dos keyframes (`effect.getKeyframes()`), reprovando se houver propriedade fora das permitidas ou duração acima de 500 ms fora de `esqueleto`.
- `anim-feedback40.mjs`: envia `Input.dispatchTouchEvent` (touchStart) em um botão, usa `requestAnimationFrame` para medir o primeiro quadro em que `getComputedStyle(btn).transform` difere do inicial; registra os ms.
- `anim-reduzido.mjs`: `Emulation.setEmulatedMedia` com `prefers-reduced-motion: reduce`, percorre as telas e confirma `getAnimations().length === 0` e `transitionDuration` computada de 0,01 ms ou menos.
- `anim-fps.mjs`: 390 px, `Emulation.setCPUThrottlingRate(4)`, rola o Catálogo e o chat por 5 s medindo `requestAnimationFrame` (FPS) e `PerformanceObserver` de `longtask`.
- `anim-interrupcao.mjs`: 3 toques rápidos no menu, 5 toques no interruptor, navegação durante a transição; confirma `getAnimations().length === 0` em até 600 ms.
- `anim-alvos44.mjs`: `getBoundingClientRect` dos alvos no menu, chat e Meus Conteúdos.

Resultados em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\<grupo>\`. Credenciais por variáveis de ambiente `NEXO_ALUNO`, `NEXO_PROFESSOR`, `NEXO_DIRETOR`, `NEXO_ADMIN`; sem credencial, o perfil vira "não medido" com motivo.

## Data Models

### Contrato de classes e atributos

| Elemento | Atributo ou classe | Significado |
|---|---|---|
| Item de lista | `[style.--i]="$index"` e `.nx-entrada` | índice do stagger |
| Controle em transição de rota | `[style.view-transition-name]` | nome único por instante |
| Item de menu | `aria-current="page"` | destaque, SPEC 12 |
| Botão com ação assíncrona | `aria-busy="true"` e `[disabled]` | loading imediato |
| Grupo "Mais" | `aria-expanded`, `aria-controls` | SPEC 21 |
| Interruptor | `role="switch"` e `aria-checked` | estado final legível |

### Estruturas TypeScript

```ts
export interface ItemMenuAgrupado { principais: readonly ItemMenu[]; secundarios: readonly ItemMenu[] }
export const MENU_AGRUPADO: Record<RoleCliente, ItemMenuAgrupado>; // união == ITENS_DO_MENU
export const LIMITE_PRINCIPAIS = 7;
```

### Lista de exceções da varredura

`nexo/src/app/core/animacao-excecoes.ts` (somente dados): o esqueleto (`esqueleto-brilho`, `background-position`, `--nx-dur-loading`), o spinner de carregamento (`girando`) e os pulsos de gravação do chat, todos classes de Loading ou estado contínuo. Cada exceção tem o motivo escrito. Spinner e pulsos continuam rodando com `animation-iteration-count: infinite`, mas passam por movimento reduzido na regra global (viram estáticos); o texto "Carregando…" já existe nas telas.

## Error Handling

- **Ação otimista falha:** o `signal` volta ao valor anterior, a mensagem de erro em português aparece em região `role="alert"` e o botão é reabilitado (Requirement 8.4 e 8.6).
- **Salvar ou enviar falha:** o botão reabilita, o texto digitado é preservado e o erro aparece (Requirement 8.6 e 19.5).
- **`startViewTransition` indisponível ou lançando exceção:** `withViewTransitions` navega sem transição; `onViewTransitionCreated` não é usado, evitando erro no console. Se uma transição for pulada (`transition.skipTransition`), a navegação segue.
- **`animationend` que não dispara** (aba em segundo plano ou elemento oculto): o elemento de saída tem timeout de segurança de 600 ms (`setTimeout` único, cancelado no `animationend`) para remover do DOM, sem enfileirar.
- **Animação interrompida:** por usar `transition` e estados de signal, uma nova ação parte do valor computado atual; keyframes de exagero e ripple são reiniciados trocando a classe via `requestAnimationFrame`.
- **Navegador sem `matchMedia`:** a diretiva de ripple trata como sem preferência e cai no `:active` por CSS.
- **Budget excedido:** CSS comum fica em `styles.scss` e `movimento.scss`; se precisar subir, no máximo 20% acima do medido, registrado.
- **Conflito entre `transform` de várias regras no mesmo elemento:** `:active` do feedback, achatar e ripple compõem em uma única declaração `transform`, evitando que uma regra sobrescreva a outra. A elevação usa a Camada_de_Sombra e o contêiner pai, mantendo `transform` separado do conteúdo.

## Testing Strategy

**Propriedades de correção (property-based testing): não se aplicam.** A feature é CSS, estados de interface, diretivas e medição com navegador. As poucas funções puras (`origemDoToque`, cálculo de atraso do stagger, `executarOtimista`, agrupamento do menu) têm entrada e saída pequenas e são cobertas por testes de exemplo, que dão a mesma confiança com menos custo. Por isso o design não tem a seção "Correctness Properties" nem tarefas de teste de propriedade.

### Testes unitários (Suite_Front, `npm run test:ci`)

- **`animacao-tokens.spec.ts` (varredura):** lê todos os `.scss`, `.css`, `.html` e estilos inline de `.ts` em `nexo/src`. Falha se `transition`, `animation` ou `@keyframes` tiverem duração, atraso ou easing literal (`\d+(\.\d+)?m?s`, `cubic-bezier(`, `ease`, `ease-in-out`, `linear`) fora de `nexo-tokens.scss` e de `animacao-excecoes.ts`. Aceita `0s` e `none`. Falha se `transition-property` ou os keyframes usarem `box-shadow`, `width`, `height`, `top`, `left`, `right`, `bottom`, `margin*`, `padding*`, `max-width`, `max-height`.
- **Escala:** o teste lê os valores dos três tokens de duração e exige 150, 250 e 350 ms, e exige que nenhum token passe de 500 ms, exceto `--nx-dur-loading`.
- **Movimento reduzido:** o teste lê `styles.scss` e verifica `@media (prefers-reduced-motion: reduce)` com `*` e durações de 0,01 ms ou zero e `.sem-animacoes` zerando `transition-duration` e `animation-duration`; confirma o esqueleto estático.
- **`mobile-css.spec.ts` (atualizado):** remove a expectativa de `animation: none !important` no mobile; passa a exigir que a regra de entrada exista sem `@media (max-width: 767.98px)` de desligamento, que `--nx-shadow-mobile` continue, que o mínimo de 44 px continue e que `.sem-animacoes` e `prefers-reduced-motion` sigam desligando.
- **`nx-ripple.spec.ts`:** `origemDoToque` retorna o ponto relativo ao retângulo para cantos diferentes; a diretiva não cria `<span>` com movimento reduzido.
- **`acao-otimista.spec.ts`:** sucesso mantém o novo valor; falha reverte e define o erro; duas chamadas seguidas restauram o valor certo.
- **`menu-itens.spec.ts` e `menu.spec.ts`:** `principais` com no máximo 7, a união de `principais` e `secundarios` igual à lista original, "Mais" com `aria-expanded`.
- **`app.config.spec.ts`:** o `provideRouter` inclui `withViewTransitions`.
- **Componentes alterados:** Catálogo (confirmação ao despublicar, reversão ao falhar), `disciplina-detalhe` (nome de transição único), `quiz-desafio` (placar animado com classe).

### Verificação no Chrome sem interface

Executada por grupo de tarefas com o Verificador_CDP (Requirement 23): `getAnimations()`, propriedades animadas, primeiro feedback após clique (meta de 40 ms ou menos), ausência de animação com movimento reduzido emulado, FPS e long tasks na rolagem a 390 px com CPU 4x, alvos de 44 px e interrupção. Capturas e JSON em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\`.

### Build

`npm run build` após cada grupo, conferindo os budgets de `angular.json` (`initial` com erro em 592.770 bytes e `anyComponentStyle` com erro em 8.472 bytes).

### Documentação

`DOCUMENTACAO-PROJETO-APLICADO.md` ganha a seção "Animações" com: a tabela de tokens, a lista de durações por seletor, as decisões e divergências do `requirements.md`, o resultado por SPEC (OK, FALHOU ou NÃO TESTADO) e as pendências humanas (celular Android real a 60 fps e preferência de movimento do sistema operacional real).
