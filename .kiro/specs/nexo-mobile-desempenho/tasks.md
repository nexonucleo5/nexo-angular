# Implementation Plan: nexo-mobile-desempenho

## Overview

Plano das SPEC-16 a SPEC-20 na branch `31` (repositório `C:\nexo-angular-31`, front-end em `nexo/`). A tarefa 1 (medição "antes") roda ANTES de começar o bloco A, no estado inicial da branch (commit `7be90bd`). As tarefas 2 a 6 só começam depois dos blocos D, A e B estarem concluídos. Antes de editar cada tela, localizar o nome final dela após esses blocos e atualizar a tabela "Divergências encontradas no código" do `requirements.md` se algo diferir.

Convenções de cada SPEC: terminar com `npm run build` e `npm run test:ci` em `nexo/` (e `mvnw test` em `backend/` se houver mudança no backend), verificação no Chrome sem interface (`C:\Program Files\Google\Chrome\Application\chrome.exe`, CDP com WebSocket nativo do Node), capturas e números em `C:\Users\olafe\Documents\nexo-31-evidencias\`, registro na `DOCUMENTACAO-PROJETO-APLICADO.md` e commit na branch `31` (`PREFIXO: descrição em português`).

## Tasks

- [x] 1. Medição "antes" (estado inicial da branch 31, antes do bloco A)
  - [x] 1.1 Preparar o ambiente e os scripts de medição
    - Confirmar que a branch é `31` e o HEAD é `7be90bd` sem alterações pendentes (`git status`)
    - Rodar `npm ci` e `npm run build` em `nexo/`; criar em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\` os scripts `servir.mjs` (serve `dist/nexo/browser` com fallback SPA e proxy `/api`) e `medir.mjs` (Chrome sem interface, CDP por WebSocket nativo, emulação 390x844 DPR 2, CPU 4x, 4G lento 1,6 Mbps e 150 ms)
    - Subir o backend local e confirmar as credenciais de cada Perfil por variáveis de ambiente (`NEXO_ALUNO`, `NEXO_PROFESSOR`, `NEXO_DIRETOR`, `NEXO_ADMIN`); Perfil sem credencial vira "não medido" com motivo
    - Não alterar código de aplicação nem `package.json`
    - _Requirements: 5.2, 5.3, 5.11, 5.12_
  - [x] 1.2 Medir e registrar o "antes"
    - Por Perfil, três execuções: LCP, CLS, bytes da primeira carga, Lighthouse mobile Performance (`npx lighthouse` temporário) e duração de interação simulada (indicador auxiliar de INP, rotulado "pendente humana")
    - Registrar mediana e JSON bruto em `nexo-31-evidencias\antes\`, com capturas PNG
    - Registrar o peso atual: `public/` 87.801 bytes e `src/assets/` 1.723.774 bytes (reconferir)
    - Criar na `DOCUMENTACAO-PROJETO-APLICADO.md` a seção "Desempenho mobile" com a tabela antes/depois (coluna "Depois" vazia) e a lista de pendências humanas
    - Commit na branch `31`: `DOCS: registra a medição inicial de desempenho mobile`
    - _Requirements: 5.1, 5.2, 5.4, 5.5, 5.6, 5.7, 5.8, 5.10, 6.4, 6.6_

- [x] 2. SPEC-16: scroll virtual e paginação incremental (após blocos D, A e B)
  - [x] 2.1 Criar a função de paginação incremental
    - Criar `nexo/src/app/core/paginacao-incremental.ts` com `TAMANHO_LOTE = 20` e `fatiar`
    - _Requirements: 1.4, 1.5, 1.6_
  - [x] 2.2 Aplicar Scroll_Virtual nos contatos do chat
    - Localizar a lista de contatos na tela final do chat; importar `ScrollingModule`; usar `cdk-virtual-scroll-viewport` com `itemSize` igual à altura medida da linha e `track` estável
    - Manter foco visível e navegação por teclado
    - _Requirements: 1.1, 1.2, 1.3, 1.9, 1.10_
  - [x] 2.3 Aplicar paginação incremental no Catálogo e em Meus Conteúdos
    - Usar `fatiar` com signals, botão "Carregar mais" e reinício ao mudar filtro ou busca; ocultar o botão ao exibir tudo
    - Documentar a alternativa à altura variável
    - _Requirements: 1.4, 1.5, 1.6, 1.8, 1.9_
  - [x] 2.4 Avaliar a tela de logs
    - Medir linhas renderizadas por página; aplicar Scroll_Virtual só se passar de 100; senão manter a paginação do servidor e registrar
    - Se alguma lista não mostrar ganho, manter a implementação anterior e registrar (1.11)
    - _Requirements: 1.7, 1.8, 1.11_
  - [x] 2.5 Escrever testes de unidade da SPEC-16
    - `paginacao-incremental.spec.ts`: lista vazia, menor que o lote, um lote exato, vários lotes, `temMais`
    - Teste de componente: o chat com 500 contatos mantém no máximo 40 linhas no DOM; o botão "Carregar mais" acrescenta sem repetir
    - _Requirements: 1.3, 1.5, 1.6_
  - [x] 2.6 Fechar a SPEC-16
    - `npm run build` e `npm run test:ci`
    - Chrome sem interface: contar nós de contato com 500 itens e testar "Carregar mais"; salvar em `nexo-31-evidencias\spec16\`
    - Registrar na Documentacao e commit: `PERF: scroll virtual nos contatos do chat e paginação incremental nas listas`
    - _Requirements: 6.1, 6.2, 6.4, 6.6, 6.7_

- [x] 3. SPEC-17: service worker seguro e aviso de nova versão
  - [x] 3.1 Auditar os GET de `/api/**` e fechar a lista positiva
    - Listar os `GET` de `nexo/src/app/api/*.service.ts` e classificar cada rota em "cacheável (não sensível e igual para todo usuário)" ou "sensível"
    - Registrar a tabela na Documentacao; rotas fixas sem cache: `/api/auth/**`, `/api/chat/**`, `/api/fotos/**`
    - _Requirements: 2.5, 2.6, 2.11_
  - [x] 3.2 Reescrever o `ngsw-config.json`
    - `app` com `prefetch` só para o bundle inicial (conferir os nomes em `dist/`); `lazy` para chunks, imagens e fontes
    - `dataGroup` `freshness`, `timeout` 3s, `maxAge` até 1h, `maxSize` até 50, só com a lista positiva da 3.1
    - Manter `navigationUrls` com `!/api/**`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
  - [x] 3.3 Criar o `CacheDadosService` e ligá-lo à autenticação
    - Apagar caches com `:data:` sem lançar erro; tolerar `caches` ausente
    - Chamar `limparDados()` no logout (antes de limpar a sessão), no ramo de refresh falho do `auth.interceptor` (pelo mesmo `logout`) e na troca de usuário (comparar com `nexo.ultimoUsuarioId` no `localStorage`; apagar o id no logout)
    - Se a limpeza falhar, concluir o logout e recarregar a página
    - _Requirements: 2.7, 2.8, 2.9, 2.10, 2.11_
  - [x] 3.4 Criar o serviço e o componente de aviso de nova versão
    - `ServicoDeAtualizacaoService` com `SwUpdate` (`VERSION_READY`, `VERSION_INSTALLATION_FAILED`, `unrecoverable`, `checkForUpdate` no início, ao voltar ao primeiro plano e no máximo a cada 10 minutos); no-op se `isEnabled` for falso
    - `AvisoVersaoComponent` (standalone, OnPush, `role="status"`) no layout raiz, com "Atualizar agora" (`activateUpdate()` e recarga) e mensagem de falha
    - _Requirements: 2.13, 2.14, 2.15, 2.16, 2.17, 6.8, 6.9, 6.10_
  - [x] 3.5 Escrever testes da SPEC-17
    - `ngsw-config.spec.ts`: nenhum padrão do `dataGroup` casa com `/api/auth/x`, `/api/chat/anexos/1`, `/api/fotos/1`; `timeout` 3s; `maxAge` até 1h
    - `cache-dados.service.spec.ts`, ajustes em `auth.interceptor.spec.ts` e no teste do `AuthService`, e `atualizacao.service.spec.ts` (ver design, Testing Strategy)
    - _Requirements: 2.3, 2.4, 2.5, 2.7, 2.8, 2.9, 2.10, 2.13, 2.15, 2.16, 2.17_
  - [x] 3.6 Fechar a SPEC-17
    - `npm run build`, `npm run test:ci` (e `mvnw test` se houver mudança no backend, por exemplo `Cache-Control`)
    - Chrome sem interface com build de produção servido localmente: `caches.keys()` após login e após logout; login com usuário A, logout, login com usuário B, sem nenhum dado de A; reproduzir o cenário F30 (build 1 aberto, build 2 servido, reabrir e ver o aviso "nova versão disponível"); salvar em `nexo-31-evidencias\spec17\`
    - Registrar na Documentacao e commit: `FEAT: service worker com cache de dados seguro e aviso de nova versão`
    - _Requirements: 2.11, 2.12, 2.18, 6.1, 6.2, 6.3, 6.4, 6.6, 6.7_

- [x] 4. SPEC-18: imagens e fontes
  - [x] 4.1 Mapear e converter imagens
    - Buscar referências de cada arquivo de `src/assets/imagensProjeto/` em `src/`; registrar órfãos sem removê-los sem confirmação
    - Converter para WebP ou AVIF os referenciados e grandes (`grafico1.png`, `logo-nexo-dark-metade.png`, `logo-nexo-light-metade.png`, `logo-nexo-dark.png`, `logo-nexo-light.png`, `gabrielZapelini.png`), com script Node temporário e sem alterar `package.json`; manter o original se o resultado for maior; trocar as referências
    - Manter os ícones de `public/icons/` em PNG
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  - [x] 4.2 Ajustar o carregamento das imagens
    - Auditar toda `<img>`: `loading="lazy"` e `decoding="async"` fora da primeira tela; `fetchpriority="high"` só no candidato a LCP; `width` e `height` em todas
    - _Requirements: 3.6, 3.7, 3.8_
  - [x] 4.3 Reduzir as fontes
    - Levantar os `font-weight` usados em `styles.scss`, `nexo-tokens.scss` e estilos de componentes
    - Trocar as importações de `index.css` em `angular.json` por arquivos só dos pesos e subconjuntos usados, copiando os `woff2` para `public/fonts/` com nome estável; `font-display: swap` em todo `@font-face`
    - Preload só da fonte principal do texto no `index.html`
    - _Requirements: 3.9, 3.10, 3.11, 3.12_
  - [x] 4.4 Escrever testes da SPEC-18
    - Teste de configuração: todo `@font-face` tem `font-display: swap`; todo `font-weight` usado tem arquivo; nenhuma referência a imagem removida
    - _Requirements: 3.9, 3.10, 3.12_
  - [x] 4.5 Fechar a SPEC-18
    - `npm run build`, `npm run test:ci`
    - Chrome sem interface: bytes de imagem e fonte transferidos antes e depois; capturas de login e dashboard antes/depois sem mudança visível; peso de `public/` e `src/assets/` depois; salvar em `nexo-31-evidencias\spec18\`
    - Registrar na Documentacao e commit: `PERF: imagens em WebP/AVIF e fontes só com os pesos usados`
    - _Requirements: 3.1, 3.13, 6.1, 6.2, 6.4, 6.6, 6.7_

- [x] 5. SPEC-19: animações, sombras e alvos de toque até 768 px
  - [x] 5.1 Desativar animações de entrada e suavizar sombras no mobile
    - Em `styles.scss` e `nexo-tokens.scss`, dentro de `@media (max-width: 767.98px)`, desativar animações e transições de entrada (seletores específicos, sem zerar o skeleton nem o spinner essenciais); trocar sombras com blur acima de 8 px por token único
    - Conectar os novos seletores a `.sem-animacoes` e a `prefers-reduced-motion`; skeleton estático nesses dois casos
    - Manter o visual acima de 768 px
    - _Requirements: 4.1, 4.2, 4.5, 4.6, 4.7, 4.8, 4.11_
  - [x] 5.2 Garantir 44 px em todo Alvo_de_Toque
    - Aplicar altura e largura mínimas de 44 px por largura (até 768 px) a botões, links e controles, em todos os Perfis, incluindo as telas do diretor (dashboard, menu, perfil, relatórios e configuração); links em texto corrido e ícones densos usam padding ou pseudo-elemento
    - _Requirements: 4.3, 4.4, 4.10_
  - [x] 5.3 Escrever testes da SPEC-19
    - Teste de CSS: a regra mobile existe e usa `767.98px`; `.sem-animacoes` e `prefers-reduced-motion` desligam as animações novas
    - _Requirements: 4.1, 4.5, 4.6, 4.7_
  - [x] 5.4 Fechar a SPEC-19
    - `npm run build`, `npm run test:ci`
    - Chrome sem interface em 390 px e 1280 px (com e sem `Emulation.setEmulatedMedia` de movimento reduzido e com `.sem-animacoes`): ler `animation-name`/`transition-duration`, `box-shadow` e `getBoundingClientRect` de todos os Alvos_de_Toque nas telas dos quatro Perfis; qualquer controle abaixo de 44 px vira ajuste; salvar em `nexo-31-evidencias\spec19\`
    - Registrar seletores ajustados e telas conferidas por Perfil na Documentacao; commit: `PERF: sem animações e sombras leves no mobile e alvos de toque de 44 px`
    - _Requirements: 4.3, 4.9, 6.1, 6.2, 6.4, 6.6, 6.7_

- [x] 6. SPEC-20: medição "depois" e checklist mobile
  - [x] 6.1 Medir o "depois" e preencher a tabela
    - Repetir o procedimento da tarefa 1.2 sobre o build de produção final, com os mesmos scripts, throttling e três execuções por Perfil
    - Preencher a tabela antes/depois na Documentacao; para meta não atingida, registrar causa e ação proposta (5.9)
    - Registrar INP como "medição por interação simulada, pendente humana"
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10_
  - [x] 6.2 Documentar o procedimento e as pendências humanas
    - Na Documentacao: comando de build, servidor local, flags do Chrome, throttling, URL e usuário por Perfil; checklist de celular Android real (Lighthouse e INP reais, PWA instalado, offline, aviso de nova versão após deploy)
    - _Requirements: 5.8, 5.11, 5.12, 6.4_
  - [x] 6.3 Fechar a SPEC-20
    - `npm run build`, `npm run test:ci` e `mvnw test` em `backend/`
    - Confirmar que o build respeita os orçamentos de `angular.json`
    - Commit: `DOCS: checklist e tabela antes/depois de desempenho mobile`
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.6_

- [x] 7. Checkpoint final
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tarefa 1 antes do bloco A; tarefas 2 a 6 depois dos blocos D, A e B.
- Todos os sub-itens de teste estão como obrigatórios porque cada SPEC deve terminar com build e testes verdes.
- Não há seção de Correctness Properties no design (configuração, UI e medição), então não há tarefas de teste de propriedades.
- Pendente humano: medições em celular Android real, INP real, PWA instalado e aviso de nova versão num deploy real.
- Cada commit segue `PREFIXO: descrição em português` na branch `31`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1", "3.1", "4.1", "5.1"] },
    { "id": 3, "tasks": ["2.2", "2.3", "3.2", "4.2", "5.2"] },
    { "id": 4, "tasks": ["2.4", "3.3", "4.3"] },
    { "id": 5, "tasks": ["2.5", "3.4", "4.4", "5.3"] },
    { "id": 6, "tasks": ["2.6", "3.5", "4.5", "5.4"] },
    { "id": 7, "tasks": ["3.6"] },
    { "id": 8, "tasks": ["6.1"] },
    { "id": 9, "tasks": ["6.2"] },
    { "id": 10, "tasks": ["6.3"] }
  ]
}
```
