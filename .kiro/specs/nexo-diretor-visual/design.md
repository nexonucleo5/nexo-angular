# Design Document

## Overview

A mudança é só de estilo e de verificação. Não há código de aplicação novo além de CSS.

- **SPEC-21**: reescrever `.sidebar-link` em `nexo/src/app/menu-diretor/menu-diretor.scss` para espelhar `menu-professor.scss`. O `nexo-tokens.scss` não muda.
- **SPEC-22**: as regras da F30 já cobrem o caso principal. O design acrescenta um Verificador_Visual que mede o cabeçalho e só corrige o CSS se a medição falhar.

Decisão principal: os tokens `--nx-brand`, `--nx-brand-deep` e `--nx-radius-card` ficam em `:root` e em `html[data-theme='dark']` (`nexo-tokens.scss` linhas 6 a 50), fora do `$nx-escopo`. O menu do Diretor pode usá-los sem tirar o Diretor da exclusão. Remover a exclusão alteraria cards, formulários, botões, tipografia e animações de todas as telas do Diretor (linhas 120 a 282), o que a spec proíbe. O Admin seguiu o mesmo caminho: regra própria para o menu (linhas 229 a 242).

Alternativas descartadas:

| Alternativa | Motivo |
|---|---|
| Remover `:not(:has(app-menu-diretor))` do `$nx-escopo` | Muda todas as telas do Diretor |
| Regra `app-menu-diretor .sidebar-link` em `nexo-tokens.scss` (como o Admin) | Funciona, mas espalha o estilo em dois arquivos; o SCSS do componente já é o lugar do Professor |
| Editar o SCSS do componente (escolhida) | Uma mudança local, espelha o Professor, sem risco para outras telas |

## Architecture

```mermaid
flowchart LR
  T[nexo-tokens.scss<br/>tokens em :root e dark] --> MD[menu-diretor.scss]
  T --> MP[menu-professor.scss]
  MD --> V[Verificador_Visual]
  MP --> V
  S[styles.scss<br/>HEADER COM A BARRA ABERTA] --> H[header.top-header]
  U[menu-usuario.scss<br/>reticências] --> H
  H --> V
  V --> E[Capturas em nexo-31-evidencias]
```

## Components and Interfaces

### 1. `menu-diretor.scss` (alterado)

Substituir o bloco `.sidebar-link` (linhas 15 a 31) por valores equivalentes aos do Professor:

| Propriedade | Antes | Depois |
|---|---|---|
| `border-radius` | `20px` | `var(--nx-radius-card, 14px)` |
| `font-size` | `16px` | `17px` |
| ícone `font-size` | `20px` | `22px` |
| `transition` | `background 0.2s` | `background 0.2s, color 0.2s` |
| hover, fundo | `rgba(155, 47, 255, 0.08)` | `color-mix(in srgb, var(--nx-brand, #6D28D9) 10%, transparent)` |
| hover, ícone | `#9b2fff` | `var(--nx-brand, #6D28D9)` |
| ativo, fundo | `var(--nx-brand-deep, #5B21B6)` (já igual) | sem mudança |
| ativo, sombra | `0 8px 24px rgba(102, 65, 190, 0.25)` | `0 8px 20px color-mix(in srgb, var(--nx-brand-deep, #5B21B6) 30%, transparent)` |
| ativo + hover | inexistente | `color-mix(in srgb, var(--nx-brand-deep, #5B21B6) 85%, #000000)` |

Também copiar do Professor: `white-space: nowrap` no `span`, `pointer-events: auto` e a cor do `span` no item ativo. `menu-diretor.html` não muda, então ordem e destino dos links ficam intactos.

### 2. Cabeçalho (sem mudança prevista)

Regras existentes: `styles.scss` linhas 888 a 892, `menu-usuario.scss` linhas 15 e 16 e `app.scss` linhas 41 a 55. Se o Verificador_Visual apontar falha, a correção entra em `styles.scss`, na seção "HEADER COM A BARRA ABERTA", com seletor que vale para todos os papéis. Hipótese a medir: entre 992 e 1200 px o `h2` não tem reticências e depende do `overflow: hidden` da coluna esquerda, o que pode cortar o título do Diretor.

### 3. Verificador_Visual (novo)

Arquivo: `nexo/scripts/verificar-diretor-visual.mjs` (Node, sem dependências).

- Sobe o Chrome com `--headless=new --remote-debugging-port=<livre> --user-data-dir=<temp>`.
- Lê `http://127.0.0.1:<porta>/json` e abre o WebSocket nativo do Node (`WebSocket` global, Node 22 ou superior; se a versão for menor, usar `--experimental-websocket`).
- Métodos CDP: `Page.navigate`, `Emulation.setDeviceMetricsOverride`, `Runtime.evaluate`, `Page.captureScreenshot`, `Input.dispatchMouseEvent` para o hover.
- Autenticação: o script define a sessão como o app espera (a tarefa 3.1 identifica o mecanismo em `AuthService`) e, se não for possível sem backend, intercepta as chamadas da API com o domínio `Fetch` do CDP e devolve respostas simuladas.
- Medições, para papéis `diretor` e `professor`, temas claro e escuro:
  - `getComputedStyle` de `background-color`, `color` do ícone, `border-radius`, `font-size` do Link_Menu em repouso, em hover e ativo.
  - Larguras 900, 1000, 1100 e 1200 px, barra aberta e fechada: `getBoundingClientRect()` do botão de menu, `h2`, `.logo-header` (se `display` diferente de `none`) e `app-menu-usuario`. Falha se dois retângulos se intersectarem, se `.user-name` ou `.user-class` tiverem `scrollWidth` maior que `clientWidth` sem `text-overflow: ellipsis`, ou se `document.documentElement.scrollWidth` exceder a largura da janela.
- Saída: tabela no console, código de saída diferente de zero em falha e capturas PNG em `C:\Users\olafe\Documents\nexo-31-evidencias\`.

## Data Models

Sem alteração de banco, API ou modelos TypeScript. O Verificador_Visual usa estas estruturas em memória:

```js
// Medição de estilo de um link
{ papel, tema, estado: 'repouso'|'hover'|'ativo', fundo, corIcone, raio, fonte, fonteIcone }
// Medição do cabeçalho
{ papel, largura, barra: 'aberta'|'fechada', retangulos: { menu, titulo, logo|null, usuario }, sobreposicoes: [], cortes: [] }
```

## Error Handling

- Chrome não encontrado no caminho informado: o script encerra com mensagem clara e código 2.
- Porta de depuração ocupada: o script escolhe outra porta livre.
- Falha de autenticação simulada ou página sem `header.top-header` após 15 s: o script encerra com código 3 e salva uma captura do estado.
- O processo do Chrome e o diretório temporário são sempre encerrados e removidos, também em erro.

## Testing Strategy

Property-based testing não se aplica: a mudança é CSS e verificação de renderização, sem função pura com espaço de entrada amplo. A estratégia usa:

- **Verificação automatizada em navegador** (Verificador_Visual): cores, raio, fontes e retângulos descritos acima. Cobre os Requirements 1, 2, 4, 5 e 6.
- **Testes de unidade existentes** (`npm run test:ci` em `nexo/`): garantem que nada quebrou. Não há teste novo de componente, pois `menu-diretor.html` e `.ts` não mudam.
- **Build** (`npm run build` em `nexo/`): confirma que o SCSS compila e respeita os orçamentos de tamanho do `angular.json`.
- **Comparação de escopo** (Requirement 3): o Verificador_Visual mede estilos de um card, um botão e um campo de uma tela do Diretor antes e depois, e os valores devem ser iguais. Em alternativa, o `git diff` deve mostrar só `menu-diretor.scss` e, se necessário, a seção de cabeçalho de `styles.scss`.
- **Pendência humana**: conferência visual final dos prints em `C:\Users\olafe\Documents\nexo-31-evidencias\`.
