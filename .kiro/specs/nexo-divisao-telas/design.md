# Design Document

## Overview

O design divide sete telas do Frontend (`nexo/src/app`) sem mudar o modelo de dados e quase sem mudar o Backend. Cada tela nova reaproveita o serviço HTTP e os DTOs que já existem. O trabalho é mover template e lógica para componentes standalone novos, ajustar `app.routes.ts` e o Menu_Unificado, e cobrir acesso por perfil com testes.

Premissas e dependências:

- Implementação posterior às specs `nexo-diretor-visual` (bloco D) e `nexo-reducao-repeticao` (bloco A). O design assume Menu_Unificado (um componente por perfil, lista de links em um único lugar) e Chat_Unificado (um `Chat` para `/mensagens`).
- Angular 21 sem zone.js: todo estado que muda depois de uma chamada assíncrona é `signal`. Campos com `[(ngModel)]` simples já funcionam porque o evento de DOM dispara a detecção; qualquer valor atualizado dentro de `subscribe` usa signal.
- Componentes standalone, `loadComponent`, estilo do código existente (`inject()`, `readonly`, `@if`/`@for`).

Decisões:

| Decisão | Motivo |
|---|---|
| Rotas planas (`catalogo/desafios`, `diario-classe/frequencia`) sem `children` | Segue o padrão atual de `app.routes.ts`, em que cada rota tem seu `loadComponent` |
| Alertas extraídos para função pura em `diretor-dashboard/alertas.util.ts` | Painel e tela usam as mesmas regras; contagem sempre igual |
| Tela_Correcoes somente leitura | Não existe ação de corrigir no código (botão sem handler) |
| Sem reordenação de desafios | Não existe hoje; fora de escopo |
| Chat: largura por `matchMedia('(max-width: 768px)')` em signal | Funciona sem zone.js e evita `@HostListener('resize')` |
| Redirect por perfil via `canActivate` que devolve `UrlTree` | `redirectTo` estático não conhece o perfil |

## Architecture

```mermaid
flowchart TD
  R[app.routes.ts] -->|authGuard + roleGuard| C1[Catalogo /catalogo]
  R --> C2[CatalogoDesafios /catalogo/desafios]
  R --> A[Alertas /alertas]
  R --> K[CorrecoesPendentes /correcoes-pendentes]
  R --> F[DiarioFrequencia /diario-classe/frequencia]
  R --> D[DiarioConteudo /diario-classe/conteudo]
  R --> P[MeuProgresso /meu-progresso]
  R --> M[Materias /materias]
  R --> I[Inscricoes /inscricoes]
  R -.redirect.-> X[/diario-classe-professor, /matriculas/]
  M -. perfil errado .-> G[redirecionarPorPerfil]
  I -. perfil errado .-> G
  PD[DashboardDiretor] --> AU[alertas.util.ts]
  A --> AU
```

Fluxo de acesso: `authGuard` (sem sessão vai para `/login`), `roleGuard` (perfil errado vai para o painel do próprio perfil, já implementado em `core/guards.ts` com `destinoInicial`), e `@PreAuthorize` no Backend como segunda barreira.

## Components and Interfaces

### Rotas (`app.routes.ts`)

| Rota | Perfis | Componente | Observação |
|---|---|---|---|
| `/catalogo` | admin, diretor | `Catalogo` (só conteúdos) | sem abas |
| `/catalogo/desafios` | admin, diretor | `CatalogoDesafios` (novo) | lista + publicar |
| `/alertas` | diretor | `Alertas` (novo) | |
| `/correcoes-pendentes` | professor | `CorrecoesPendentes` (novo) | somente leitura |
| `/diario-classe/frequencia` | professor | `DiarioFrequencia` (novo) | |
| `/diario-classe/conteudo` | professor | `DiarioConteudo` (novo) | |
| `/diario-classe-professor` | n/a | redirect para `/diario-classe/frequencia` | `pathMatch: 'full'` |
| `/meu-progresso` | aluno | `MeuProgresso` (novo) | |
| `/materias` | aluno | `Materias` | direto, sem wrapper |
| `/inscricoes` | admin, diretor | `Inscricoes` | direto, sem wrapper |
| `/materias` (outros perfis), `/inscricoes` (aluno, professor) | n/a | redirect por perfil | ver abaixo |

Como `/materias` e `/inscricoes` precisam de duas decisões (mostrar ou redirecionar), cada rota usa `canActivate: [authGuard, perfilOuRedireciona(...)]`. A função nova em `core/guards.ts`:

```ts
/** Libera os perfis listados; os demais vão para o destino indicado por perfil. */
export function perfilOuRedireciona(
  permitidos: RoleCliente[],
  destinos: Partial<Record<RoleCliente, string>>,
): CanActivateFn;
```

- `/materias`: permitidos `['aluno']`; destinos `{ diretor: '/inscricoes', admin: '/inscricoes', professor: '/professor-dashboard' }`.
- `/inscricoes`: permitidos `['diretor','admin']`; destinos `{ aluno: '/materias', professor: '/professor-dashboard' }`.

A função devolve `true` ou `router.parseUrl(destino)`. Se o perfil não tem destino mapeado, usa `destinoInicial`.

### SPEC-09: Catálogo e Catalogo_Desafios

- `catalogo/catalogo.ts`: remove `aba`, `abrirAba`, `desafios`, `carregandoDesafios`, `carregarDesafios`, `alternarPublicadoDesafio` e o tipo `Aba`. Mantém tudo de conteúdos. `catalogo.html`: remove os botões de aba e o bloco `@else if (aba() === 'desafios')`; adiciona `<a routerLink="/catalogo/desafios">Ver desafios</a>` (importa `RouterLink`). O SCSS das abas sai se não for mais usado.
- `catalogo-desafios/catalogo-desafios.{ts,html,scss}`: signals `desafios`, `carregando`, `erro`, `acaoEmCurso`, `acaoErro`, `acaoSucesso`. Métodos `carregar()` e `alternarPublicado(d)` movidos do `Catalogo`, com as mesmas mensagens. Usa `AdminService.desafios()` e `publicarDesafio(id, publicado)`. Link de volta para `/catalogo`.
- Backend: sem mudança. `AdminController` já está em `hasAnyRole('ADMIN','DIRETOR')`.

### SPEC-10: Alertas

- `diretor-dashboard/alertas.util.ts` (novo): função pura

```ts
export interface AlertaView { titulo: string; desc: string; tempo: string; nivel: 'alta' | 'media'; }
export function montarAlertas(entrada: {
  risco: AlunoRiscoDTO[]; docentes: ProfessorMonitorDTO[];
  cadastrosAguardando: number; avisarCadastros: boolean;
}): AlertaView[];
```

  Contém as regras hoje no computed `alertas` (ordem: Cadastros, Risco de Evasão, Correções, Baixa Frequência).
- `alertas/alertas.{ts,html,scss}` (novo): injeta `GestaoDiretorService` e `ConfiguracaoDiretorService`, carrega `dashboard()` e expõe `alertas = computed(() => montarAlertas(...))`, `carregando`, `erro`. Renderiza os cartões de alerta (mesmo HTML/SCSS do bloco atual).
- `DashboardDiretor`: o computed `alertas` passa a chamar `montarAlertas`; o template troca a lista por um cartão-resumo "N alertas" com `routerLink="/alertas"`. O painel continua carregando `dashboard()` (mesmos dados para risco, docentes e métricas).
- Backend: sem mudança.

### SPEC-11: Correções pendentes

- `correcoes-pendentes/correcoes-pendentes.{ts,html,scss}` (novo): usa `AvaliacoesService.filaCorrecao()`; signals `fila`, `carregando`, `erro`; `total = computed(() => soma de pendentesCorrecao)`. Tabela de avaliação, turma, data e pendentes, sem coluna de ações.
- `Avaliacoes`: remove a aba `correcao` e o `@if` correspondente; mantém `filaCorrecao` apenas para o contador (reaproveita o signal existente) e adiciona link "Ver correções pendentes (N)" para `/correcoes-pendentes`.
- `DashboardProfessor`: o card "Correções Pendentes" ganha `routerLink="/correcoes-pendentes"` (importa `RouterLink`). O contador continua vindo de `correcoesPendentes` do DTO.
- Backend: sem mudança. `AvaliacoesController` já exige PROFESSOR ou DIRETOR; a rota do Frontend é só de professor.

### SPEC-12: Diário em duas telas

- `diario-classe-professor/` é dividido em `diario-frequencia/` e `diario-conteudo/`. O diretório antigo é removido depois que o redirect estiver ativo.
- `DiarioFrequencia`: turma, data, `alunos` (signal), stats, `marcarPresenca`, `marcarTodosPresentes`, `salvarFrequencia`, `exportarDiario`. Sem Disciplina/Horário.
- `DiarioConteudo`: turma, data, campos do formulário, `registrarConteudo`, `historico` (signal). O histórico carrega com a turma selecionada. Cada tela carrega `TurmasService.listar()` e seleciona a primeira turma (comportamento atual).
- Trecho comum (carregar turmas e selecionar a primeira) vai para `diario-turmas.ts`, uma função/serviço pequeno de uso compartilhado, para não duplicar. Mensagens de sucesso e erro usam signals.
- Menu_Unificado (professor): dois itens, "Frequência" e "Conteúdo ministrado".
- Backend: sem mudança.

### SPEC-13: Meu progresso

- `meu-progresso/meu-progresso.{ts,html,scss}` (novo): `AlunoDashboardService.materias()` retorna `MateriaProgressoDTO[]`. Signals `materias`, `carregando`, `erro`; `progressoGeral = computed(...)` com média de `percentual` (0 sem matérias). Cada linha: nome, "x de y conteúdos", barra e link `/disciplina/{id}`.
- `Dashboards` (Painel_Aluno): carrega também `materias()` e mostra o progresso geral com link para `/meu-progresso`. Se a chamada falhar, o resumo é omitido e o resto do painel segue. `AlunoDashboardController` não muda.
- Menu_Unificado (aluno): item "Meu progresso".

### SPEC-14: Chat em telas separadas

Mudanças no Chat_Unificado:

- `readonly estreito = signal(false)`, atualizado por `window.matchMedia('(max-width: 768px)')` (listener `change`, removido em `ngOnDestroy`). Estado inicial lido no construtor.
- `readonly conversaAberta = signal(false)`; `selecionar(c)` define `conversaAberta` como `true`; `voltar()` define `false` (sem limpar `contatoSelecionado`, para o redimensionamento manter o contato).
- `readonly mostrarLista = computed(() => !this.estreito() || !this.conversaAberta())` e `mostrarConversa = computed(() => !this.estreito() || this.conversaAberta())`.
- `ngOnInit`: sem `?com=` e `estreito()`, não chama `selecionar`; com `?com=` válido sempre seleciona; sem `?com=` e largura maior que 768 px, seleciona o primeiro contato (comportamento atual).
- Template: a coluna de contatos recebe `[class.d-none]="!mostrarLista()"` e o painel da conversa `[class.d-none]="!mostrarConversa()"`; em largura maior que 768 px ambos ficam visíveis porque `mostrarLista`/`mostrarConversa` são `true`. O cabeçalho da conversa ganha botão "Voltar" visível só com `estreito()`.
- Em largura de 769 a 991 px, o layout já empilha por `col-lg-4`; essa faixa fica como está ("desktop igual" para o que passa de 768 px).
- Mensagens da conversa aberta e o socket não mudam.

### SPEC-15: Remover `inscricoes-wrapper`

- `app.routes.ts`: `/materias` e `/inscricoes` apontam direto para `Materias` e `Inscricoes` com `perfilOuRedireciona`.
- Apagar `nexo/src/app/inscricoes-wrapper/` e conferir com busca que nada mais o importa.
- `/matriculas` continua redirecionando para `/inscricoes`.

### Menu_Unificado

Itens novos ou trocados na lista única por perfil (ícones do `nexo-icons.svg` já existentes; se faltar ícone, reaproveitar um existente):

| Perfil | Itens adicionados | Itens removidos |
|---|---|---|
| diretor | Alertas | n/a |
| professor | Correções, Frequência, Conteúdo ministrado | Diário de Classe |
| aluno | Meu progresso | n/a |

"Catálogo" continua um item só (admin e diretor).

### Backend

Sem endpoint novo. A mudança é apenas de teste: `AutorizacaoTest` ganha casos para os endpoints que as telas novas consomem (ver Testing Strategy).

## Data Models

Nenhum modelo novo. DTOs usados, todos já em `core/api.models.ts`: `DesafioAdminDTO`, `AlunoRiscoDTO`, `ProfessorMonitorDTO`, `AvaliacaoDTO` (fila de correção), `TurmaDTO`, `PresencaAluno`, `MateriaProgressoDTO`, `ChatContato`. Tipo novo apenas no Frontend: `AlertaView` (extraído de `diretor-dashboard.ts`).

## Error Handling

- Telas que carregam dados (Catalogo_Desafios, Alertas, Tela_Correcoes, Tela_Meu_Progresso) têm signals `carregando` e `erro`, mensagem em pt-BR e botão "Tentar novamente".
- Ações de escrita (publicar desafio, salvar frequência, registrar conteúdo) mostram mensagem de erro do Backend (`erro.error.message`) quando existe, ou texto padrão, e liberam o botão.
- Redirect por perfil: perfil sem destino mapeado cai em `destinoInicial`. Usuário sem sessão vai para `/login` (`authGuard`).
- Chat: falha ao carregar contatos mantém o comportamento atual (`carregandoContatos` falso, lista vazia). `?com=` inválido na faixa estreita mostra a lista.
- Backend: respostas 401/403 continuam tratadas pelo `error.interceptor`.

## Testing Strategy

A propriedade-based testing não se aplica: as mudanças são roteamento, composição de telas e layout, sem função pura com espaço de entrada amplo. A única função pura nova (`montarAlertas`) é coberta por testes de exemplo, porque tem quatro regras fixas. Por isso este documento não tem seção "Correctness Properties". Estratégia: testes unitários, testes de integração do Backend e verificação no Chrome.

Frontend (Karma/Jasmine, via `npm run test:ci`):

- `core/guards.spec.ts`: `perfilOuRedireciona` para cada combinação de `/materias` e `/inscricoes` por perfil; rotas novas bloqueiam perfil errado.
- `diretor-dashboard/alertas.util.spec.ts`: nenhum alerta com listas vazias; cada regra isolada; cadastros ocultos quando a configuração está desligada; nível `alta` acima de 20 correções.
- `catalogo-desafios`, `correcoes-pendentes`, `meu-progresso`: render de lista, vazio e erro com `HttpTestingController`.
- `diario-conteudo`: título/descrição vazios não chamam o Backend; sucesso adiciona ao topo do histórico.
- `chat`: com `estreito=true` e sem `?com=` não seleciona; selecionar mostra só a conversa; `voltar()` mostra a lista; com `estreito=false` ambos aparecem.

Backend (`mvnw test`): em `AutorizacaoTest` ou classe equivalente, para cada endpoint consumido pelas telas novas (`/api/admin/catalogo/desafios`, `/api/diretor/dashboard`, `/api/avaliacoes/fila-correcao`, `/api/turmas/{id}/frequencia`, `/api/turmas/{id}/conteudos`, `/api/aluno/materias`, `/api/inscricoes`), conferir 403 para os perfis não autorizados e 200 para os autorizados.

Verificação no Chrome (`Verificador_Chrome`, script Node em pasta temporária fora do código da aplicação):

1. Inicia o Backend e o Frontend de desenvolvimento (o usuário ou o script já em execução), abre `chrome.exe --headless=new --remote-debugging-port=<porta>` e lê o endpoint de `http://127.0.0.1:<porta>/json`.
2. Conecta por `WebSocket` nativo do Node (Node 22+) e usa `Page.navigate`, `Runtime.evaluate` e `Page.captureScreenshot`.
3. Faz login com a conta do perfil, navega às rotas da SPEC e confere `location.pathname` e textos-chave.
4. Para SPEC-14, usa `Emulation.setDeviceMetricsOverride` com largura 390 e captura lista, conversa e volta; repete em 1280 px para comprovar que o desktop não mudou.
5. Salva PNGs em `C:\Users\olafe\Documents\nexo-31-evidencias\` com nome `SPEC-XX-descricao.png`.

Ordem de integração: cada SPEC é independente das outras, exceto que o Menu_Unificado é editado em cada uma, e que a SPEC-15 altera `app.routes.ts` e `core/guards.ts` por último.
