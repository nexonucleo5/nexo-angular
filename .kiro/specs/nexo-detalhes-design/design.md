# Design Document

## Overview

O Bloco D adiciona seis detalhes de acabamento ao frontend do Nexo (Angular 21, sem zone.js, signals): pulso de confirmação (D-1), troca de ícone com desfoque (D-2), elástico no fim das listas (D-3), revelação de imagem com máscara (D-4), limite de 400 ms (D-5) e uso frequente sem espera (D-6).

Princípios do design:

- **CSS primeiro.** Cada detalhe é uma classe utilitária global (em `src/styles.scss`, perto de `.sem-animacoes` e `.esqueleto`) mais, quando preciso, uma diretiva standalone pequena. Sem biblioteca nova e sem `@angular/animations`.
- **Tokens, sem valores soltos.** Toda duração, easing e distância vem dos tokens da SPEC 19 de `nexo-animacoes`. Esta spec é implementada depois dela. O design usa os nomes abaixo como alias de leitura; a tarefa D-0 troca pelos nomes reais da implementação.
- **Sem animação onde o produto não tem a função.** Itens inexistentes (lido/não lido, favorito, olho de senha, notificações, capa de matéria, imagens do Catálogo, enviar atividade, puxar para atualizar) ficam NÃO APLICÁVEL, conforme a tabela de divergências em `requirements.md`.
- **Sem zone.js.** Estado de animação é `signal` ou classe CSS aplicada por evento. Nenhum `setTimeout` depende de detecção de mudança por zona. Diretivas usam `Renderer2`/`ElementRef` e `animationend`.

### Dependência de `nexo-animacoes`

| Uso nesta spec | Origem | Alias de leitura neste documento |
| --- | --- | --- |
| Duração micro 150 ms | SPEC 19 | `--nx-dur-curta` (150) |
| Duração padrão 250 ms | SPEC 19 | `--nx-dur-media` (250) |
| Duração de tela 350 ms | SPEC 19 | `--nx-dur-longa` (350) |
| Easing padrão / elástico / saída suave | SPEC 19 | `--nx-ease` (já existe em `nexo-tokens.scss`), `--nx-ease-elastico`, `--nx-ease-saida` |
| Distâncias 4/8/16 px | SPEC 19 | `--nx-dist-1` (4), `--nx-dist-2` (8), `--nx-dist-3` (16) |
| Desligar tudo em `prefers-reduced-motion` e `.sem-animacoes` | SPEC 19 | mecanismo reaproveitado |
| Escala de duração (150 a 250 micro, 300 a 400 tela, máximo 500) | SPEC 13 | validação |
| Abrir conteúdo e enviar mensagem ≤ 200 ms | SPEC 17 | alinha com D-6 |

Valores sem token equivalente na escala (pulso de 300 ms, revelação de 300 a 400 ms) usam a duração `--nx-dur-longa` (350 ms), que cabe nas duas faixas. Se a SPEC 19 não oferecer o token, a tarefa D-0 interrompe e registra (requisito 1.2). Nenhum número novo é inventado.

Estado atual do código (confirmado): `styles.scss` já tem transições com valores soltos (0,2 s, 0,28 s, 0,3 s) e `.sem-animacoes` zera `transition-duration`/`animation-duration` (linha ~569). `.esqueleto` já respeita `prefers-reduced-motion` (linha ~860). A SPEC 19 migra esses valores; esta spec não os reescreve.

## Architecture

```mermaid
flowchart TD
    T[Tokens da SPEC 19<br/>nexo-tokens.scss] --> C[Classes globais<br/>styles.scss: .nx-pulso, .nx-troca-icone, .nx-revela, .nx-elastico]
    C --> D1[Diretiva NxPulso]
    C --> D2[Componente/diretiva NxTrocaIcone]
    C --> D3[Diretiva NxElastico + overscroll-behavior]
    C --> D4[Diretiva NxRevela]
    S[Serviço MovimentoReduzido<br/>signal] --> D1
    S --> D2
    S --> D3
    S --> D4
    D1 --> P1[Catálogo, Catálogo Desafios, Diário Conteúdo,<br/>Avaliações, Contas, Perfil, Frequência]
    D2 --> P2[Selo No ar, tab-btn, filtro-aba,<br/>config-switch, menu]
    D3 --> P3[Catálogo, Meus Conteúdos, Alertas, mensagens do chat,<br/>listas de alunos]
    D4 --> P4[Perfil, foto-perfil, menu-usuario,<br/>avatares, anexo-img do chat]
    L[Carregamento com atraso<br/>sinal carregandoVisivel] --> P5[Ações com rede: D-5]
    F[Regra Uso Frequente<br/>sem entrada ou fade ≤100 ms] --> P6[Menu, abas, chat, enviar, voltar]
```

### Decisões e motivos

| Decisão | Escolha | Motivo |
| --- | --- | --- |
| Mecanismo de pulso | `@keyframes` CSS em classe aplicada por diretiva e removida em `animationend` | Só `transform`; reinicia limpando a classe e forçando um quadro (`requestAnimationFrame`), sem acumular |
| Troca de ícone | Duas camadas `<svg>` sobrepostas na mesma caixa fixa; o estado muda `opacity`, `filter: blur()` e `scale` | Sem salto de layout; interrompível porque são transições CSS que partem do valor atual |
| Elástico de lista (D-3) | Nativo + `overscroll-behavior`; efeito próprio só se passar nos testes | D-3 da decisão: Chrome/Android já têm overscroll nativo; evitar conflito com `cdk-virtual-scroll` |
| Revelação | `clip-path: inset()` animado de 100% para 0, disparada no evento `load` da imagem | Máscara pedida pela fonte; uma vez por URL |
| Placeholder | `aspect-ratio` e `width`/`height` no CSS do avatar; fundo `--nx-soft` | Evita CLS |
| Loading com atraso | Sinal que só liga após 150 ms e fica ao menos 300 ms | Não pisca (D-5) |
| Uso frequente | Lista explícita de elementos "sem entrada" e regra que prevalece sobre SPEC 4/9/11/15 | D-6 |

## Components and Interfaces

Todos os itens abaixo são standalone e ficam em `nexo/src/app/core/animacao/` (pasta nova, sem tocar na de `nexo-animacoes`, que pode ter outro nome; a tarefa D-0 confirma onde a SPEC 19 colocou os helpers e reutiliza).

### MovimentoReduzidoService

```ts
@Injectable({ providedIn: 'root' })
export class MovimentoReduzidoService {
  /** true se prefers-reduced-motion: reduce OU html.sem-animacoes. */
  readonly reduzido: Signal<boolean>;
}
```

Escuta `matchMedia('(prefers-reduced-motion: reduce)')` e um `MutationObserver` na classe do `<html>`. Se a SPEC 19 já criou um equivalente, usar o dela e não duplicar.

### D-1 NxPulsoDirective (`[nxPulso]`)

- Entrada `nxPulso: unknown` (valor que muda quando há sucesso; ex.: o `signal` da mensagem de sucesso ou o `publicado` do item). Em cada mudança para um valor verdadeiro, aplica `.nx-pulso`.
- Se já tem a classe, remove, força reflow de leitura única (`void el.offsetWidth`) e reaplica, reiniciando sem empilhar.
- Remove a classe em `animationend`. Com `reduzido()`, não aplica.
- CSS: `@keyframes nx-pulso { 0% {transform: scale(1)} 50% {transform: scale(1.08)} 100% {transform: scale(1)} }`, `animation: nx-pulso var(--nx-dur-longa) var(--nx-ease-saida) 1`, `transform-origin: center`.
- Pontos de uso (confirmados no código): selo `badge-compliance` em `catalogo.html` (~106) e `catalogo-desafios.html` (~38); `@if (acaoSucesso(); as msg)` em `catalogo.html:15`, `catalogo-desafios.html:13`, `contas.html:78`; `mensagemSucesso` em `diario-conteudo.html:7`, `avaliacoes.html:138`, `cadastro.html:18`; botão Salvar em `perfil.html:61` e `diario-frequencia.html:55` após sucesso (estado de sucesso curto: o componente já tem `salvando()`; acrescentar um sinal `salvouAgora` de um ciclo, sem criar mensagem nova).
- Falha: o `error` do `subscribe` não altera o valor observado, então nada pulsa.

### D-2 NxTrocaIcone

Componente `app-troca-icone` (ou diretiva `[nxTrocaIcone]` sobre o contêiner existente):

```html
<span class="nx-troca-icone" [class.b]="estado()">
  <svg class="ic nx-ti-a"><use href="assets/icones/nexo-icons.svg#ic-eye"/></svg>
  <svg class="ic nx-ti-b"><use href="assets/icones/nexo-icons.svg#ic-eye"/></svg>
</span>
```

- Caixa com `display:inline-grid`, as duas camadas na mesma célula, tamanho fixo (`1em`). Estado A: `opacity:1; filter:blur(0); transform:scale(1)`. Estado B: a outra camada. A camada saindo vai para `opacity:0; filter:blur(4px); transform:scale(0.9)`.
- `transition: opacity, filter, transform` com `var(--nx-dur-curta)` e `var(--nx-ease)`. Como é transição, mudar de estado no meio parte do valor atual, sem fila.
- Usos reais: selo "No ar / Fora do ar" (hoje troca só a classe `ic-off`; passa a trocar com a classe existente `ic-off` mantida para o visual esmaecido), `app-config-switch` (indicador), `tab-btn` e `filtro-aba` (ícone de contagem/estado só onde já há ícone), item ativo do menu (`menu.html:8`).
- Não criar ícones novos nem controle novo (favorito, olho de senha, lido/não lido ficam NÃO APLICÁVEL).
- Atenção ao custo: `filter: blur` só nas camadas pequenas (ícones), com `will-change` aplicado apenas durante a transição.

### D-3 Elástico de lista

Camada 1 (obrigatória, sem JavaScript): em cada contêiner com rolagem própria (`chat.scss:42` mensagens; `comunicacao.scss:34`; `diario-conteudo.scss:3`; `diario-frequencia.scss:32`) definir `overscroll-behavior-y: contain` para o efeito não vazar para a página, sem tirar o overscroll nativo do Chrome/Android. Para a rolagem da página (Catálogo, Meus Conteúdos, Alertas, listas de alunos), manter o nativo.

Camada 2 (opcional, só se passar na medição): `NxElasticoDirective` (`[nxElastico]`) em contêineres de rolagem próprios.

- Escuta `touchstart`/`touchmove`/`touchend` com `{passive: true}` e, em desktop, `wheel` passivo. Nunca chama `preventDefault`.
- Só age quando `scrollTop` está em 0 (início) ou no máximo (fim) e o gesto continua na mesma direção. Calcula `deslocamento = limite * (1 - exp(-d / limite))`, limite = `--nx-dist-3` (16 px), resistência crescente.
- Aplica `transform: translateY()` num elemento interno (não no viewport). Ao soltar, transição para 0 com `var(--nx-dur-longa)` e `var(--nx-ease-elastico)`.
- Não é aplicado ao `cdk-virtual-scroll-viewport` da lista de contatos do chat (transform no viewport quebra a medição). Para essa lista vale só `overscroll-behavior`.
- Não consome o gesto: um futuro puxar-para-atualizar pode escutar o mesmo gesto, porque nada é cancelado.
- Critério de saída: se o teste de 50 fps em 390 px falhar, ou se a rolagem do chat travar, a diretiva não é aplicada, e o motivo vai para `DOCUMENTACAO-PROJETO-APLICADO.md`.

### D-4 NxRevelaDirective (`img[nxRevela]`)

- Estado inicial: `.nx-revela-pendente { clip-path: inset(0 100% 0 0); }` e a caixa do avatar reserva espaço (dimensões fixas ou `aspect-ratio`) com fundo `--nx-soft`.
- No evento `load`: se a URL ainda não está no `Set` de URLs já reveladas (escopo do serviço, por sessão) e o `reduzido()` é falso, troca para `.nx-revela-ativa` com `transition: clip-path var(--nx-dur-longa) var(--nx-ease-saida)` indo para `inset(0)`. Senão, vai direto para `inset(0)`.
- No evento `error`: não revela, mantém o placeholder ou troca para `avatar-padrao.svg` (já existente em `core/avatar.ts`).
- Alvos: `perfil.html:11`, `foto-perfil.html:17` (`previa-img`), `menu-usuario.html:9`, `chat.html:35,56` (avatares), `chat.html:81` (`anexo-img`, que já usa `blob:` e tem placeholder "Carregando imagem…"; o placeholder passa a ter a mesma altura da imagem esperada com `aspect-ratio`) e avatares de lista com `[src]="…foto"`.
- Excluídos: logos, `avatar-padrao.svg`, `assets/`, ícones de matéria. O alvo precisa ter URL vinda da rede (`/api/...`, `blob:` ou `data:` gerado a partir de resposta de rede).
- Em listas longas, a revelação só roda para imagens com `loading="lazy"` que já carregaram na área visível; as demais entram sem máscara.
- `clip-path` anima na composição apenas quando o elemento é promovido; limitar a imagens pequenas e a uma execução por URL.

### D-5 Limite de 400 ms

Helper `CarregandoComAtrasoService` (ou função `comAtraso(sinal, 150, 300)`) que transforma o sinal `carregando()`/`salvando()` em `carregandoVisivel()`:

- liga só se `carregando()` ficar verdadeiro por mais de 150 ms;
- depois de ligado, fica ligado por pelo menos 300 ms;
- o toque dispara a mudança visual imediata (estado pressionado e botão desabilitado, SPEC 6) e o indicador aparece em até 400 ms no lugar da ação (texto do botão "Salvando…", que já existe em `perfil.html:62` e `cadastro.html:228`).

Fluxos a cobrir (confirmados): publicar/despublicar (`catalogo.ts:111`, o botão tem `[disabled]` via `agindoEm()` em `meus-conteudos.html:129`), salvar perfil (`perfil.ts:58`), salvar frequência (`diario-frequencia.ts:97`), registrar conteúdo (`diario-conteudo.ts:59`), carregar listas (`Materias`, `Alertas`, Meus Conteúdos, "carregar mais" `meus-conteudos.html:139`). Hoje vários mostram só texto "Carregando…" sem estilo. O indicador usa a classe `.esqueleto` existente ou o texto com ícone `ic-refresh` já usado em `foto-perfil.html`, sem componente novo de spinner.

### D-6 Uso frequente

Regra e classe `.nx-sem-entrada` aplicadas no CSS de: menu lateral abrir/fechar (`menu.scss`, `styles.scss` linhas ~141 e ~166, hoje 0,28 s), troca de painel de abas (`avaliacoes`, `cadastro`, `filtro-aba` de `materias`), abertura do painel de chat e `bolha-wrap` de mensagem enviada, e retorno à lista. A transição de `transform` do menu passa para no máximo `--nx-dur-curta` (150 ms) ou fade de `opacity` até 100 ms, conforme a decisão D-6. Ver conflito com SPEC 9 (entradas e saídas do menu): prevalece D-6 para o menu e abas; a SPEC 9 segue valendo para modais e toasts. O conflito e a decisão são registrados na documentação.

## Data Models

Sem alteração de API ou banco. Estado novo apenas no cliente:

```ts
/** Sinal de um ciclo que dispara o pulso (D-1). */
type GatilhoPulso = Signal<unknown>;

/** Registro de URLs já reveladas na sessão (D-4). */
class RevelacaoRegistro { private vistas = new Set<string>(); jaRevelada(u: string): boolean; marcar(u: string): void; }

/** Estado de carregamento com atraso (D-5). */
interface CarregandoVisivel { visivel: Signal<boolean>; }
```

Resultado de verificação (JSON gravado por script, por requisito e viewport):

```json
{ "requisito": "D-1", "viewport": "390", "tema": "escuro", "reduzido": false, "resultado": "OK", "medidas": { "duracaoMs": 312, "escalaMax": 1.08 }, "captura": "d1-390-escuro.png" }
```

## Error Handling

- Falha de rede em ação: nenhum pulso; indicador vira mensagem de erro com "Tentar novamente" (padrão já existente em `alertas.html:13`).
- Imagem com erro: sem revelação, placeholder ou avatar padrão.
- Token ausente da SPEC 19: a tarefa pára e registra, sem valor solto.
- Elástico conflitando com rolagem ou fps abaixo de 50: desativar a camada 2 naquela lista e documentar.
- Mudança de estado durante animação: transições CSS partem do valor corrente; pulso reinicia limpando a classe; nada é enfileirado.
- `reduzido()` verdadeiro: todas as diretivas fazem o caminho sem movimento.

## Testing Strategy

**Property-based testing não se aplica.** Os detalhes são apresentação (CSS, classes, diretivas de DOM) sem lógica pura com espaço de entrada amplo. A fórmula de resistência do elástico é a única função pura, e é coberta por exemplos. Por isso não há seção de Correctness Properties; a estratégia é testes unitários de componente/diretiva, testes de CSS por leitura de arquivo (padrão dos `*.spec.ts` existentes, como `mobile-css.spec.ts`) e verificação automatizada no navegador.

### Testes unitários (Vitest/Karma do projeto, via `npm run test:ci`)

- `NxPulsoDirective`: aplica a classe ao valor verdadeiro, remove em `animationend`, reinicia sem empilhar, não aplica com `reduzido()`, não aplica em erro.
- `NxTrocaIcone`: alterna estados, mantém dimensões, troca instantânea com `reduzido()`.
- `NxRevelaDirective`: revela uma vez por URL, não revela em `error`, pula com `reduzido()`.
- Função de resistência do elástico: monotônica, limitada a 16 px.
- `CarregandoComAtraso`: não liga antes de 150 ms, fica ≥ 300 ms (com relógio falso).
- Teste de CSS (`detalhes-design-css.spec.ts`): as classes novas usam só `var(--nx-...)` para duração/easing/distância (sem `ms`/`s`/`cubic-bezier` soltos), só `transform`/`opacity` (mais `filter` e `clip-path` nas classes D-2/D-4), e existe bloco `prefers-reduced-motion`/`.sem-animacoes`.

### Verificação automatizada (Chrome sem interface via CDP)

Scripts em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\detalhes-design-*.mjs`, baseados em `lib.mjs` (`abrirChrome`, `novaAba`, `entrar`, `tema`, `lerMenu`) e em `nexo\scripts\verificar-diretor-visual.mjs`. Evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\detalhes-design\`.

| Item | Como medir |
| --- | --- |
| D-1 | Publicar no Catálogo; ler `getAnimations()` do selo: 1 animação, `transform` 1 → 1,08 → 1, duração 280 a 320 ms, sem iteração infinita; falha forçada (interceptar com `Fetch`) não pulsa |
| D-2 | Alternar publicado, aba e switch; capturar `getComputedStyle` de `filter`, `opacity` e `transform` em 0, 100 e 250 ms; tamanho da caixa constante; 3 trocas rápidas terminam no estado certo |
| D-3 | Emular toque além do fim com `Input.synthesizeScrollGesture`; verificar que `scrollTop` continua rolando, que o viewport do chat não tem `transform`, e `Performance` ≥ 50 fps em 390 px |
| D-4 | `Network.emulateNetworkConditions` lenta; ler `clip-path` durante e após o carregamento; `PerformanceObserver` de `layout-shift` com soma 0; segunda exibição sem revelação |
| D-5 | Rede lenta; medir do clique até o primeiro indicador ou resultado visível (≤ 400 ms); sem indicador quando o resultado vem em < 150 ms |
| D-6 | Menu, aba, abrir chat, enviar e voltar: `getAnimations()` vazio ou só `opacity` ≤ 100 ms |
| Geral | Desktop 1366 x 900 e 390 px; temas claro e escuro; `Emulation.setEmulatedMedia` com `prefers-reduced-motion: reduce`; erros de console vazios |

### Ordem de entrega e portões

Cada grupo (D-1 a D-6) termina com `npm run test:ci`, `npm run build`, a verificação CDP do grupo e um commit na branch `31` com mensagem `FEAT: descrição em português`. O resultado final por item é OK, FALHOU ou NÃO TESTADO, e `DOCUMENTACAO-PROJETO-APLICADO.md` registra cada item, tokens, divergências e as decisões D-3 (elástico), D-4 (máscara só com imagem real e espaço reservado), D-5 (medição de 400 ms) e D-6 (uso frequente sem entrada).
