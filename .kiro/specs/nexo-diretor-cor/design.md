# Design Document: nexo-diretor-cor

## Overview

O Diretor ainda tem a paleta antiga porque o `$nx-escopo` de `nexo/src/styles/nexo-tokens.scss` o exclui. O escopo redefine `--bg-*`, `--text-*` e `--border-color` para a paleta nova, e o menu, o cabeçalho e as telas leem essas variáveis. A solução é remover a exclusão e trocar as cores roxas fixas restantes por tokens. O diagnóstico completo, a tabela de diferenças e a decisão de escopo estão em `requirements.md`.

Mudanças:

1. `nexo-tokens.scss`: `$nx-escopo` vira `':where(.app-layout)'` e os comentários que citam o Diretor são atualizados.
2. Cores fixas: `#9b2fff` e `rgba(155, 47, 255, …)` viram `var(--nx-brand, #6D28D9)` ou `color-mix(...)` em todos os arquivos listados no Diagnóstico.
3. `relatorios-diretor.ts`: a cor do gráfico passa a ser lida do token `--nx-brand`.
4. Correções locais de layout, só se a medição apontar quebra.
5. Novo script `nexo/scripts/verificar-diretor-cor.mjs`, derivado de `verificar-diretor-visual.mjs`.
6. Atualização do `DOCUMENTACAO-PROJETO-APLICADO.md`.

Nenhum código de regra de negócio, rota, backend ou lista de itens do menu muda.

## Architecture

```mermaid
flowchart TD
    T[":root e html[data-theme='dark']<br/>--nx-brand, --nx-brand-deep, --nx-bg ..."] --> E["$nx-escopo<br/>(agora :where(.app-layout))"]
    E -->|redefine| V["--bg-card, --text-main,<br/>--text-muted, --border-color ..."]
    V --> M[Menu_Lateral menu.scss]
    V --> H[Cabecalho e Menu_Usuario]
    V --> P[Telas do Diretor]
    E -->|regras| R["cartões, campos, botões,<br/>3 riscos, avatar, progress"]
    T -->|var direto| F["cores fixas trocadas por token"]
    F --> P
```

### Decisão: remover a exclusão em vez de duplicar regras

| Opção | Resultado | Escolha |
| --- | --- | --- |
| Cores por token só em `menu.scss` | Cabeçalho, fundo e cartões continuam antigos | Não |
| Seletor extra só para o Diretor | Duas fontes de verdade | Não |
| Remover a exclusão do `$nx-escopo` | Uma regra para os quatro perfis | **Sim** |

Motivo: é a única opção que atende "igual aos outros" e "todas as telas" sem criar um segundo caminho de manutenção. O risco (quebra de layout por fonte, altura mínima de botões e animação de entrada) é medido pelo Verificador_Cor e corrigido por tela.

### Efeitos de remover a exclusão

O `$nx-escopo` com `:where()` tem especificidade zero, então o SCSS de cada componente continua vencendo. As regras que passam a valer para o Diretor:

| Regra (`nexo-tokens.scss`) | Efeito esperado no Diretor | Risco | Mitigação |
| --- | --- | --- | --- |
| Variáveis `--bg-*`, `--text-*`, `--border-color` | Paleta nova em tudo que as usa | Contraste em textos com cor fixa clara sobre fundo novo | Medir contraste nos dois temas |
| Fonte Figtree e Bricolage | Texto até ~3% mais largo | Corte em tabelas e cabeçalhos de monitoramento, relatórios e cadastro | Medir `scrollWidth` a 1366 e 390 px |
| Cartões: borda, raio 14 px, sombra | Visual igual ao Professor | Cartões com borda própria perdem a borda colorida | Cor de estado de cada tela fica no SCSS da tela (vence o escopo) |
| `.btn-gradient`, `.gradient-btn`: `min-height: 44px` | Botões mais altos | Barras de filtro mais altas | Medir sobreposição, ajustar a tela |
| `.main-content .row > [class*='col']` com `nx-rise` | Entrada animada acima de 768 px | Piscada em telas com muitos cartões | Já desligada em mobile, em `.sem-animacoes` e em `prefers-reduced-motion` |
| `.icon-square`, `.icon-box`: `orange` vira `#0E7490` | Ícones laranja viram ciano | Perde a cor semântica de "atenção" | Telas do Diretor com ícone laranja de alerta usam classe de estado própria (`.alta`, `.media`); revisar `diretor-dashboard`, `relatorios-diretor` |
| `.progress-bar`: fundo de acento e animação | Barras ciano | Barras de evasão e ocupação com cor própria | Cor de classe do componente vence (`:where`) |

### Cores fixas: regras de substituição

| Uso | Antes | Depois |
| --- | --- | --- |
| Borda em hover ou foco | `#9b2fff` | `var(--nx-brand, #6D28D9)` |
| Texto ou ícone de destaque | `#9b2fff` | `var(--nx-brand, #6D28D9)` |
| Fundo translúcido de selo | `rgba(155,47,255,0.12)` | `color-mix(in srgb, var(--nx-brand, #6D28D9) 12%, transparent)` |
| Fundo de hover | `rgba(155,47,255,0.08)` | `color-mix(in srgb, var(--nx-brand, #6D28D9) 10%, transparent)` (igual ao escopo) |
| Sombra de seleção | `rgba(155,47,255,0.25)` | `color-mix(in srgb, var(--nx-brand, #6D28D9) 25%, transparent)` |
| Borda de foto de perfil | `3px solid #9b2fff` | `3px solid var(--nx-brand, #6D28D9)` |

Os 3 riscos do botão de menu: o escopo já define hover e cor escura. Em `styles.scss` linha 302 o hover fixo passa a `color-mix(... 10% ...)` para valer também fora do escopo (telas de autenticação).

Elementos de estado (verde, vermelho, âmbar, azul, ciano de XP) ficam como estão.

### Gráfico de relatórios

`relatorios-diretor.ts` linha 101 usa `backgroundColor: 'rgba(155,47,255,0.55)'`. O Chart.js não lê variáveis CSS, então o componente lê `getComputedStyle(document.documentElement).getPropertyValue('--nx-brand')` ao montar os dados e aplica 55% de opacidade com `color-mix` resolvido por um canvas, ou converte o hex para `rgba`. O arquivo não tem hoje nenhum `effect` ligado ao tema (a busca por `effect`, `tema` e `data-theme` não encontrou nada), então a leitura acontece a cada montagem dos dados do gráfico. O gráfico passa a refletir o tema vigente quando a tela é aberta ou os dados são recalculados; a troca de tema com a tela já aberta não redesenha o gráfico, o que fica registrado como limitação conhecida (Requirement 5.4 vale para a próxima renderização).

## Components and Interfaces

| Arquivo | Alteração |
| --- | --- |
| `nexo/src/styles/nexo-tokens.scss` | `$nx-escopo: ':where(.app-layout)'`; comentários |
| `nexo/src/styles.scss` | linhas 302, 407, 455, 489, 528, 666, 685, 703 |
| `nexo/src/app/app.scss` | linha 96 |
| `nexo/src/app/menu/menu.scss` | acrescentar anel de foco por teclado só se o escopo não o cobrir (o escopo cobre `a:focus-visible`); nenhuma cor nova |
| `nexo/src/app/diretor-dashboard/diretor-dashboard.scss` | 34, 76, 83 |
| `nexo/src/app/gestao-evasao/gestao-evasao.scss` | 23, 44, 67 |
| `nexo/src/app/monitoramento-docente/monitoramento-docente.scss` | 21, 97 |
| `nexo/src/app/relatorios-diretor/relatorios-diretor.scss` e `.ts` | 32, 51, 59 e linha 101 do `.ts` |
| `nexo/src/app/catalogo/catalogo.scss` | 73 |
| `nexo/src/app/configuracoes/settings-base.scss` | 43, 104 |
| `nexo/src/app/perfil/perfil.scss` | 101 |
| `nexo/src/app/foto-perfil/foto-perfil.scss` | 49, 79 |
| `nexo/src/app/trocar-senha/trocar-senha.scss` | 26, 52 |
| `nexo/src/app/botao-ouvir/botao-ouvir.scss` | 16, 17, 20, 21 |
| `nexo/src/app/sobre/sobre.scss` | 27, 37 |
| `nexo/src/app/suporte/suporte.scss` | 9, 38, 60, 64 |
| `nexo/scripts/verificar-diretor-cor.mjs` | novo |
| `DOCUMENTACAO-PROJETO-APLICADO.md` | linhas 283 e 287 e novo item no histórico |

Outras telas do Aluno e do Professor que usam `#9b2fff` em arquivos compartilhados (`styles.scss`, `settings-base.scss`, `perfil.scss`) passam a usar o token. Isso muda esses elementos de `#9b2fff` para a Marca nos outros perfis também, o que corrige uma inconsistência existente e não altera layout.

### Verificador_Cor

Base: `verificar-diretor-visual.mjs` (núcleo CDP, `entrar`, `definirTema`, `forcarHover`, `medirLink`, `capturar`, normalização de cor por canvas). O novo script é um arquivo separado; o antigo permanece.

Interface:

- Uso: `node scripts/verificar-diretor-cor.mjs [url-base=http://127.0.0.1:4310]`
- Ambiente: `NEXO_SENHA` (padrão `123456`), `NEXO_EVIDENCIAS` (padrão `C:\Users\olafe\Documents\nexo-31-evidencias\spec1-diretor-cor`).
- Pré-requisito: front buildado e API atrás de uma mesma origem (mesmo arranjo do script antigo).
- Saída: 0 tudo certo, 1 falhas de medição, 2 Chrome ausente, 3 página sem cabeçalho em 15 s.

Fluxo:

```mermaid
sequenceDiagram
    participant S as Script
    participant C as Chrome (CDP)
    loop perfil em diretor, professor, admin, aluno
        S->>C: login pelo formulário
        loop tema em claro, escuro
            loop largura em 1366, 390
                S->>C: mede menu (repouso, hover, ativo) e cabeçalho
                S->>C: captura PNG
            end
        end
    end
    S->>C: percorre as telas do diretor (2 temas x 2 larguras)
    S->>S: compara diretor x referência e aplica critérios de layout
    S-->>S: exit 0 ou 1
```

Medidas por combinação (perfil, tema, largura):

| Grupo | Elementos | Propriedades |
| --- | --- | --- |
| Menu | `.sidebar`, `.sidebar-footer`, primeiro Link_Menu inativo, Item_Ativo | fundo, borda, texto, ícone, sombra, fonte |
| Menu, hover | Link_Menu inativo e Item_Ativo com `CSS.forcePseudoState` | fundo, ícone |
| Cabeçalho | `header.top-header`, `h2`, `.btn-hamburguer span`, `.btn-hamburguer` em hover | fundo, linha inferior, cor, família, fundo do hover |
| Menu_Usuario | painel aberto, `.user-name`, divisor, `.profile-image` ou `.avatar-placeholder-circle` | fundo, texto, borda |
| Página | `.main-content`, primeiro cartão | fundo, borda, raio |

Comparação: o Diretor é comparado com Professor, Admin e Aluno. Itens que dependem do perfil (rótulos, ordem, número de links) não entram. Cada combinação compara a mesma `(tema, largura)`. Em 390 px o menu é aberto pelo botão de 3 riscos antes da medição.

Telas do Diretor: percorridas por navegação interna (`history.pushState` não serve em Angular; usar clique no link do menu e, para `/configuracoes`, `/perfil` e `/catalogo/desafios`, `window.location` com a sessão mantida no storage). Em cada tela: `scrollWidth <= innerWidth`, título visível, ao menos um cartão ou tabela com altura > 0, e contagem de erros de console (`Runtime.consoleAPICalled` e `Log.entryAdded` com nível `error`). Capturas de página inteira em 1366 e 390 px.

## Data Models

Estruturas do script, sem persistência:

```ts
type Tema = 'claro' | 'escuro';
type Perfil = 'diretor' | 'professor' | 'admin' | 'aluno';
interface MedidaCor {
  perfil: Perfil; tema: Tema; largura: 1366 | 390;
  elemento: string; estado: 'repouso' | 'hover' | 'ativo';
  propriedade: string; valor: string; // cor normalizada: #RRGGBB ou rgba(r,g,b,a)
}
interface FalhaCor {
  perfil: Perfil; contraReferencia: Perfil; tema: Tema; largura: number;
  elemento: string; estado: string; propriedade: string; obtido: string; esperado: string;
}
interface MedidaTela {
  rota: string; tema: Tema; largura: number;
  scrollWidth: number; innerWidth: number; titulo: boolean; blocos: number; errosConsole: number;
}
```

Tabela de valores esperados da paleta (derivada de `nexo-tokens.scss`):

| Token | Claro | Escuro |
| --- | --- | --- |
| `--nx-brand` | #6D28D9 | #A78BFA |
| `--nx-brand-deep` | #5B21B6 | #7C3AED |
| `--nx-bg` (fundo da página) | #E9E6F1 | #0B0716 |
| `--nx-card` | #FFFFFF | #171128 |
| `--nx-line` (borda) | #B2A8CC | #5A4A8F |
| `--nx-text` | #1A1030 | #F4F1FF |
| `--nx-muted` (ícone em repouso) | #4B4566 | #C9C1E6 |

## Error Handling

- Chrome ausente: mensagem e código 2.
- Página sem `header.top-header` em 15 s: captura de erro e código 3.
- Tela que não abre (rota negada ou erro de API): registrada como falha de tela com o motivo, sem interromper as demais.
- Falha de medição: o script continua, acumula as falhas e encerra com código 1 ao final.
- Chart.js: se `getPropertyValue('--nx-brand')` vier vazio, o gráfico usa `#6D28D9`.
- Se a remoção da exclusão quebrar uma tela do Diretor, a correção é feita no SCSS da tela. A exclusão não volta.

## Testing Strategy

Property-based testing não se aplica: a mudança é CSS e leitura de token, sem função pura com espaço de entrada amplo. A seção de propriedades de corretude foi omitida. A cobertura vem de:

- **Verificador_Cor** (teste de integração visual): igualdade de cores computadas entre perfis, nos dois temas e em 1366 e 390 px, e checagem de layout das 15 telas. É a evidência principal.
- **Testes unitários (Vitest via `ng test`)**:
  - `menu.spec.ts` continua passando, sem alteração de itens.
  - Um teste para o helper de cor do gráfico de relatórios: com `--nx-brand` definido no `documentElement`, o helper devolve `rgba` com a opacidade pedida; sem a variável, devolve o valor de reserva.
- **Verificação estática**: busca por `#9b2fff` e `rgba\(\s*155\s*,\s*47\s*,\s*255` em `nexo/src` com zero ocorrências, executada pelo próprio script ou por `Select-String` na tarefa final.
- **Build**: `npm run build` confirma que os orçamentos (`anyComponentStyle` 7766 b de aviso e 8472 b de erro) não estouraram.
- **Teste de regressão do escopo**: o Verificador_Cor compara um cartão do Diretor com um cartão do Admin (`/admin-dashboard`, rota comum aos dois perfis) para confirmar a mesma borda e o mesmo raio.
