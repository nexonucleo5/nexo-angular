# Design Document

## Overview

Este design implementa as SPEC-16 a SPEC-20 do Nexo. Ele se aplica às telas resultantes dos blocos D, A e B (menus, chat, configurações, perfil e logs unificados ou divididos). Esses blocos rodam antes desta spec. Os nomes de arquivo abaixo são os do estado inicial da branch `31`. O implementador DEVE localizar o nome final de cada tela antes de editar.

Decisões principais:

- **Scroll virtual só com altura fixa.** Contatos do chat usam `cdk-virtual-scroll-viewport`. Catálogo e Meus Conteúdos têm cards de altura variável e usam paginação incremental.
- **Cache de dados por lista positiva.** O `dataGroup` cobre apenas URLs não sensíveis. Em vez de excluir rotas perigosas de um padrão amplo `/api/**`, o design lista as rotas permitidas. Assim, uma rota nova nasce sem cache.
- **Limpeza de cache em um ponto único.** Um serviço `CacheDadosService` apaga os caches de dados no logout, na falha de refresh e na troca de usuário.
- **Aviso de versão com `SwUpdate`.** Hoje não há nenhum uso de `SwUpdate`. O serviço novo também verifica atualização periodicamente.
- **Reuso do que existe.** A opção de desligar animações (`sem-animacoes`, aplicada em `settings-store.ts`) e a media query `prefers-reduced-motion` são reaproveitadas.

Pesquisa feita: documentação do Angular sobre o service worker (`ngsw-config.json`, `dataGroups`, `SwUpdate`) e do CDK sobre scroll virtual. Pontos que orientam o design:

- `dataGroups` aceitam `strategy: freshness` (rede primeiro, cache como reserva depois do `timeout`) e `performance`. Os parâmetros `maxSize`, `maxAge` e `timeout` ficam em `cacheConfig`. Fonte: [Angular, service worker config](https://angular.dev/ecosystem/service-workers/config).
- `SwUpdate.versionUpdates` emite `VERSION_DETECTED`, `VERSION_READY` e `VERSION_INSTALLATION_FAILED`, e `unrecoverable` sinaliza estado inconsistente. Fonte: [Angular, service worker communication](https://angular.dev/ecosystem/service-workers/communications).
- `cdk-virtual-scroll-viewport` com `*cdkVirtualFor` e `itemSize` fixo é a estratégia padrão. Fonte: [Angular CDK, scrolling](https://material.angular.dev/cdk/scrolling/overview).

O resumo foi reescrito com palavras próprias.

## Architecture

```mermaid
flowchart TD
    subgraph Navegador
        APP[App Angular] -->|HttpClient| SW[Service Worker]
        APP --> SU[Servico de Atualizacao - SwUpdate]
        APP --> CD[CacheDadosService]
        SU -->|VERSION_READY| AV[Aviso de versao]
    end
    SW -->|assetGroups app prefetch| CRIT[index, bundle inicial]
    SW -->|assetGroups lazy| LAZY[chunks lazy, imagens, fontes]
    SW -->|dataGroup freshness 3s| API[(GET /api/ lista positiva)]
    SW -.sem cache.-> SENS[/api/auth, anexos, fotos, dados sensiveis/]
    CD -->|caches.delete ngsw:*:data:*| SW
    AUTH[AuthService logout / interceptor refresh falho / troca de usuario] --> CD
```

Fluxo de logout:

```mermaid
sequenceDiagram
    participant U as Usuario
    participant A as AuthService
    participant C as CacheDadosService
    participant S as Sessao local
    U->>A: sair
    A->>C: limparDados()
    C-->>A: concluido (ou erro registrado)
    A->>S: limpar token e usuario
    A->>U: navegar para /login
```

## Components and Interfaces

### SPEC-16: listas longas

| Lista | Estratégia | Motivo |
|---|---|---|
| Contatos do chat (`chat.html`, linhas 16 a 41) | `cdk-virtual-scroll-viewport` com `itemSize` fixo | Linha de contato tem altura fixa. O esqueleto atual usa 58 px, e o valor final de `itemSize` vem da altura medida da linha. |
| Catálogo (`catalogo.html`, `@for` de conteúdos) | Paginação incremental, lote de 20 | Cards de altura variável. O `autosize` do CDK é experimental e não é recomendado. |
| Meus Conteúdos (`meus-conteudos.html`) | Paginação incremental, lote de 20 | Mesmo motivo. |
| Logs (`logs-sistema`) | Mantém a paginação do servidor. Scroll virtual só se a página renderizar mais de 100 linhas | Já é paginado por Anterior/Próxima. |

Se o bloco B dividir ou unificar essas telas, a estratégia segue o tipo de lista (altura fixa ou variável), não o nome da tela.

Interface da paginação incremental, como função pura sem dependência de DOM (arquivo `nexo/src/app/core/paginacao-incremental.ts`):

```ts
export interface EstadoIncremental<T> {
  visiveis: readonly T[];
  temMais: boolean;
}
export const TAMANHO_LOTE = 20;
export function fatiar<T>(itens: readonly T[], lotesExibidos: number, tamanhoLote = TAMANHO_LOTE): EstadoIncremental<T>;
```

Cada componente guarda `lotesExibidos = signal(1)`, deriva `visiveis` com `computed` e reinicia para 1 quando filtro ou busca muda. Contatos do chat usam `ScrollingModule` importado no componente (standalone).

### SPEC-17: service worker e atualização

Novo `nexo/ngsw-config.json` (esboço):

```json
{
  "index": "/index.html",
  "assetGroups": [
    {
      "name": "app",
      "installMode": "prefetch",
      "resources": {
        "files": ["/favicon.ico", "/index.html", "/manifest.webmanifest", "/main-*.js", "/polyfills-*.js", "/styles-*.css"]
      }
    },
    {
      "name": "lazy",
      "installMode": "lazy",
      "updateMode": "prefetch",
      "resources": {
        "files": ["/*.js", "/*.css", "/assets/**", "/icons/**", "/media/**", "/*.(svg|cur|jpg|jpeg|png|apng|webp|avif|gif|otf|ttf|woff|woff2)"]
      }
    }
  ],
  "dataGroups": [
    {
      "name": "api-leitura-publica",
      "urls": ["/api/materias", "/api/catalogo/**"],
      "cacheConfig": { "strategy": "freshness", "maxSize": 50, "maxAge": "1h", "timeout": "3s" }
    }
  ],
  "navigationUrls": ["/**", "!/**/*.*", "!/**/*__*", "!/**/*__*/**", "!/api/**", "!/ws/**", "!/h2-console/**"]
}
```

Observações:

- Os nomes dos arquivos do bundle inicial (`main-*`, `polyfills-*`, `styles-*`) dependem do build. O implementador DEVE conferir os nomes em `dist/` e ajustar os padrões. Chunks lazy já caem no grupo `lazy` porque o grupo `app` é avaliado primeiro.
- A lista de URLs do `dataGroup` é inicial e ilustrativa. A lista final sai da auditoria dos `GET` de `nexo/src/app/api/*.service.ts`, que classifica cada rota em "cacheável (não sensível e igual para todo usuário)" ou "sensível". O que for específico de um usuário (notas, frequência, observações, chat, perfil, auditoria, logs, desafios do aluno) fica sem cache. Se não houver nenhuma rota realmente pública e idêntica para todos, o `dataGroup` fica com a lista mínima ou vazio, e a decisão é registrada na Documentacao.
- Rotas sensíveis fixas: `/api/auth/**`, `/api/chat/**`, `/api/fotos/**`. O requisito 2.5 as nomeia, e um teste automatizado em Node lê o `ngsw-config.json` e falha se qualquer padrão do `dataGroup` casar com elas.
- Cache por usuário: o service worker não distingue usuários, então a defesa é dupla: (1) só URLs idênticas para todos entram no cache; (2) o cache é apagado em logout e troca de usuário.

`CacheDadosService` (`nexo/src/app/core/cache-dados.service.ts`):

```ts
@Injectable({ providedIn: 'root' })
export class CacheDadosService {
  /** Apaga os caches de dados do ngsw. Nunca lança: erros viram log e retorno false. */
  limparDados(): Promise<boolean>;
}
```

Implementação: `caches.keys()` filtrando nomes que contêm `:data:` (o ngsw usa `ngsw:/:data:<grupo>:cache` e `…:lru`, `…:age`), e `caches.delete` em cada um. Se `caches` não existir (navegador sem suporte ou ambiente de teste), retorna `true` sem fazer nada. Se falhar, `AuthService` recarrega a página inteira com `location.reload()` depois do logout para descartar estado em memória (critério 2.10).

Pontos de chamada:

- `AuthService.logout()`: `await limparDados()` antes de limpar a sessão.
- `auth.interceptor`: no ramo de refresh falho que hoje chama `auth.logout()`; como o logout já limpa, o requisito 2.8 é atendido pelo mesmo método. O teste do interceptor confirma que `logout` é o único caminho.
- Troca de usuário: ao gravar a sessão no login, comparar o id do usuário com o último id guardado em `localStorage` (apenas o id, não dado pessoal). Se diferir, chamar `limparDados()` antes de navegar.

`ServicoDeAtualizacaoService` (`nexo/src/app/core/atualizacao.service.ts`):

```ts
@Injectable({ providedIn: 'root' })
export class ServicoDeAtualizacaoService {
  readonly novaVersao: Signal<boolean>;
  readonly falha: Signal<boolean>;
  iniciar(): void;       // assina versionUpdates e unrecoverable; agenda checkForUpdate
  atualizarAgora(): Promise<void>; // activateUpdate() e document.location.reload()
}
```

Regras: `SwUpdate.isEnabled` falso torna `iniciar()` um no-op. `checkForUpdate()` é chamado ao iniciar, em `visibilitychange` para visível, e no máximo uma vez a cada 10 minutos (guardado por timestamp em memória). O componente `AvisoVersaoComponent` (standalone, OnPush) aparece no layout raiz como faixa fixa com botão "Atualizar agora" e `role="status"`. Em caso de falha, mostra "Não foi possível atualizar. Recarregue a página." Chamado em `app.ts` no construtor ou `ngOnInit`. A estratégia de registro atual (`registerWhenStable:30000`) é mantida.

Nota: como o grupo `app` passa a prefetchar só o crítico e os chunks lazy usam `updateMode: prefetch`, um deploy novo baixa os arquivos novos já na verificação e o aviso aparece quando a versão fica pronta.

### SPEC-18: imagens e fontes

Imagens (medidas em `nexo/src/assets`, total 1.723.774 bytes; `nexo/public`, total 87.801 bytes):

1. Mapear referências de cada arquivo de `src/assets/imagensProjeto/` com busca em `src/` (`.ts`, `.html`, `.scss`).
2. Converter os referenciados e grandes (`grafico1.png`, `logo-nexo-*-metade.png`, `logo-nexo-dark.png`, `logo-nexo-light.png`, `gabrielZapelini.png`) para WebP (qualidade ~80) ou AVIF. Ferramenta: `npx sharp-cli` ou script Node temporário com `sharp`, sem acrescentar dependência ao `package.json`.
3. Trocar as referências e, quando necessário, usar `<picture>` com fallback.
4. Logos SVG existentes (`logo-nexo-v2-*.svg`) são preferíveis aos PNG grandes onde o desenho permitir; a troca só ocorre se a aparência for idêntica.
5. Não converter os ícones de `public/icons/`.

Carregamento: auditar cada `<img>` dos templates. Primeira tela sem `loading`, com `fetchpriority="high"` apenas no candidato a LCP. Demais `loading="lazy"` e `decoding="async"`. Todas com `width` e `height`.

Fontes: hoje `angular.json` carrega `index.css` dos dois pacotes `@fontsource-variable`, que traz vários subconjuntos. Plano:

- Trocar por importações de `wght.css` do subconjunto `latin` (e `latin-ext` somente se houver caracteres usados), ou declarar `@font-face` próprios em `styles.scss` apontando para os arquivos `woff2` do pacote, com `font-display: swap` e `unicode-range`.
- Conferir os `font-weight` realmente usados e manter o eixo variável só se houver mais de dois pesos por família.
- `index.html`: um `<link rel="preload" as="font" type="font/woff2" crossorigin>` para a fonte principal do texto (Figtree latin). A Bricolage (títulos) não recebe preload, a menos que a medição mostre que ela é o LCP.
- Como o build fixa o nome com hash do arquivo copiado de `node_modules`, a tarefa DEVE copiar os `woff2` para `public/fonts/` com nome estável e referenciá-los, para o preload funcionar.

### SPEC-19: animações, sombras e toque

Mudanças em `nexo/src/styles.scss` e `nexo/src/styles/nexo-tokens.scss` (e estilos de componentes que definam animação própria):

```scss
@media (max-width: 767.98px) {
  *, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition-duration: 0s !important; }
  :root { --nx-sombra-card: 0 1px 4px rgb(0 0 0 / 0.12); }
  :is(button, .btn, a.nav-link, a.btn, [role='button'], input[type='checkbox'], input[type='radio'], select) { min-height: 44px; min-width: 44px; }
}
```

- O trecho acima é um esboço. O implementador DEVE preferir seletores específicos aos de entrada (por exemplo, `.card`, `.row > [class*='col']` e as animações já listadas em `nexo-tokens.scss`, linha 277) para não zerar o skeleton nem o spinner de carregamento essenciais. O skeleton fica estático por 4.8 e 4.5.
- Sombras: localizar os valores `box-shadow` com blur acima de 8 px e trocar por variável de token única.
- Alvos de toque: auditar os quatro Perfis, incluindo o diretor (`diretor-dashboard`, `menu-diretor`, `perfil-diretor`, `relatorios-diretor`, `configuracao-diretor`). Controles que precisam ficar visualmente pequenos usam pseudo-elemento `::after` com `inset: -Npx` para ampliar a área.
- `prefers-reduced-motion` e `.sem-animacoes` já existem; o design apenas conecta os novos seletores a eles.
- A regra existente em `@media (pointer: coarse)` (linha 834 de `styles.scss`) continua válida. A nova regra acrescenta o critério por largura.

### SPEC-20: medição

Scripts em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\` (fora do repositório, para não alterar código de aplicação; se for desejado versioná-los, vão para `nexo/tools/` num commit separado, com decisão registrada):

- `servir.mjs`: serve `nexo/dist/nexo/browser` com fallback para `index.html` (SPA) e proxy de `/api` para o backend local.
- `medir.mjs`: abre `chrome.exe --headless=new --remote-debugging-port=9222 --user-data-dir=<temp>`, conecta por CDP com o `WebSocket` nativo do Node (Node 22 ou superior), aplica `Emulation.setDeviceMetricsOverride` (390x844, DPR 2, mobile), `Emulation.setCPUThrottlingRate` (4x) e `Network.emulateNetworkConditions` (4G lento: 1,6 Mbps, 150 ms de latência), captura `PerformanceObserver` de `largest-contentful-paint` e `layout-shift` e bytes por `Network.loadingFinished`.
- `lighthouse`: `npx lighthouse` temporário contra o Chrome da porta 9222 (`--form-factor=mobile`), sem alterar `package.json`. Se o `npx` não conseguir instalar, registrar "Lighthouse não executado" e usar só LCP/CLS por CDP.
- Login por Perfil: o script entra pela tela de login com credenciais fornecidas por variáveis de ambiente (`NEXO_ALUNO`, `NEXO_PROFESSOR`, `NEXO_DIRETOR`, `NEXO_ADMIN`, cada uma `email:senha`). Sem variável, o Perfil é registrado como "não medido".
- Três execuções por Perfil e tela; registrar a mediana. Saída: JSON bruto e PNG em Evidencias.
- INP: executa uma sequência fixa de cliques e digitações via `Input.dispatchMouseEvent`/`Input.dispatchKeyEvent` e registra a duração (evento ao próximo quadro) como indicador auxiliar, rotulado "interação simulada, pendente humana".

Tabela antes/depois (esquema na Documentacao):

| Perfil | Métrica | Meta | Antes (`7be90bd`) | Depois | Automatizado | Pendente humano |
|---|---|---|---|---|---|---|
| Aluno, Professor, Diretor, Administrador | Lighthouse Performance | maior que 90 | a medir | a medir | sim | repetir em Android real |
| idem | LCP | menor que 2,5 s | a medir | a medir | sim | repetir em Android real |
| idem | CLS | menor que 0,1 | a medir | a medir | sim | repetir em Android real |
| idem | INP | menor que 200 ms | não mensurável | não mensurável | só indicador auxiliar | sim |
| Global | Bytes da primeira carga | registrar | a medir | a medir | sim | não |
| Global | Peso de `public/` e `src/assets/` | registrar | 87.801 e 1.723.774 bytes | a medir | sim | não |
| Global | PWA instalado, offline, aviso de nova versão em deploy real | funcional | n/a | n/a | não | sim |

Checklist de celular real (pendente humano): instalar o PWA, abrir offline, conferir cada Perfil, rodar Lighthouse remoto via `chrome://inspect`, medir INP no painel de desempenho, publicar deploy de teste e conferir o aviso de nova versão.

## Data Models

Não há mudança de modelo de banco nem de DTO.

Estruturas novas no front-end:

- `EstadoIncremental<T>`: `visiveis` e `temMais` (SPEC-16).
- `ServicoDeAtualizacaoService`: signals `novaVersao: boolean` e `falha: boolean` (SPEC-17).
- `localStorage['nexo.ultimoUsuarioId']`: apenas o id numérico do último usuário autenticado, usado para detectar troca de usuário (SPEC-17). Apagado no logout.
- Registro de medição (JSON em Evidencias): `{ perfil, momento: 'antes'|'depois', execucao, lcpMs, cls, bytesPrimeiraCarga, lighthousePerformance, interacaoSimuladaMs, observacao }`.

## Error Handling

| Situação | Tratamento |
|---|---|
| `caches` indisponível | `limparDados()` retorna `true` sem ação |
| Falha ao apagar cache no logout | Registra erro, conclui logout, recarrega a página para descartar estado (2.10) |
| `SwUpdate` desativado | Serviço de atualização não faz nada |
| `activateUpdate()` falha ou `unrecoverable` | Mostra mensagem com ação de recarregar |
| Rede lenta ou offline em rota fora do cache | Mensagem de falha de rede existente, sem dado de outro usuário |
| Imagem convertida maior que a original | Mantém a original |
| `npx lighthouse` indisponível | Registra "não executado" e usa LCP/CLS por CDP |
| Credencial de Perfil ausente | Perfil "não medido" com motivo |
| Lista com Scroll_Virtual sem ganho medido | Reverte para a implementação anterior e registra (1.11) |

## Testing Strategy

**Por que não há seção de Correctness Properties.** O trabalho é de configuração (service worker, fontes, CSS), renderização de UI e medição de desempenho. Esses itens se testam melhor com testes de exemplo, testes de configuração e verificação no navegador. A única lógica pura é `fatiar` (paginação incremental), pequena e coberta por testes de unidade com exemplos e bordas, sem necessidade de biblioteca de propriedades.

Testes automatizados (Vitest, `npm run test:ci`):

- `paginacao-incremental.spec.ts`: lista vazia, menor que o lote, exatamente um lote, vários lotes, `temMais` correto (1.4, 1.5, 1.6).
- `cache-dados.service.spec.ts`: apaga somente caches com `:data:`, preserva os demais, não lança em erro, tolera `caches` ausente (2.7, 2.10).
- `auth.service` e `auth.interceptor.spec.ts`: logout chama `limparDados` antes de limpar a sessão; refresh falho passa pelo mesmo caminho; troca de usuário aciona limpeza (2.7, 2.8, 2.9).
- `atualizacao.service.spec.ts`: com `SwUpdate` simulado, `VERSION_READY` liga `novaVersao`; `unrecoverable` liga `falha`; `isEnabled` falso não assina; `checkForUpdate` respeita o intervalo de 10 minutos (2.13 a 2.17).
- `ngsw-config.spec.ts`: lê `nexo/ngsw-config.json` e verifica que nenhum padrão do `dataGroup` casa com `/api/auth/x`, `/api/chat/anexos/1` e `/api/fotos/1`, que `timeout` é `3s` e `maxAge` até `1h` (2.3 a 2.6).
- Teste de configuração das fontes: lê `styles.scss`/`angular.json` e confirma `font-display: swap` e ausência de subconjuntos não usados (3.9, 3.10).

Verificação no Chrome sem interface (evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\`):

- SPEC-16: número de nós de contato no DOM com 500 contatos (máximo 40), clique em "Carregar mais".
- SPEC-17: `caches.keys()` após login com dados e após logout (nenhum cache `:data:`); login com usuário A, logout, login com usuário B, conferir que nada de A aparece; serviço de nova versão: build 1, abrir, build 2 servido no mesmo endereço, reabrir e conferir o aviso.
- SPEC-18: lista de recursos de imagem e fonte com bytes; ausência de requisição de fonte não usada.
- SPEC-19: `getComputedStyle` em 390 px e 1280 px, com e sem `prefers-reduced-motion` (`Emulation.setEmulatedMedia`) e com `.sem-animacoes`; `getBoundingClientRect` de todos os Alvos_de_Toque dos quatro Perfis (altura e largura de pelo menos 44 px).
- SPEC-20: o procedimento descrito em "SPEC-20: medição".

Os testes de back-end (`mvnw test`) só rodam se uma SPEC alterar o backend (por exemplo `Cache-Control` em rotas sensíveis).

Cada SPEC termina com `npm run build`, `npm run test:ci`, a verificação acima e commit na branch `31` (`PREFIXO: descrição em português`).
