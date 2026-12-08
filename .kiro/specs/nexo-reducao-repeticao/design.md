# Design Document

## Overview

O design troca cópias por dados. Cada SPEC substitui N componentes parecidos por um componente que lê uma lista tipada por Perfil. Nada de endpoint novo, exceto o SPEC-06 (logs para o diretor, sem nome e IP). Código de referência: `C:\nexo-angular-31`, branch `31`.

**Linguagem:** TypeScript (Angular 21, sem zone.js, standalone, `signal`) no front e Java (Spring Boot, Maven) no back. O design usa código real, então não há pergunta de linguagem pendente.

**Decisões gerais**

| Decisão | Motivo |
| --- | --- |
| Listas de itens, seções e blocos ficam em arquivos `.ts` tipados, não em JSON | O compilador acusa rota, ícone ou perfil inexistente. |
| Estado que muda após chamada assíncrona é `signal` | Sem zone.js, campo comum não redesenha a tela. |
| Rotas antigas ficam com `redirectTo` | Link compartilhado e favorito continuam abrindo. |
| Um commit por SPEC | Reverter um SPEC não desfaz os outros. |
| A privacidade dos logs é imposta no servidor | Ocultar coluna na tela não protege a resposta HTTP. |

**Pesquisa e fontes que informam o design**

- Bootstrap 5.3 permite importar partes do SCSS (`functions`, `variables`, `mixins`, `root`, `reboot`, `containers`, `grid`, `utilities`) e filtrar o mapa `$utilities` ([Bootstrap: Sass e otimização](https://getbootstrap.com/docs/5.3/customize/optimize/)). É o caminho do Bootstrap_Enxuto.
- Angular `@defer` gera import dinâmico do componente e das dependências usadas só dentro do bloco ([Angular: deferrable views](https://angular.dev/guide/templates/defer)). É o caminho do `app-grafico`.
- Chart.js 4 é "tree-shakable": registra-se só o que se usa com `Chart.register(...)`, e ng2-charts expõe `provideCharts({ registerables: [...] })` ([Chart.js: integração](https://www.chartjs.org/docs/latest/getting-started/integration.html), [ng2-charts](https://github.com/valor-software/ng2-charts)).

*Conteúdo reformulado de documentação pública, sem cópia literal.*

## Architecture

```mermaid
flowchart TD
    App[app.ts / app.html] -->|role| MenuUnico[Menu_Unico app-menu]
    MenuUnico --> Itens[menu-itens.ts: Itens_Do_Menu por Perfil]
    App --> MenuUsuario[app-menu-usuario - inalterado]
    Rotas[app.routes.ts] --> Chat[/mensagens: app-chat/]
    Rotas --> Central[/comunicacao: Avisos, Dúvidas, Perfil do Aluno/]
    Rotas --> Config[/configuracoes: Tela_Configuracoes/]
    Rotas --> Perfil[/perfil: Tela_Perfil/]
    Rotas --> Logs[/logs: Tela_Logs/]
    Rotas -->|redirect| Antigas[/auditoria, /menu-diretor/]
    Chat --> Socket[ChatSocketService - único]
    Config --> Secoes[config-secoes.ts + componentes de seção]
    Config --> Store[settings-store.ts: único dono do tema]
    Perfil --> Blocos[perfil-blocos.ts]
    Logs --> API[/api/auditoria/**: ADMIN completo, DIRETOR sem nome e IP/]
    Telas[4 telas com gráfico] -->|@defer| Grafico[app-grafico + Chart.js]
    Estilos[styles.scss + Bootstrap_Enxuto] --> Sprite[nexo-icons.svg via app-icone]
```

Ordem de implementação: SPEC-01 → 08, porque o SPEC-02 define o Menu_Unico antes de os SPEC-03 e SPEC-06 adicionarem itens a ele, e o SPEC-08 mede os budgets só depois do SPEC-07.

Itens "Chat" do professor e "Logs" do diretor e do admin: o SPEC-02 cria a lista com os itens atuais. O SPEC-03 adiciona "Chat" ao professor e o SPEC-06 troca `/auditoria` por `/logs` e adiciona "Logs" ao diretor. Cada um altera só `menu-itens.ts`.

## Components and Interfaces

### SPEC-01: `.gitignore`, `.dockerignore` e CI

- `.gitignore` (raiz): acrescenta `dist.zip`, `/nexo/dist.zip`, `/nexo/dist`, `*.zip`.
- `.dockerignore`: acrescenta `*.zip` e `**/dist`, e confirma que não remove nada que o `Dockerfile` copia (conferir o `COPY` antes).
- `ci.yml`, job `build-frontend`, passo novo depois do checkout: `git ls-files '*.zip'` e falha se a saída não for vazia, com `::error::` citando o arquivo. Sem dependência de ação de terceiros.

### SPEC-02: Menu_Unico

Arquivos novos em `menu/` (o diretório e o seletor `app-menu` já existem para o aluno e são reaproveitados):

```ts
// menu/menu-itens.ts
import { RoleCliente } from '../services/auth.service';

export interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: string; // id do sprite sem o prefixo "ic-", ex.: 'grid'
}

export const ITENS_DO_MENU: Record<RoleCliente, readonly ItemMenu[]> = { /* uma lista por Perfil */ };
```

```ts
// menu/menu.ts
@Component({
  selector: 'app-menu',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  host: { '[attr.data-perfil]': 'perfil()' },
})
export class Menu {
  readonly perfil = input.required<RoleCliente>();
  readonly itens = computed(() => ITENS_DO_MENU[this.perfil()]);
}
```

```html
<!-- menu/menu.html -->
<aside class="sidebar" id="sidebar-principal">
  <div>
    <nav class="sidebar-menu">
      <ul class="sidebar-list">
        @for (item of itens(); track item.rota) {
          <li>
            <a [routerLink]="item.rota" routerLinkActive="active" class="sidebar-link">
              <svg class="ic" aria-hidden="true"><use [attr.href]="'assets/icones/nexo-icons.svg#ic-' + item.icone"></use></svg>
              <span>{{ item.rotulo }}</span>
            </a>
          </li>
        }
      </ul>
    </nav>
  </div>
  <div class="sidebar-footer"><p>© 2026 NEXO · V. 1.0</p></div>
</aside>
```

- `app.html` troca os quatro `@if` por `<app-menu [perfil]="usuario.role" />`. Hoje o `@else` final (diretor) captura qualquer role desconhecida; o `RoleCliente` é fechado, então a troca não perde caso.
- `menu.scss` recebe o SCSS do Professor já alinhado pela spec `nexo-diretor-visual` (`--nx-brand`, `--nx-brand-deep`, `--nx-radius-card`, 17 px, ícone 22 px). Antes de copiar, a tarefa 2.1 confirma que essa spec foi aplicada em `menu-diretor.scss` e `menu-professor.scss`; se não foi, a tarefa para e registra o bloqueio.
- Migração de seletores (Requirement 2.8): em `styles.scss` e `styles/nexo-tokens.scss`, `app-menu-diretor`, `app-menu-professor` e `app-menu-admin` passam a `app-menu`; o `$nx-escopo` passa de `:where(.app-layout:not(:has(app-menu-diretor)))` para `:where(.app-layout:not(:has(app-menu[data-perfil='diretor'])))`; a regra própria do admin em `nexo-tokens.scss` (linha 231) passa a `app-menu[data-perfil='admin'] .sidebar .sidebar-list .sidebar-link`. Antes de remover as cópias, a tarefa mede o resultado visual do admin e do aluno para não regredir a regra de especificidade descrita no comentário de `styles.scss` ("estilo de componente sai com `[_ngcontent]`").
- Remove `menu-professor/`, `menu-diretor/`, `menu-admin/` e a rota `menu-diretor`, trocada por `{ path: 'menu-diretor', redirectTo: '/diretor-dashboards', pathMatch: 'full' }`.

**Itens por Perfil (ordem e posição de hoje, mais as adições dos SPEC-03 e SPEC-06):**

| Perfil | Itens (rota: rótulo, ícone) |
| --- | --- |
| aluno | `/materias` Matérias `book`; `/desafios` Desafios `target`; `/dashboards` Dashboard `grid`; `/meus-niveis-notas` Meus Níveis e Notas `trend`; `/mensagens` Chat `chat` |
| professor | `/professor-dashboard` Dashboard `grid`; `/diario-classe-professor` Diário de Classe `book`; `/avaliacao` Avaliação `file`; `/notas-engajamento` Notas e Engajamento `trend`; `/comunicacao` Comunicação `chat`; **(SPEC-03)** `/mensagens` Chat `chat`; `/meus-conteudos` Meus Conteúdos `book` |
| diretor | `/diretor-dashboards` Dashboard `grid`; `/evasao` Gestão de Evasão `user`; `/monitoramento` Monitoramento Docente `users`; `/mensagens` Chat `chat`; `/inscricoes` Inscrições `users`; `/relatorios` Relatórios `trend`; `/admin-dashboard` Administração `grid`; `/contas` Contas de acesso `users`; `/catalogo` Catálogo `file`; `/cadastro` Cadastros `user`; **(SPEC-06)** `/logs` Logs `clock` |
| admin | `/admin-dashboard` Painel `grid`; `/contas` Contas `shield`; `/catalogo` Catálogo `grid`; `/inscricoes` Inscrições `users`; `/cadastro` Cadastros `user`; `/logs` Logs `clock` (hoje `/auditoria`) |

Decisão registrada: o Chat do professor entra depois de "Comunicação" para o professor chegar ao chat em um clique, já que a aba "Chat" sai de `/comunicacao`.

### SPEC-03: chat único

- `ChatSocketService` não muda de API. A tarefa 3.1 apenas confirma por busca que não há outro `new WebSocket` no projeto e adiciona um teste unitário dos sinais.
- `Comunicacao`: remove `Chat` de `imports`, remove a aba "Chat" e o `<app-chat>`, e remove o modelo de conversa legado (`MensagemView`, `mensagens`, `mensagemSelecionada`, `textoResposta`, `enviarResposta`, `ComunicacaoService.listarConversas` e `responder` se ficarem sem uso). A estatística "Conversas" do cabeçalho da tela depende de `mensagens()`; a tarefa 3.2 decide, pelo template, entre manter só a contagem (chamada a `listarConversas`) ou trocar por link para `/mensagens`, e registra a escolha em "Divergências".
- Aba inicial: `abaAtiva` passa a começar em `'avisos'`. `ngOnInit` lê `aba` da query string: `mensagens` → `router.navigate(['/mensagens'], { replaceUrl: true })`.
- Rota `comunicacao` fica como está (`roleGuard('professor')`); a aba "Chat" some, e quem digitar `/comunicacao?aba=mensagens` é redirecionado.
- Status da conexão: o texto vem hoje de `chat.html` a partir de `conectando()` e `conectado()`. A tarefa 3.3 extrai um `computed` `statusConexao` (`'Conectando' | 'Conectado' | 'Desconectado'`) em `chat.ts` e usa-o no template, para um só ponto de verdade. Não há segunda cópia a remover (o Chat é um só); o ganho é teste direto.

### SPEC-04: Tela_Configuracoes

```ts
// configuracoes/config-secoes.ts
export interface SecaoConfig {
  id: string;                 // 'aparencia', 'notificacoes', ...
  titulo: string;
  componente: Type<unknown>;  // componente de seção (standalone)
}
export const SECOES_POR_PERFIL: Record<RoleCliente, readonly SecaoConfig[]> = { /* … */ };
```

- `Configuracoes` passa a desenhar `@for (secao of secoes(); track secao.id) { <ng-container *ngComponentOutlet="secao.componente" /> }` dentro do `<section class="page-content">` e dos cards de `settings-base.scss`.
- Cada seção vira um componente em `configuracoes/secoes/` que injeta o service do Perfil correto pelo `inject` do service ativo. Para não quebrar os tipos diferentes dos quatro services (`ConfiguracaoAlunoService`, etc.), as seções comuns (Aparência e outras que a tarefa 4.1 confirme idênticas) recebem uma interface mínima (`isDarkMode`, `settings().aparencia`, `updateSection`), definida em `settings-store.ts` como `PerfilSettings` (já existe de forma parcial em `app.ts`; passa a ser exportada de um só lugar).
- Seções específicas (por exemplo "Estudos" do aluno, com o modo foco) ficam em componentes próprios.
- A unificação segue a ordem: 1) extrair Aparência; 2) extrair as demais comuns; 3) mover as específicas para `secoes/`; 4) apagar `configuracao-*.html` e `.ts` que sobraram. Os services e models de `configuracao-*` permanecem.
- Tema: `settings-store.ts` continua único. Um teste de fontes (`core/fontes.spec.ts`) lê os `.ts` e `.html` de `src/app` e falha se `nexo_tema` ou `data-theme` aparecerem fora de `settings-store.ts`, `logo-nexo.ts` (somente leitura do atributo, já documentado) e dos próprios specs.

### SPEC-05: Tela_Perfil

```ts
// perfil/perfil-blocos.ts
export const BLOCOS_POR_PERFIL: Record<RoleCliente, readonly Type<unknown>[]> = {
  aluno: [PerfilAlunoBloco],
  professor: [PerfilProfessor],
  diretor: [PerfilDiretor],
  admin: [],            // a confirmar na tarefa 5.1
};
```

- O cabeçalho (`app-foto-perfil`, nome, edição, `salvando`, `mensagem`) fica em `Perfil`. O bloco do aluno (estatísticas, progresso, matérias) sai de `perfil.html` para `PerfilAlunoBloco`, e `perfil-professor/` e `perfil-diretor/` mudam apenas de pasta se a tarefa 5.2 decidir mover; senão ficam onde estão e são só referenciados na lista.
- Estado do cabeçalho e dos blocos que muda após HTTP é `signal` (já é, em `perfil.ts`; os blocos novos seguem a regra).
- `perfil-base.scss` e `perfil.scss` ficam; a tarefa 5.2 só remove regras que ficarem sem uso depois de mover os blocos.

### SPEC-06: Tela_Logs

Front:

- Rota `logs` (`authGuard`, `roleGuard('admin', 'diretor')`) carrega o componente hoje chamado `Auditoria`, renomeado para `Logs` (pasta `logs/`, `smart_relocate` atualiza os imports). `logs-sistema/` e `auditoria/logs-tabela.scss` vão junto.
- `{ path: 'auditoria', redirectTo: '/logs', pathMatch: 'full' }`.
- O componente lê `authService.usuarioLogado()?.role`; `ehAdmin = computed(...)`. Colunas e filtro de nome e IP ficam sob `@if (ehAdmin())`.
- O menu: o item "Logs" aponta para `/logs` para admin e diretor.

Back:

- `AuditoriaController` e `LogsSistemaController`: `@PreAuthorize("hasAnyRole('ADMIN','DIRETOR')")`.
- DTOs: os campos de nome e IP (a confirmar em 6.1 em `EventoAuditoriaDTO` e `LogAplicacaoDTO`) são preenchidos só quando `Authentication` tem `ROLE_ADMIN`; para o diretor viram `null` e são omitidos do JSON. A decisão fica em uma função pura `RedacaoLogs.paraPerfil(dto, ehAdmin)` (ou nome equivalente já usado no pacote `service`), usada pelos dois controllers.
- A busca livre do diretor usa só os campos não sensíveis: a consulta recebe `incluirIdentidade = ehAdmin`.
- `SecurityConfig` e `SemDadosSensiveisTest`/`AutorizacaoTest`: ajustar as expectativas que hoje afirmam 403 para o diretor nessas rotas e acrescentar os casos de aluno e professor.
- Ponto de decisão humana: se a resposta for "diretor continua sem acesso", nenhuma alteração de back ou de menu do diretor é feita e `/logs` fica `roleGuard('admin')`.

### SPEC-07: Bootstrap_Enxuto e Icone

Medição (tarefa 7.1), tudo fora do repositório, em Evidencias:

- `ng build --configuration production --stats-json` guarda `stats.json` e o tamanho de `styles-*.css`.
- Script Node (em Evidencias, não no repositório) lê os HTML/TS/SCSS de `src/app` e produz `bi-usados.json` (nomes e quantidade) e `bootstrap-usados.json` (classes presentes em `class="…"`, `[class.*]` e `ngClass`, cruzadas com as classes definidas no Bootstrap).

Bootstrap_Enxuto: `src/styles/bootstrap-enxuto.scss` importa de `bootstrap/scss/…` somente `functions`, `variables`, `variables-dark`, `maps`, `mixins`, `utilities` (com `$utilities` filtrado às famílias medidas), `root`, `reboot`, `containers`, `grid` e os componentes medidos (`buttons`, `card`, `forms`, `tables`, `badge`, `modal`… só se a medição mostrar uso), seguidos de `utilities/api`. `angular.json` troca `bootstrap.min.css` por esse arquivo. Cada vez que um componente é removido, o build e a captura por perfil provam que a tela não mudou.

Icone:

```ts
// icone/icone.ts
@Component({
  selector: 'app-icone',
  template: `<svg class="ic" aria-hidden="true"><use [attr.href]="href()"></use></svg>`,
})
export class Icone {
  readonly nome = input.required<string>();    // aceita 'ic-x', 'x' ou o antigo 'bi-x'
  readonly href = computed(() => `assets/icones/nexo-icons.svg#${resolverIcone(this.nome())}`);
}
```

- `icone/mapa-bi.ts` tem `MAPA_BI: Record<string, string>` com os 58 `bi-*` medidos e `resolverIcone()`. O mapa existe para dados em TypeScript (`materias.data.ts` etc.): troca-se o dado para `ic-*` direto onde possível, e o mapa só fica se algum dado dinâmico de backend ainda usar `bi-*` (a tarefa 7.3 confirma; se ficar sem uso, o mapa é apagado).
- Sprite: adicionar símbolos para os `bi-*` sem equivalente, com `viewBox="0 0 16 16"` e os caminhos do Bootstrap Icons (MIT; a licença entra em comentário no SVG). O estilo da classe `.ic` (tamanho, `fill: currentColor`) já existe em `styles.scss` e é conferido na tarefa.
- Verificação de fontes: `core/fontes.spec.ts` ganha a regra "nenhuma ocorrência de `\bbi-[a-z]` em `src/app` e `src/styles.scss`" depois da migração.

### SPEC-08: `app-grafico` e budgets

```ts
// grafico/grafico.ts
@Component({
  selector: 'app-grafico',
  imports: [BaseChartDirective],
  providers: [provideCharts({ registerables: [BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend /* + os tipos que a medição achar */] })],
  template: `<canvas baseChart [type]="tipo()" [data]="dados()" [options]="opcoes()"></canvas>`,
})
export class Grafico {
  readonly tipo = input.required<ChartType>();
  readonly dados = input.required<ChartConfiguration['data']>();
  readonly opcoes = input<ChartOptions>({});
}
```

- Nas quatro telas: `@defer (on idle) { <app-grafico …/> } @placeholder { <div class="grafico-carregando">…</div> } @error { <p>Não foi possível carregar o gráfico.</p> }`. O `Grafico` só é referenciado dentro do `@defer`, então o compilador gera o import dinâmico e tira Chart.js do chunk da tela.
- Tipos usados: a tarefa 8.1 lista os `type` e `ChartConfiguration` de cada tela (`bar`, e outro se houver, como `doughnut` ou `line`) para fechar a lista de `registerables`.
- Os dados do gráfico (`chartData()`, `distChartData`, etc.): as telas que hoje usam campo comum (`distChartData` em `notas-engajamento`) passam a `signal`/`computed`, conforme a regra do projeto.
- Budgets (tarefa 8.4): depois do Build_Producao final dos SPEC-07 e 08, medir `initial` (soma de scripts e estilos iniciais) e o maior `anyComponentStyle`. Em `angular.json`: `maximumError = ceil(medido × 1,20)` e `maximumWarning = ceil(medido × 1,10)`. Exemplo: medido 640 kB → aviso 704 kB, erro 768 kB.

## Data Models

Sem tabela nova nem migração. Tipos novos, todos no front, exceto `RedacaoLogs`:

| Tipo | Local | Campos |
| --- | --- | --- |
| `ItemMenu` | `menu/menu-itens.ts` | `rota`, `rotulo`, `icone` |
| `SecaoConfig` | `configuracoes/config-secoes.ts` | `id`, `titulo`, `componente` |
| `PerfilSettings` | `configuracoes/settings-store.ts` | `isDarkMode`, `alternarTema()`, e o mínimo comum das seções |
| Lista de blocos | `perfil/perfil-blocos.ts` | `Record<RoleCliente, Type[]>` |
| `RedacaoLogs` | `backend/.../service/` | `paraPerfil(dto, ehAdmin)`; zera nome e IP para o diretor |
| `MAPA_BI` | `icone/mapa-bi.ts` | `Record<string, string>` com os 58 nomes medidos |

## Error Handling

| Situação | Tratamento |
| --- | --- |
| Perfil sem lista de itens, seções ou blocos | `Record<RoleCliente, …>` exige todas as chaves; erro de compilação. |
| Falha ao carregar o Chunk_Grafico | Bloco `@error` com mensagem; o restante da tela segue. |
| Falha ao carregar avisos ou dúvidas em `/comunicacao` | Mantém o comportamento atual (cada chamada tem `subscribe` próprio; falha de alunos já usa `erroAlunos`). |
| Falha de rede ao salvar nome no perfil | Mensagem de erro no `signal` `mensagem`; nome anterior preservado. |
| Diretor chama endpoint de logs | 200 com nome e IP nulos; aluno e professor, 403 pelo `@PreAuthorize`. |
| Rota antiga acessada | `redirectTo` (inclui `?aba=mensagens`, tratado no `ngOnInit`). |
| Medição de `ng build --stats-json` falha | A tarefa para; não se altera `angular.json` sem medição. |
| Spec `nexo-diretor-visual` ainda não aplicada | A tarefa 2.1 para e registra o bloqueio. |

## Testing Strategy

Property-based testing não se aplica, e por isso este documento não tem seção de propriedades de corretude nem usou a ferramenta de pré-análise. A feature é refatoração de estrutura de telas e de empacotamento (roteamento, renderização, CSS, ícones, build e CI), que se verifica melhor com testes de exemplo, verificação de fontes, builds e capturas. A única lógica pura, `RedacaoLogs.paraPerfil`, é pequena e coberta por um teste de exemplo por Perfil. Usa-se:

- **Testes unitários (Vitest, `npm run test:ci`)**: `ITENS_DO_MENU` por Perfil (links, ordem e ícones existentes no Sprite); `Menu` desenha um `a.sidebar-link` por item; `statusConexao` do Chat (`conectando`, `conectado`, ambos falsos); `SECOES_POR_PERFIL` cobre os quatro Perfis com as seções esperadas; `BLOCOS_POR_PERFIL`; `Logs` oculta nome e IP para o diretor; `Grafico` com `registerables` mínimos.
- **Testes de fontes (`core/fontes.spec.ts`)**: tema só em `settings-store.ts`; nenhum `bi-`; Chart.js e ng2-charts só importados em `grafico/`; nenhum `new WebSocket` fora do `ChatSocketService`.
- **Testes de backend (`mvnw test`)**: `LogsSistemaTest` e `AuditoriaTest` com admin (nome e IP presentes), diretor (ausentes) e aluno e professor (403); `AutorizacaoTest` ajustado.
- **CI**: passo que falha com `.zip` rastreado (verificado localmente com um arquivo temporário não commitado, apagado em seguida).
- **Build**: Build_Producao ao final de cada SPEC, com `--stats-json` nos SPEC-07 e 08.
- **Visual (Chrome sem interface)**: script Node com `child_process` abre `C:\Program Files\Google\Chrome\Application\chrome.exe --headless=new --remote-debugging-port=<porta> --user-data-dir=<temp>`, lê `http://127.0.0.1:<porta>/json/version`, conecta ao `webSocketDebuggerUrl` com o `WebSocket` nativo do Node 22 e usa CDP (`Page.navigate`, `Runtime.evaluate`, `Page.captureScreenshot`, `Runtime.exceptionThrown` e `Log.entryAdded` para erros de console). Login pelo formulário com as contas do `DataSeeder`; a tarefa lê as credenciais do seed e do `.env.example` e não as grava na spec. Scripts e capturas ficam em `C:\Users\olafe\Documents\nexo-31-evidencias\`, fora do repositório.
- **Humana**: decisão do SPEC-06, aprovação do visual do Menu_Unico e das capturas por Perfil.
