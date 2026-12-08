# Implementation Plan: nexo-divisao-telas

## Overview

Implementa SPEC-09 a SPEC-15 em ordem, no repositório de referência `C:\nexo-angular-31` (branch `31`), depois das specs `nexo-diretor-visual` e `nexo-reducao-repeticao` (menu e chat unificados). Cada SPEC termina com build, testes, verificação no Chrome sem interface e um commit no formato `PREFIXO: descrição em português`.

Convenções válidas para todas as SPECs:

- Frontend em `nexo/`; Backend em `backend/`. Estado que muda após chamada assíncrona é signal (sem zone.js).
- Build: `npm run build` e `npm run test:ci` em `nexo/`. Backend: `mvnw test` em `backend/` (no Windows, `mvnw.cmd`).
- Verificação no Chrome: `C:\Program Files\Google\Chrome\Application\chrome.exe` sem interface, CDP por WebSocket nativo do Node, capturas em `C:\Users\olafe\Documents\nexo-31-evidencias\`, mobile por emulação de 390 px. O script fica fora do código da aplicação.
- Antes de começar, confirmar que o bloco A está aplicado (Menu_Unificado e Chat_Unificado existem). Se não estiver, parar e avisar.

## Tasks

- [x] 1. SPEC-09: Catálogo só com Conteúdos e Desafios em tela própria
  - [x] 1.1 Criar `catalogo-desafios` com a lista e a publicação
    - Criar `nexo/src/app/catalogo-desafios/catalogo-desafios.{ts,html,scss}` com signals `desafios`, `carregando`, `erro`, `acaoEmCurso`, `acaoErro`, `acaoSucesso`
    - Mover de `Catalogo` o carregamento e `alternarPublicado` (mesmas mensagens), com botão "Tentar novamente" e link para `/catalogo`
    - Sem reordenação de desafios
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.8_
  - [x] 1.2 Reduzir `Catalogo` a conteúdos e ligar rota e menu
    - Remover abas, estado e métodos de desafios de `catalogo.ts` e `catalogo.html`; limpar SCSS não usado
    - Adicionar link para `/catalogo/desafios`
    - Registrar `catalogo/desafios` em `app.routes.ts` com `authGuard` e `roleGuard('admin','diretor')`
    - Manter um único item "Catálogo" no Menu_Unificado
    - _Requirements: 1.1, 1.2, 1.6, 1.7, 1.9, 8.1_
  - [x]* 1.3 Escrever testes unitários de `CatalogoDesafios`
    - Lista, vazio, erro e publicação com `HttpTestingController`
    - _Requirements: 1.3, 1.4, 1.8_
  - [x]* 1.4 Escrever teste de autorização do Backend para o catálogo
    - Em `AutorizacaoTest`: `GET /api/admin/catalogo/desafios` e `PATCH .../desafios/{id}/publicado` retornam 403 para aluno e professor
    - _Requirements: 1.7, 9.6_
  - [x] 1.5 Concluir a SPEC-09: build, testes, Chrome e commit
    - Rodar `npm run build`, `npm run test:ci` e `mvnw test`
    - Chrome: logar como diretor, abrir `/catalogo` (sem abas) e `/catalogo/desafios`, seguir os links entre as duas, publicar/despublicar um desafio; logar como aluno e confirmar redirect; capturas `SPEC-09-*.png`
    - Commit na branch `31`: `SPEC-09: separa Desafios do Catálogo em tela própria`
    - _Requirements: 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.5, 11.1, 11.2, 11.3_

- [x] 2. SPEC-10: Alertas do diretor em tela própria
  - [x] 2.1 Extrair `montarAlertas` para função pura
    - Criar `nexo/src/app/diretor-dashboard/alertas.util.ts` com `AlertaView` e `montarAlertas` (regras atuais: Cadastros, Risco de Evasão, Correções, Baixa Frequência; flag `avisarCadastros`)
    - Fazer o computed `alertas` do `DashboardDiretor` usar a função
    - _Requirements: 2.2, 2.5_
  - [x] 2.2 Criar a tela `Alertas` e a rota
    - Criar `nexo/src/app/alertas/alertas.{ts,html,scss}` que carrega `GestaoDiretorService.dashboard()` e usa `montarAlertas`; estados vazio e erro com "Tentar novamente"
    - Registrar `/alertas` com `roleGuard('diretor')`
    - Adicionar item "Alertas" ao Menu_Unificado do diretor
    - _Requirements: 2.1, 2.4, 2.6, 2.8, 2.9, 8.1_
  - [x] 2.3 Trocar a lista do painel por resumo com link
    - Em `diretor-dashboard.html`: cartão "N alertas" com `routerLink="/alertas"`; remover a lista completa
    - _Requirements: 2.3, 2.4_
  - [x]* 2.4 Escrever testes unitários de `montarAlertas`
    - Sem alertas com listas vazias; cada regra isolada; cadastros ocultos com a configuração desligada; nível `alta` acima de 20 correções
    - _Requirements: 2.1, 2.2, 2.4_
  - [x]* 2.5 Escrever teste de autorização do Backend para o diretor
    - `GET /api/diretor/dashboard`, `/api/evasao/risco`, `/api/monitoramento/professores` retornam 403 para aluno, professor e admin
    - _Requirements: 2.7, 9.6_
  - [x] 2.6 Concluir a SPEC-10: build, testes, Chrome e commit
    - Rodar `npm run build`, `npm run test:ci` e `mvnw test`
    - Chrome: diretor abre `/diretor-dashboards` (resumo com a mesma contagem de `/alertas`) e `/alertas`; professor em `/alertas` é redirecionado; capturas `SPEC-10-*.png`
    - Commit: `SPEC-10: move Alertas críticos do diretor para a tela /alertas`
    - _Requirements: 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.5, 11.1, 11.2, 11.3_

- [x] 3. SPEC-11: Correções pendentes do professor em tela própria
  - [x] 3.1 Criar a tela `CorrecoesPendentes` e a rota
    - Criar `nexo/src/app/correcoes-pendentes/correcoes-pendentes.{ts,html,scss}` com `AvaliacoesService.filaCorrecao()`, signals `fila`, `carregando`, `erro`, e `total` computed
    - Tabela somente leitura (avaliação, turma, data, pendentes), sem botão "Corrigir"
    - Registrar `/correcoes-pendentes` com `roleGuard('professor')`; item "Correções" no Menu_Unificado do professor
    - _Requirements: 3.1, 3.2, 3.3, 3.7, 3.8, 3.10, 8.1_
  - [x] 3.2 Ajustar Avaliações e painel do professor
    - Em `Avaliacoes`: remover a aba "Fila de Correção" e o botão sem ação; exibir contador e link para `/correcoes-pendentes`
    - Em `DashboardProfessor`: card "Correções Pendentes" com `routerLink="/correcoes-pendentes"`
    - _Requirements: 3.4, 3.5, 3.6_
  - [x]* 3.3 Escrever testes unitários de `CorrecoesPendentes`
    - Lista, total, vazio e erro; ausência do botão "Corrigir"
    - _Requirements: 3.1, 3.3, 3.7_
  - [x]* 3.4 Escrever teste de autorização do Backend para a fila
    - `GET /api/avaliacoes/fila-correcao` retorna 403 para aluno e admin, 200 para professor
    - _Requirements: 3.9, 9.6_
  - [x] 3.5 Concluir a SPEC-11: build, testes, Chrome e commit
    - Rodar `npm run build`, `npm run test:ci` e `mvnw test`
    - Chrome: professor abre o painel (contador e link), `/correcoes-pendentes` e `/avaliacao` (contador e link, sem aba de fila); aluno em `/correcoes-pendentes` é redirecionado; capturas `SPEC-11-*.png`
    - Commit: `SPEC-11: move correções pendentes do professor para tela própria`
    - _Requirements: 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.5, 11.1, 11.2, 11.3_

- [x] 4. SPEC-12: Diário de Classe em duas telas
  - [x] 4.1 Criar `DiarioFrequencia`
    - Criar `nexo/src/app/diario-frequencia/diario-frequencia.{ts,html,scss}` com filtros turma e data, stats, chamada, "Marcar Todos Presentes", salvar e exportar CSV
    - Sem campos Disciplina e Horário; mensagens e `salvando` em signals
    - _Requirements: 4.1, 4.5, 4.6, 4.11_
  - [x] 4.2 Criar `DiarioConteudo`
    - Criar `nexo/src/app/diario-conteudo/diario-conteudo.{ts,html,scss}` com filtro de turma, formulário (título, descrição, observações, data) e histórico
    - Validar título e descrição antes de chamar o Backend
    - Compartilhar com a frequência o carregamento de turmas em `nexo/src/app/diario-classe-comum/` (função ou serviço pequeno)
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6, 4.11_
  - [x] 4.3 Rotas, redirect e menu
    - Registrar `diario-classe/frequencia` e `diario-classe/conteudo` com `roleGuard('professor')`
    - Trocar a rota `diario-classe-professor` por `redirectTo: '/diario-classe/frequencia'` com `pathMatch: 'full'`
    - Menu_Unificado do professor: dois itens, "Frequência" e "Conteúdo ministrado"
    - Remover `nexo/src/app/diario-classe-professor/` e referências
    - _Requirements: 4.7, 4.8, 4.9, 8.1, 8.2_
  - [x]* 4.4 Escrever testes unitários das duas telas
    - Frequência: stats, marcar todos, salvar chama o serviço; Conteúdo: validação, sucesso adiciona ao topo do histórico
    - _Requirements: 4.1, 4.3, 4.4_
  - [x]* 4.5 Escrever teste de autorização do Backend para o diário
    - `POST /api/turmas/{id}/conteudos` retorna 403 para diretor, aluno e admin
    - `GET/POST .../frequencia` retornam 403 para aluno
    - _Requirements: 4.10, 9.6_
  - [x] 4.6 Concluir a SPEC-12: build, testes, Chrome e commit
    - Rodar `npm run build`, `npm run test:ci` e `mvnw test`
    - Chrome: professor abre `/diario-classe-professor` (vai para `/diario-classe/frequencia`), salva uma frequência, abre `/diario-classe/conteudo`, registra e vê no histórico; aluno é redirecionado; capturas `SPEC-12-*.png`
    - Commit: `SPEC-12: divide o Diário de Classe em Frequência e Conteúdo ministrado`
    - _Requirements: 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.5, 11.1, 11.2, 11.3_

- [x] 5. SPEC-13: Tela "Meu progresso" do aluno
  - [x] 5.1 Criar `MeuProgresso` e a rota
    - Criar `nexo/src/app/meu-progresso/meu-progresso.{ts,html,scss}` com `AlunoDashboardService.materias()`, signals `materias`, `carregando`, `erro`, e `progressoGeral` computed
    - Linha por matéria: nome, "x de y conteúdos", barra de `percentual`, link `/disciplina/{id}`; estados vazio e erro
    - Registrar `/meu-progresso` com `roleGuard('aluno')`; item "Meu progresso" no Menu_Unificado do aluno
    - _Requirements: 5.1, 5.2, 5.5, 5.6, 5.7, 5.8, 5.9, 8.1_
  - [x] 5.2 Resumo no painel do aluno
    - Em `Dashboards`: carregar `materias()`, exibir progresso geral e link para `/meu-progresso`; falha da chamada omite só o resumo
    - Manter Atividades Recentes, XP, ofensiva, ranking e tarefas
    - _Requirements: 5.3, 5.4_
  - [x]* 5.3 Escrever testes unitários de `MeuProgresso`
    - Média com várias matérias, 0 sem matérias, vazio e erro
    - _Requirements: 5.1, 5.2, 5.6, 5.7_
  - [x]* 5.4 Escrever teste de autorização do Backend para o aluno
    - `GET /api/aluno/materias` retorna 403 para professor, diretor e admin
    - _Requirements: 5.10, 9.6_
  - [x] 5.5 Concluir a SPEC-13: build, testes, Chrome e commit
    - Rodar `npm run build`, `npm run test:ci` e `mvnw test`
    - Chrome: aluno abre o painel (resumo e link), `/meu-progresso` e um link de disciplina; professor em `/meu-progresso` é redirecionado; capturas `SPEC-13-*.png`
    - Commit: `SPEC-13: cria a tela Meu progresso do aluno`
    - _Requirements: 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.5, 11.1, 11.2, 11.3_

- [x] 6. SPEC-14: Chat em telas separadas até 768 px
  - [x] 6.1 Estado de largura e visão ativa no Chat_Unificado
    - Em `chat.ts`: `estreito` (signal, `matchMedia('(max-width: 768px)')` com listener removido no `ngOnDestroy`), `conversaAberta`, `mostrarLista`, `mostrarConversa`, `voltar()`
    - `selecionar()` marca `conversaAberta`; `ngOnInit` só seleciona automaticamente sem `?com=` quando a largura é maior que 768 px
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.6, 6.7, 6.8, 6.10_
  - [x] 6.2 Template e estilos
    - Em `chat.html`: `d-none` condicional nas duas colunas e botão "Voltar" no cabeçalho da conversa, visível só com `estreito()`
    - Ajustar `chat.scss` para a conversa ocupar a tela na faixa estreita sem alterar o desktop
    - Manter envio, anexos, áudio, apagar, ocultar e status de conexão
    - _Requirements: 6.2, 6.4, 6.9_
  - [x]* 6.3 Escrever testes unitários do Chat
    - Estreito sem `?com=` não seleciona; selecionar mostra só a conversa; `voltar()` mostra a lista; largo mostra as duas colunas; `?com=` abre em qualquer largura
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_
  - [x] 6.4 Concluir a SPEC-14: build, testes, Chrome e commit
    - Rodar `npm run build` e `npm run test:ci`
    - Chrome com emulação de 390 px: lista, toque em contato, conversa com "Voltar", volta à lista, `?com=<id>`; repetir em 1280 px confirmando lado a lado; capturas `SPEC-14-mobile-*.png` e `SPEC-14-desktop-*.png`
    - Commit: `SPEC-14: separa lista e conversa do chat em telas até 768 px`
    - _Requirements: 9.1, 9.2, 10.1, 10.2, 10.3, 10.4, 11.1, 11.2, 11.3_

- [x] 7. SPEC-15: Remover `inscricoes-wrapper` e rotear por perfil
  - [x] 7.1 Guard de redirecionamento por perfil
    - Criar `perfilOuRedireciona` em `nexo/src/app/core/guards.ts` (devolve `true` ou `UrlTree`; sem destino mapeado usa `destinoInicial`)
    - _Requirements: 7.3, 7.4, 7.5, 7.6, 8.4_
  - [x] 7.2 Rotas diretas e remoção do wrapper
    - `/materias` carrega `Materias` com `perfilOuRedireciona(['aluno'], { diretor: '/inscricoes', admin: '/inscricoes', professor: '/professor-dashboard' })`
    - `/inscricoes` carrega `Inscricoes` com `perfilOuRedireciona(['diretor','admin'], { aluno: '/materias', professor: '/professor-dashboard' })`
    - Manter `/matriculas` → `/inscricoes`
    - Apagar `nexo/src/app/inscricoes-wrapper/` e buscar imports restantes
    - _Requirements: 7.1, 7.2, 7.7, 7.8, 8.5_
  - [x]* 7.3 Escrever testes unitários dos guards e rotas
    - Em `guards.spec.ts`: cada perfil em `/materias` e `/inscricoes`; sem sessão vai para `/login`; todas as rotas novas bloqueiam perfil errado
    - _Requirements: 7.3, 7.4, 7.5, 7.6, 8.3, 8.4_
  - [x]* 7.4 Escrever teste de autorização do Backend para inscrições
    - `GET /api/inscricoes/{id}` retorna 403 para aluno e professor
    - _Requirements: 7.9, 9.6_
  - [x] 7.5 Concluir a SPEC-15: build, testes, Chrome, documentação e commit
    - Rodar `npm run build`, `npm run test:ci` e `mvnw test`
    - Chrome: aluno em `/inscricoes` → `/materias`; professor em ambas → painel; diretor/admin em `/materias` → `/inscricoes`; `/matriculas` → `/inscricoes`; confirmar também os redirects antigos das SPECs 09 a 14; capturas `SPEC-15-*.png`
    - Atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`: rotas novas, redirects, remoção do wrapper, chat em tela estreita, matriz de acesso por perfil e requisitos
    - Commit: `SPEC-15: remove inscricoes-wrapper e roteia direto por perfil` (documentação num commit seguinte `DOCS: atualiza documentação com a divisão de telas`)
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 9.1, 9.2, 9.3, 9.4, 10.1, 10.2, 10.3, 10.5, 11.1, 11.2, 11.3_

- [x] 8. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tarefas com `*` são testes opcionais; as tarefas de conclusão de cada SPEC (build, testes, Chrome, commit) são obrigatórias e rodam a suíte existente.
- Não há testes de propriedade: o design não tem seção de Correctness Properties.
- Todas as rotas antigas continuam respondendo por redirect.
- Fora de escopo: reordenar desafios, corrigir entregas, endpoint novo de alertas.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["2.1"] },
    { "id": 6, "tasks": ["2.2"] },
    { "id": 7, "tasks": ["2.3"] },
    { "id": 8, "tasks": ["2.4"] },
    { "id": 9, "tasks": ["2.5"] },
    { "id": 10, "tasks": ["2.6"] },
    { "id": 11, "tasks": ["3.1"] },
    { "id": 12, "tasks": ["3.2"] },
    { "id": 13, "tasks": ["3.3"] },
    { "id": 14, "tasks": ["3.4"] },
    { "id": 15, "tasks": ["3.5"] },
    { "id": 16, "tasks": ["4.1"] },
    { "id": 17, "tasks": ["4.2"] },
    { "id": 18, "tasks": ["4.3"] },
    { "id": 19, "tasks": ["4.4"] },
    { "id": 20, "tasks": ["4.5"] },
    { "id": 21, "tasks": ["4.6"] },
    { "id": 22, "tasks": ["5.1"] },
    { "id": 23, "tasks": ["5.2"] },
    { "id": 24, "tasks": ["5.3"] },
    { "id": 25, "tasks": ["5.4"] },
    { "id": 26, "tasks": ["5.5"] },
    { "id": 27, "tasks": ["6.1"] },
    { "id": 28, "tasks": ["6.2"] },
    { "id": 29, "tasks": ["6.3"] },
    { "id": 30, "tasks": ["6.4"] },
    { "id": 31, "tasks": ["7.1"] },
    { "id": 32, "tasks": ["7.2"] },
    { "id": 33, "tasks": ["7.3"] },
    { "id": 34, "tasks": ["7.4"] },
    { "id": 35, "tasks": ["7.5"] }
  ]
}
```
