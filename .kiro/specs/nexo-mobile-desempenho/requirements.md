# Requirements Document

## Introduction

Esta spec trata do desempenho e da experiência mobile do Nexo (Angular 21 sem zone.js, PWA com service worker, backend Spring Boot). Cobre cinco itens: SPEC-16 (scroll virtual em listas longas), SPEC-17 (service worker seguro e aviso de nova versão), SPEC-18 (imagens e fontes), SPEC-19 (animações, sombras e alvos de toque até 768 px) e SPEC-20 (checklist de medição mobile com tabela antes/depois).

Código de referência: `C:\nexo-angular-31`, branch `31`. O front-end fica em `nexo/` e o backend em `backend/`.

**Dependência de ordem.** Esta é a ÚLTIMA spec a ser implementada. Ela só começa depois dos blocos D, A e B, que unificam menus, chat, configurações, perfil e logs e dividem telas. Os caminhos, componentes e seletores citados aqui refletem o estado inicial da branch `31`. O design aplica-se às telas resultantes dos blocos D, A e B e ao localizar cada tela, o implementador DEVE usar o nome final, não o inicial.

**Medição "antes".** O "antes" é medido ANTES de começar o bloco A, no estado inicial da branch `31` (commit `7be90bd`), por uma tarefa separada (tarefa 1 do `tasks.md`). Esta spec apenas consome esses números.

### Divergências encontradas no código

Conferência feita em `C:\nexo-angular-31` antes de redigir os requisitos:

| Item | O que foi conferido | Resultado | Adaptação |
|---|---|---|---|
| SPEC-16 | `@angular/cdk` em `nexo/package.json` | Instalado (`^21.2.14`). Nenhum uso de `cdk-virtual-scroll-viewport` no código. | Usar `ScrollingModule` do cdk. Sem dependência nova. |
| SPEC-16 | Listas citadas | Catálogo (`catalogo.html`, `@for` de conteúdos, linha 86) e Meus Conteúdos (`meus-conteudos.html`, linha 115) renderizam cards com altura variável. Logs (`logs-sistema`) já são paginados no servidor (botões Anterior/Próxima). Contatos do chat (`chat.html`, linhas 16 a 41) têm linhas de altura fixa. | Contatos do chat: scroll virtual com `itemSize` fixo. Catálogo e Meus Conteúdos: altura variável, usar paginação incremental ("Carregar mais"). Logs: manter a paginação do servidor e aplicar scroll virtual só se a página renderizada passar de 100 linhas. |
| SPEC-16 (implementação, após D, A e B) | Telas finais das listas | Catálogo só com conteúdos (desafios em `/catalogo/desafios`); contatos no componente único `Chat` de `/mensagens` (modo lista/conversa da SPEC-14); logs em `/logs` (só admin), com 25 linhas por página e teto de 100 no servidor (`TAMANHO_MAXIMO`). Catálogo e Meus Conteúdos não têm busca nem filtro, só troca de matéria. | Rolagem virtual no `Chat` (linha de 84 px); "Carregar mais" no Catálogo e em Meus Conteúdos, reiniciando ao trocar de matéria; logs sem rolagem virtual (nunca passam de 100 linhas). |
| SPEC-17 (implementação) | Limpeza do cache de dados | `caches.delete` num cache de dados deixa o service worker gravando num cache solto até reiniciar (medido). Erros HTTP chegam normalizados (`ApiErro`) pelo `errorInterceptor`; sem rede o service worker responde 504. Única rota cacheável na auditoria: `/api/materias/*/conteudos`. | `limparDados()` esvazia as entradas dos caches `:data:`; `restaurarSessao` mantém o perfil com status 0 ou 504; `dataGroup` só com `/api/materias/*/conteudos`. |
| SPEC-17 | `nexo/ngsw-config.json` | Existe. `assetGroups.app` já é `prefetch`, mas inclui `/*.css` e `/*.js`, e `assets` já é `lazy`. Não há `dataGroups`. | Reduzir o prefetch ao crítico e mover os chunks lazy para `lazy`. Criar `dataGroups`. |
| SPEC-17 | Registro do SW | `app.config.ts` usa `provideServiceWorker('ngsw-worker.js', { registrationStrategy: 'registerWhenStable:30000' })`. Nenhum uso de `SwUpdate` em `src/`. | Criar serviço de atualização com `SwUpdate`. Não há aviso de nova versão hoje. |
| SPEC-17 | Rotas sensíveis | `/api/auth/**` existe (login, refresh, logout, `me`, com cookie de refresh em `/api/auth`). Anexos do chat em `GET /api/chat/anexos/{id}`. Fotos em `GET /api/fotos/{id}` com `permitAll` no `SecurityConfig`. | Nenhum desses caminhos entra em cache. O requisito de fotos vale mesmo sendo a rota pública, pois a foto de perfil é dado pessoal. |
| SPEC-17 | Navegação | `navigationUrls` já exclui `/api/**`, `/ws/**` e `/h2-console/**`. | Manter. |
| SPEC-18 | Fontes | `angular.json` carrega `@fontsource-variable/bricolage-grotesque/index.css` e `@fontsource-variable/figtree/index.css` (fontes variáveis, todos os subconjuntos de caracteres). Não há `<link rel="preload">` no `index.html`. | Trocar por arquivos de peso/subconjunto usados, com `font-display: swap` e preload apenas da fonte principal. A confirmação de `font-display` no CSS do pacote fica na tarefa de medição. |
| SPEC-18 | Peso de `public/` | 87.801 bytes em 12 arquivos (maior: `icons/icon-512.png`, 34.830 bytes). | Sem ação de conversão além dos ícones do manifesto, que permanecem PNG. |
| SPEC-18 | Peso de `src/assets/` | 1.723.774 bytes. Maiores: `grafico1.png` 634.957; `logo-nexo-dark-metade.png` 427.237; `logo-nexo-light-metade.png` 280.822; `logo-nexo-dark.png` 84.574; `logo-nexo-light.png` 84.088; `gabrielZapelini.png` 81.063. Já existe `meda.avif` (9.782). | Converter os PNG/JPG grandes para WebP ou AVIF. Antes, confirmar quais arquivos têm referência no código, pois alguns podem ser órfãos. |
| SPEC-18 | `loading="lazy"` | Presente em `chat.html`, `comunicacao.html`, `dashboard-professor.html` e `dashboards.html`. | Auditar as demais telas e o que fica fora da primeira tela. |
| SPEC-19 | Opção de desligar animações | `settings-store.ts` (linha 90) aplica a classe `sem-animacoes`. `styles.scss` já tem `.sem-animacoes` e `@media (prefers-reduced-motion: reduce)`. | Reutilizar a classe e a media query. Não criar mecanismo novo. |
| SPEC-19 | Altura mínima 44 px | `styles.scss` linha 841 e `nexo-tokens.scss` linha 182 já definem `min-height: 44px`, o primeiro dentro de `@media (pointer: coarse)`. | Estender por largura (até 768 px) e auditar todos os perfis, incluindo o diretor. |
| SPEC-19 | Breakpoint | O código usa `max-width: 767.98px`, que equivale a "até 768 px" exclusivo. | Usar `767.98px` por consistência. |
| SPEC-20 | Ferramentas | `node_modules` não está instalado em `C:\nexo-angular-31\nexo`. Chrome em `C:\Program Files\Google\Chrome\Application\chrome.exe`. | A tarefa de medição roda `npm ci` antes. Lighthouse entra só como `npx` temporário, sem alterar `package.json`. |

Divergências que só podem ser confirmadas no momento da implementação (por exemplo, quais imagens são realmente referenciadas) ficam como passos de verificação nas tarefas e devem ser acrescentadas a esta tabela.

## Glossary

- **Nexo**: Aplicação web educacional (front-end Angular em `nexo/`, backend Spring Boot em `backend/`).
- **Service_Worker**: Service worker do Angular (`ngsw-worker.js`), configurado em `nexo/ngsw-config.json`.
- **Cache_de_Dados**: Cache do Service_Worker criado pelo `dataGroup` para respostas `GET /api/**`.
- **Rotas_Sensiveis**: Conjunto formado por `/api/auth/**`, `/api/chat/anexos/**`, `/api/fotos/**` e qualquer resposta de `/api/**` marcada como sensível pela lista da tabela do design.
- **Servico_de_Atualizacao**: Serviço do front-end que usa `SwUpdate` para detectar e aplicar nova versão.
- **Aviso_de_Versao**: Mensagem visível "nova versão disponível" com ação de recarregar.
- **Lista_Longa**: Lista que pode exceder 50 itens: Catálogo, Meus Conteúdos, contatos do chat e logs.
- **Scroll_Virtual**: Renderização apenas dos itens visíveis via `cdk-virtual-scroll-viewport` do `@angular/cdk`.
- **Paginacao_Incremental**: Exibição de um lote de itens com botão "Carregar mais" que acrescenta o lote seguinte.
- **Modo_Sem_Animacoes**: Estado em que a classe `sem-animacoes` está aplicada em `html`/`body` pela opção de configuração existente.
- **Reducao_de_Movimento**: Preferência do sistema `prefers-reduced-motion: reduce`.
- **Mobile**: Largura de viewport de até 768 px (CSS `max-width: 767.98px`).
- **Alvo_de_Toque**: Botão, link ou controle clicável.
- **Perfil**: Papel do usuário: aluno, professor, diretor ou administrador.
- **Orcamento_Mobile**: Metas SPEC-20: Lighthouse mobile Performance acima de 90, LCP abaixo de 2,5 s, CLS abaixo de 0,1, INP abaixo de 200 ms, em 4G lento.
- **Medicao_Automatizada**: Medição com build de produção servido localmente e Chrome sem interface, com emulação mobile e throttling, conduzida por CDP.
- **Medicao_Humana**: Medição que exige celular Android real e fica pendente de ação humana.
- **Evidencias**: Pasta `C:\Users\olafe\Documents\nexo-31-evidencias\` com capturas e números.
- **Build_de_Producao**: Resultado de `npm run build` (configuração de produção) em `nexo/`.
- **Suite_Front**: Testes executados por `npm run test:ci` em `nexo/`.
- **Suite_Back**: Testes executados por `mvnw test` em `backend/`.
- **Documentacao**: Arquivo `DOCUMENTACAO-PROJETO-APLICADO.md` na raiz do repositório.

## Requirements

### Requirement 1: Scroll virtual em listas longas (SPEC-16)

**User Story:** Como usuário de um celular, eu quero que listas longas rolem sem travar, para que o app continue fluido com centenas de itens.

#### Acceptance Criteria

1. THE Nexo SHALL declarar `@angular/cdk` como dependência de `nexo/package.json` e importar `ScrollingModule` somente nos componentes que usam Scroll_Virtual.
2. WHEN a lista de contatos do chat é exibida, THE Nexo SHALL renderizá-la com `cdk-virtual-scroll-viewport` e `itemSize` fixo igual à altura real da linha de contato.
3. WHILE a lista de contatos do chat contém 500 itens, THE Nexo SHALL manter no DOM no máximo 40 linhas de contato.
4. WHEN o catálogo ou Meus Conteúdos exibem cards de altura variável, THE Nexo SHALL usar Paginacao_Incremental com lote de 20 itens, em vez de Scroll_Virtual de altura fixa.
5. WHEN o usuário aciona "Carregar mais" em uma lista com Paginacao_Incremental, THE Nexo SHALL acrescentar o lote seguinte sem reiniciar a rolagem e sem repetir itens.
6. WHEN uma Paginacao_Incremental exibe todos os itens, THE Nexo SHALL ocultar o botão "Carregar mais".
7. WHEN a tela de logs renderiza mais de 100 linhas em uma página, THE Nexo SHALL usar Scroll_Virtual nessa tabela; WHILE a página renderiza 100 linhas ou menos, THE Nexo SHALL manter a paginação do servidor atual sem Scroll_Virtual.
8. WHEN o usuário aplica filtro ou busca em uma Lista_Longa, THE Nexo SHALL reiniciar a lista na primeira posição e no primeiro lote.
9. THE Nexo SHALL usar `track` por identificador estável em cada `@for` de uma Lista_Longa.
10. WHEN o Scroll_Virtual está ativo, THE Nexo SHALL manter a navegação por teclado e o foco visível nas linhas renderizadas.
11. IF a medição de uma Lista_Longa não mostrar ganho (mesmo número de nós no DOM ou pior tempo de rolagem), THEN THE Nexo SHALL manter a implementação anterior e registrar a decisão na Documentacao.

### Requirement 2: Service worker seguro com cache de dados (SPEC-17)

**User Story:** Como usuário em rede lenta, eu quero que o app carregue dados mesmo com conexão ruim, para que a navegação continue funcionando sem expor dados de outras pessoas.

#### Acceptance Criteria

1. THE Service_Worker SHALL usar o grupo `app` com `installMode: prefetch` apenas para `/index.html`, `/manifest.webmanifest`, `/favicon.ico` e os arquivos do bundle inicial (CSS e JS carregados na primeira tela).
2. THE Service_Worker SHALL usar `installMode: lazy` e `updateMode: prefetch` para os chunks JS lazy e demais recursos não críticos.
3. THE Service_Worker SHALL declarar um `dataGroup` para `GET /api/**` com `strategy: freshness` (network-first) e `timeout` de 3 segundos.
4. THE Service_Worker SHALL configurar o `dataGroup` com `maxAge` de no máximo 1 hora e `maxSize` de no máximo 50 respostas.
5. THE Service_Worker SHALL deixar `/api/auth/**`, `/api/chat/anexos/**` e `/api/fotos/**` fora do `dataGroup`, sem armazenar nenhuma resposta dessas rotas.
6. THE Service_Worker SHALL excluir do Cache_de_Dados as demais respostas sensíveis listadas na tabela do design (notas, frequência, observações pedagógicas, auditoria, logs, chat e dados pessoais), de modo que o `dataGroup` cubra somente uma lista positiva de URLs não sensíveis.
7. WHEN o usuário faz logout, THE Nexo SHALL apagar o Cache_de_Dados antes de limpar a sessão local e antes de navegar para o login.
8. WHEN o refresh do token falha e o `auth.interceptor` força logout, THE Nexo SHALL apagar o Cache_de_Dados da mesma forma que no logout manual.
9. WHEN um usuário diferente entra no mesmo aparelho, THE Nexo SHALL apagar o Cache_de_Dados antes de exibir a primeira tela autenticada.
10. IF a limpeza do Cache_de_Dados falhar, THEN THE Nexo SHALL concluir o logout, registrar o erro no console e executar `ngsw` `unregister` ou recarga completa para descartar o cache.
11. THE Nexo SHALL garantir que nenhuma resposta de `/api/**` em Cache_de_Dados seja servida a um usuário diferente do que a originou.
12. WHILE o aparelho está offline, THE Nexo SHALL exibir mensagem de falha de rede nas rotas que não estão no Cache_de_Dados, sem mostrar dado de outro usuário.
13. WHEN o Servico_de_Atualizacao recebe o evento `VERSION_READY` de `SwUpdate.versionUpdates`, THE Nexo SHALL exibir o Aviso_de_Versao com botão "Atualizar agora".
14. WHEN o usuário aciona "Atualizar agora", THE Servico_de_Atualizacao SHALL chamar `activateUpdate()` e recarregar a página.
15. WHEN o aplicativo é aberto ou volta ao primeiro plano, THE Servico_de_Atualizacao SHALL chamar `checkForUpdate()` no máximo uma vez a cada 10 minutos.
16. IF `SwUpdate` relata `VERSION_INSTALLATION_FAILED` ou `unrecoverable`, THEN THE Servico_de_Atualizacao SHALL exibir mensagem com ação de recarregar a página.
17. WHERE o Service_Worker está desativado (modo desenvolvimento ou navegador sem suporte), THE Servico_de_Atualizacao SHALL permanecer inativo sem erro.
18. WHEN um deploy novo é publicado e o usuário já tem a versão anterior instalada, THE Nexo SHALL servir a versão nova em no máximo duas aberturas do app, comprovado no cenário de teste do design (reproduz o bundle antigo observado nos testes da F30).

### Requirement 3: Imagens e fontes (SPEC-18)

**User Story:** Como usuário de rede móvel, eu quero baixar menos bytes de imagem e fonte, para que a primeira tela apareça mais rápido.

#### Acceptance Criteria

1. THE Nexo SHALL medir e registrar na Documentacao o peso de `nexo/public/` e de `nexo/src/assets/` antes e depois da otimização.
2. THE Nexo SHALL substituir cada imagem raster de conteúdo (PNG ou JPG) de `src/assets/imagensProjeto/` que seja referenciada no código por versão WebP ou AVIF.
3. WHEN a imagem convertida pesa mais que o original, THE Nexo SHALL manter o original.
4. THE Nexo SHALL manter em PNG os ícones do manifesto em `public/icons/` e o `apple-touch-icon`, exigidos pelo PWA e pelo iOS.
5. WHEN um arquivo de `src/assets/` não tem referência em `src/`, THE Nexo SHALL registrar o arquivo na Documentacao como órfão e removê-lo somente após confirmação por busca em todo o código.
6. THE Nexo SHALL aplicar `loading="lazy"` e `decoding="async"` em toda `<img>` fora da primeira tela.
7. THE Nexo SHALL aplicar `fetchpriority="high"` e omitir `loading="lazy"` na imagem candidata a LCP de cada tela de entrada (logo no login).
8. THE Nexo SHALL declarar `width` e `height` (ou `aspect-ratio`) em cada `<img>` de conteúdo para evitar mudança de layout.
9. THE Nexo SHALL carregar apenas os pesos e subconjuntos de fonte efetivamente usados em CSS de Bricolage Grotesque e Figtree.
10. THE Nexo SHALL definir `font-display: swap` em todas as regras `@font-face`.
11. THE Nexo SHALL incluir `<link rel="preload" as="font" type="font/woff2" crossorigin>` somente para a fonte principal do texto da primeira tela.
12. WHEN o peso ou subconjunto de uma fonte é removido, THE Nexo SHALL conferir por busca em `styles.scss`, `nexo-tokens.scss` e estilos de componentes que nenhum `font-weight` usado fique sem arquivo correspondente.
13. THE Nexo SHALL manter a aparência dos textos sem mudança visível, comprovada por captura antes/depois nas telas de login e dashboard.

### Requirement 4: Animações, sombras e alvos de toque no mobile (SPEC-19)

**User Story:** Como usuário de um celular modesto, eu quero uma interface sem efeitos pesados e com botões fáceis de tocar, para que o uso seja rápido e confortável.

#### Acceptance Criteria

1. WHILE a largura do viewport é de até 768 px, THE Nexo SHALL desativar animações e transições de entrada de cards, listas e telas.
2. WHILE a largura do viewport é de até 768 px, THE Nexo SHALL substituir sombras grandes por sombras suaves de blur máximo de 8 px.
3. WHILE a largura do viewport é de até 768 px, THE Nexo SHALL aplicar altura mínima de 44 px e largura mínima de 44 px a todo Alvo_de_Toque, em todos os Perfis, incluindo o diretor.
4. WHERE o Alvo_de_Toque é um link dentro de texto corrido, THE Nexo SHALL aplicar padding vertical que atinja 44 px de área de toque sem alterar a linha de texto.
5. WHILE a Reducao_de_Movimento está ativa, THE Nexo SHALL desativar todas as animações e transições, em qualquer largura.
6. WHILE o Modo_Sem_Animacoes está ativo, THE Nexo SHALL desativar todas as animações e transições, em qualquer largura.
7. THE Nexo SHALL reutilizar a classe `sem-animacoes` e a media query `prefers-reduced-motion` já existentes, sem criar um segundo mecanismo.
8. WHEN o skeleton de carregamento (`esqueleto`) é exibido sob Reducao_de_Movimento ou Modo_Sem_Animacoes, THE Nexo SHALL mostrá-lo estático.
9. THE Nexo SHALL expor na Documentacao a lista dos seletores ajustados e as telas conferidas por Perfil.
10. IF um controle precisa ser menor que 44 px por exigência de layout (por exemplo ícone em tabela densa), THEN THE Nexo SHALL ampliar a área de toque por padding ou pseudo-elemento, mantendo o tamanho visual.
11. WHEN a largura do viewport é de 769 px ou mais, THE Nexo SHALL manter animações, sombras e tamanhos atuais, salvo Reducao_de_Movimento e Modo_Sem_Animacoes.

### Requirement 5: Checklist e medição mobile (SPEC-20)

**User Story:** Como mantenedor, eu quero um checklist com números antes e depois, para que a melhora de desempenho seja comprovada e as pendências humanas fiquem explícitas.

#### Acceptance Criteria

1. THE Nexo SHALL manter na Documentacao uma tabela antes/depois com as métricas: Lighthouse mobile Performance, LCP, CLS, INP, peso transferido da primeira carga e peso de `public/` e `src/assets/`, por Perfil.
2. THE Nexo SHALL registrar o "antes" medido no estado inicial da branch `31` (commit `7be90bd`), antes de qualquer alteração do bloco A.
3. WHEN a Medicao_Automatizada é executada, THE Nexo SHALL usar o Build_de_Producao servido localmente, Chrome sem interface com emulação mobile e throttling equivalente a 4G lento, e CDP.
4. THE Nexo SHALL medir LCP e CLS por Perfil (aluno, professor, diretor, administrador) na Medicao_Automatizada.
5. THE Nexo SHALL registrar o Lighthouse mobile Performance de cada Perfil e comparar com a meta de acima de 90.
6. THE Nexo SHALL registrar INP como "medição por interação simulada, pendente humana", pois o INP não é medível sem interação real.
7. WHEN a Medicao_Automatizada simula interações (cliques e digitação via CDP), THE Nexo SHALL registrar a duração dessas interações como indicador auxiliar, sem tratá-lo como INP final.
8. THE Nexo SHALL listar como Medicao_Humana pendente: Lighthouse e INP em celular Android real, PWA instalado, comportamento offline e fluxo de "nova versão disponível" após deploy.
9. WHEN uma meta do Orcamento_Mobile não é atingida na Medicao_Automatizada, THE Nexo SHALL registrar a causa e a ação proposta, sem alterar a meta.
10. THE Nexo SHALL guardar capturas e números brutos de cada medição em Evidencias, com nome de arquivo que identifica Perfil, momento (antes/depois) e métrica.
11. THE Nexo SHALL documentar o procedimento de medição (comando de build, servidor local, flags do Chrome, throttling, URL e usuário de cada Perfil) de forma que outra pessoa o repita.
12. IF as credenciais de um Perfil não estão disponíveis ao agente, THEN THE Nexo SHALL registrar o Perfil como "não medido" com o motivo, em vez de omiti-lo.

### Requirement 6: Requisitos não funcionais e entrega

**User Story:** Como mantenedor, eu quero que cada item seja entregue verificado e documentado, para que a branch `31` permaneça estável.

#### Acceptance Criteria

1. THE Nexo SHALL concluir `npm run build` em `nexo/` sem erro após cada SPEC.
2. THE Nexo SHALL concluir `npm run test:ci` em `nexo/` sem falha após cada SPEC.
3. WHEN uma SPEC altera o backend, THE Nexo SHALL concluir `mvnw test` em `backend/` sem falha.
4. THE Nexo SHALL registrar cada SPEC concluída na Documentacao, com resumo, divergências encontradas e números medidos.
5. THE Nexo SHALL manter o Build_de_Producao dentro dos orçamentos de `angular.json` (inicial: aviso 2 MB, erro 5 MB), sem elevar os limites.
6. THE Nexo SHALL entregar cada SPEC em um commit próprio na branch `31`, com mensagem `PREFIXO: descrição em português`, onde PREFIXO é FEAT, FIX, PERF ou REFACTOR.
7. WHEN uma SPEC altera comportamento visível, THE Nexo SHALL registrar verificação no Chrome sem interface com capturas em Evidencias.
8. THE Nexo SHALL manter a compatibilidade com Angular 21 sem zone.js, usando signals e `ChangeDetectionStrategy.OnPush` nos componentes novos ou alterados.
9. THE Nexo SHALL manter a acessibilidade existente (rótulos, foco visível e contraste) nas telas alteradas.
10. THE Nexo SHALL escrever textos de interface, mensagens, comentários e commits em português do Brasil.

## Fora de escopo

- Medição em celular Android real, PWA instalado e INP real (Medicao_Humana, pendentes).
- Mudança de framework, remoção de Bootstrap ou reescrita de componentes além do necessário para cada SPEC.
- Cache offline de dados sensíveis, sincronização em segundo plano, push notifications e modo offline completo de escrita.
- Conversão dos ícones do manifesto e do `apple-touch-icon` para WebP/AVIF.
- Server-side rendering e pré-renderização.
- Alterações de regra de negócio e de contrato de API; mudanças de backend só se necessárias para cabeçalhos de cache (`Cache-Control`) em rotas sensíveis.
- Os blocos D, A e B (unificação de menus, chat, configurações, perfil, logs e divisão de telas), que são pré-requisitos.

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Cache de dados mostra dado de um usuário a outro no mesmo aparelho | Vazamento de dados pessoais | Lista positiva de URLs, limpeza no logout, na troca de usuário e na falha de refresh; teste automatizado e verificação no Chrome |
| SW serve bundle antigo após deploy (observado nos testes da F30) | Usuário vê tela desatualizada ou quebrada | Aviso de nova versão, `checkForUpdate` periódico, prefetch só do crítico |
| Scroll virtual com altura variável quebra rolagem e acessibilidade | Lista cortada ou saltos | Scroll virtual só onde `itemSize` é fixo; paginação incremental nos demais |
| Remover pesos de fonte altera a tipografia | Regressão visual | Busca de `font-weight` usados e captura antes/depois |
| Conversão WebP/AVIF em navegador sem suporte | Imagem quebrada | Verificar suporte (todos os navegadores alvo) e manter fallback quando necessário |
| Telas dos blocos D, A e B mudaram de nome e estrutura | Seletores e caminhos desta spec desatualizados | Localizar o nome final antes de cada tarefa e atualizar a tabela de divergências |
| Medição automatizada varia entre execuções | Números não comparáveis | Três execuções por Perfil, registrar a mediana, mesmo throttling no antes e no depois |
| Meta Lighthouse acima de 90 pode não ser atingida no emulador | Meta não comprovada | Registrar causa e ação (critério 5.9); validação final em aparelho real |
| Dependência de credenciais de cada Perfil | Perfil sem medição | Registrar "não medido" com motivo (critério 5.12) |

## Verificação

- Build e testes: `npm run build` e `npm run test:ci` em `nexo/` ao final de cada SPEC; `mvnw test` em `backend/` quando houver mudança no backend.
- Chrome sem interface (`C:\Program Files\Google\Chrome\Application\chrome.exe`, CDP por WebSocket nativo do Node): para SPEC-16, contar nós do DOM na lista com muitos itens e medir rolagem; para SPEC-17, inspecionar `caches` após login e após logout, e simular nova versão; para SPEC-18, listar bytes de imagens e fontes transferidos; para SPEC-19, ler `getComputedStyle` de animação, sombra e `min-height` em viewport de 390 px e de 1280 px, nos quatro Perfis; para SPEC-20, coletar LCP e CLS e Lighthouse por Perfil.
- Capturas e números brutos em `C:\Users\olafe\Documents\nexo-31-evidencias\`.
- Pendente humano: tudo listado no critério 5.8.
