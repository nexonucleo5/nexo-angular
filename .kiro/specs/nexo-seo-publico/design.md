# Design Document

## Overview

O site público do Nexo é o próprio SPA Angular 21. A superfície indexável é `/login` e `/esqueci-senha`. O restante é app atrás de login e deve ficar fora do índice. O diagnóstico e as decisões D1 a D8 estão em `requirements.md`; este documento diz como implementá-las.

Estratégia em três camadas independentes, de modo que a falha de uma não indexe o app ou o demo:

1. **Arquivos públicos** (`robots.txt`, `sitemap.xml`, `index.html` com JSON-LD e Open Graph corrigidos).
2. **Cliente** (Angular): um `Servico_Seo` aplica title, description, canonical, `robots` meta e Open Graph a cada navegação, com `noindex` como padrão. Uma `Pagina_404` substitui o redirecionamento da rota `**`.
3. **Servidor** (nginx e filtro do Spring): `X-Robots-Tag: noindex, nofollow` em hosts que não são produção e `Strict-Transport-Security` só em produção.

Fora do escopo: conteúdo de landing, palavras-chave, backlinks, arte da capa 1200x630.

Pesquisa que embasa as decisões (conhecimento consolidado de documentação do Google Search Central, a conferir na implementação):

- O robots.txt aceita `Allow`, `Disallow`, `*` e `$`, e a regra mais específica (caminho mais longo) vence. Por isso `Disallow: /` com `Allow: /login$` funciona no Google e no Bing.
- Um `noindex` só é lido se a página puder ser rastreada. Como o app é bloqueado por robots, o `noindex` age como segunda camada (cobre quem chega por link externo e crawlers que ignoram robots). A primeira camada é o próprio bloqueio.
- O Google renderiza JavaScript, mas precisa acessar os `.js` e `.css`. Daí o `Allow` para recursos estáticos.
- `X-Robots-Tag` aceita as mesmas diretivas da meta `robots`. Um valor vazio em `add_header` do nginx faz o cabeçalho não ser enviado.

## Architecture

```mermaid
flowchart LR
    Crawler[Buscador] -->|GET /robots.txt, /sitemap.xml| Pub[Arquivos públicos]
    Crawler -->|GET /login| Srv[nginx ou Spring]
    Srv -->|Host = produção| HProd[HSTS, sem X-Robots-Tag]
    Srv -->|Host qualquer outro| HDemo[X-Robots-Tag noindex, sem HSTS]
    Srv --> Idx[index.html + JSON-LD]
    Idx --> App[Angular Router]
    App -->|NavigationEnd| Seo[Servico_Seo]
    Seo -->|data.seo.indexavel| Meta[title, description, canonical, robots, og]
    App -->|rota **| P404[Pagina_404 noindex]
```

Decisões de projeto:

- **Fonte única das rotas indexáveis.** `ROTAS_SEO` (em `seo.config.ts`) define title, description e indexável de cada rota pública. O `sitemap.xml` e os testes derivam dela. Um teste compara o arquivo com a tabela, então os dois não divergem.
- **Padrão seguro.** Rota sem `data.seo` recebe `noindex`. Esquecer de configurar nunca indexa.
- **Lógica pura separada do DOM.** `montarMetaSeo()` não toca em `document`. O serviço só aplica o resultado. Isso permite testes de propriedade sem navegador.
- **Servidor decide por Host.** O servidor não conhece as rotas do SPA e não precisa conhecer.

## Components and Interfaces

### Frontend (`nexo/src/app/core/seo/`)

`seo.config.ts`
```ts
export const DOMINIO_CANONICO = 'https://www.nexo-gestao-escolar.com.br';
export const IMAGEM_OG = `${DOMINIO_CANONICO}/assets/imagensProjeto/logo-nexo-v2-mark-512.png`;
export interface ConfigSeo { title: string; description: string; indexavel: boolean; }
export const ROTAS_SEO = {
  login:          { title: 'Entrar | Nexo - Gestão Escolar', description: '...', indexavel: true },
  'esqueci-senha':{ title: 'Recuperar senha | Nexo - Gestão Escolar', description: '...', indexavel: true },
  'redefinir-senha': { title: 'Nova senha | Nexo - Gestão Escolar', description: '...', indexavel: false },
  nao-encontrada: { title: 'Página não encontrada | Nexo', description: '...', indexavel: false },
} as const satisfies Record<string, ConfigSeo>;
```

`seo.ts` (funções puras)
```ts
export interface MetaSeo {
  title: string; description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  canonical: string | null;          // null quando noindex
  ogUrl: string | null;
}
export function montarMetaSeo(config: ConfigSeo | undefined, urlDaRota: string): MetaSeo;
export function caminhoCanonico(urlDaRota: string): string; // remove query, fragmento e barra final
export function gerarSitemap(rotas: readonly string[]): string;
```
Regras: `config` ausente ou `indexavel` falso → `noindex, nofollow`, `canonical = null`. `indexavel` verdadeiro → `index, follow` e canonical `DOMINIO_CANONICO + caminho`.

`seo.service.ts` (`SeoService`, `providedIn: 'root'`)
- Injeta `Router`, `Title`, `Meta` e `DOCUMENT`.
- Em `NavigationEnd`, lê `data.seo` da rota folha ativa, chama `montarMetaSeo` e aplica com `Meta.updateTag` (nunca `addTag`, para não duplicar), `Title.setTitle` e um único `<link rel="canonical">` criado ou removido.
- Atualiza `description`, `robots`, `og:title`, `og:description`, `og:url`, `twitter:title`, `twitter:description`.
- Iniciado em `provideAppInitializer` no `app.config.ts`.

`app.routes.ts`
- `login`, `esqueci-senha`, `redefinir-senha` ganham `data: { ...existente, seo: ROTAS_SEO[...] }`.
- Rota `**` passa de `redirectTo: '/login'` para `loadComponent: () => import('./nao-encontrada/nao-encontrada')` com `data.seo = ROTAS_SEO['nao-encontrada']`.

`nao-encontrada/` (componente standalone, `OnPush`)
- `h1` "Página não encontrada", texto curto, link `routerLink` para o painel quando há sessão (`AuthService`) e para `/login` quando não há. Estilo com os tokens existentes; sem rolagem horizontal a 390 px.

`login/login.html`: sem mudança estrutural prevista. A tarefa de verificação confirma um único `h1` por modo e `alt`/`width`/`height` da logo. Se houver `h1` duplicado no DOM, corrige.

### Arquivos públicos (`nexo/public/`)

`robots.txt`
```
User-agent: *
Disallow: /
Allow: /login$
Allow: /esqueci-senha$
Allow: /sitemap.xml
Allow: /*.js$
Allow: /*.css$
Allow: /assets/
Allow: /fonts/
Allow: /media/
Sitemap: https://www.nexo-gestao-escolar.com.br/sitemap.xml
```
Raciocínio de exposição: o arquivo antigo funcionava como um mapa das rotas por perfil. O novo bloqueia por padrão e só nomeia o que é público. `/api/`, `/ws/` e `/h2-console/` ficam cobertos por `Disallow: /` sem serem citados. Observação: `robots.txt` não é controle de acesso; a proteção do `/h2-console/` continua sendo o perfil e o `SecurityConfig`.

`sitemap.xml`: apenas `/login` e `/esqueci-senha` no domínio `www`, com `lastmod` ausente (não há data confiável) e sem `priority`/`changefreq` (ignorados pelo Google).

`index.html`
- `title` "Nexo - Gestão Escolar: notas, frequência e comunicação" (≤ 60), description ≤ 160 já existente (conferida pelo teste), canonical `.../login`, `og:url` `.../login`.
- Remove o `TODO` e as referências a `og-capa.png`. `og:image` e `twitter:image` apontam para `IMAGEM_OG`, `og:image:width/height` 512, `twitter:card` `summary`.
- Bloco JSON-LD com `@graph`:
```json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://www.nexo-gestao-escolar.com.br/#organizacao",
      "name": "Nexo", "url": "https://www.nexo-gestao-escolar.com.br/",
      "logo": "https://www.nexo-gestao-escolar.com.br/assets/imagensProjeto/logo-nexo-v2-mark-512.png" },
    { "@type": "SoftwareApplication", "name": "Nexo - Gestão Escolar",
      "applicationCategory": "EducationalApplication", "operatingSystem": "Web",
      "url": "https://www.nexo-gestao-escolar.com.br/", "inLanguage": "pt-BR",
      "publisher": { "@id": "https://www.nexo-gestao-escolar.com.br/#organizacao" } }
  ]
}
```
O `@graph` contém os dois nós; o teste procura cada `@type` nele. O JSON-LD é dado, não script executável, então a CSP `script-src 'self'` não o bloqueia e nenhum `unsafe-inline` é necessário (a tarefa confirma no build servido, observando o console do navegador).

### nginx (`docker/frontend/`)

`nginx.conf` (no topo, ao lado do `map` existente):
```nginx
map $host $nexo_producao {
    default                          0;
    www.nexo-gestao-escolar.com.br   1;
    nexo-gestao-escolar.com.br       1;
}
map $nexo_producao $nexo_x_robots { 1 ""; default "noindex, nofollow"; }
map $nexo_producao $nexo_hsts     { 1 "max-age=31536000"; default ""; }
```
`security-headers.conf` (já incluído em cada `location`) ganha:
```nginx
add_header X-Robots-Tag $nexo_x_robots always;
add_header Strict-Transport-Security $nexo_hsts always;
```
Valor vazio faz o nginx não enviar o cabeçalho. `$host` já vem sem porta e em minúsculas. O `location = /healthz` não inclui o snippet e fica como está.

Premissa registrada: o proxy TLS na frente do nginx preserva o `Host` original. Se ele reescrever o `Host`, trocar `$host` por `$http_x_forwarded_host` no primeiro `map`. A tarefa de verificação documenta isso.

### Spring (monolito)

`com.nexo.config.CabecalhosSeoFilter` (`OncePerRequestFilter`, `@Order(Ordered.HIGHEST_PRECEDENCE)`):
```java
public final class PoliticaSeoHost {
    public static Map<String,String> cabecalhos(String host, Set<String> hostsProducao);
}
```
- `host` é normalizado (minúsculas, sem porta). Produção → `{"Strict-Transport-Security":"max-age=31536000"}`. Qualquer outro, inclusive vazio ou nulo → `{"X-Robots-Tag":"noindex, nofollow"}`.
- Propriedade `nexo.seo.hosts-producao` com padrão `www.nexo-gestao-escolar.com.br,nexo-gestao-escolar.com.br`.
- O filtro aplica o mapa em toda resposta, antes de `chain.doFilter`. Não altera autenticação nem rotas.

### Verificador (`nexo/scripts/verificar-seo.mjs`)

Script Node sem dependências novas. Valida: XML do sitemap (estrutura e URLs), robots (regras e ausência de nomes internos), `index.html` (title ≤ 60, description ≤ 160, canonical, og:image existente, JSON-LD por `JSON.parse` e campos obrigatórios), mixed content, e grava a saída em `Pasta_Evidencias`. Um segundo modo consulta um servidor (`--base http://localhost:PORTA --host valor`) e confere os cabeçalhos por Host. Lighthouse roda por `npx --yes lighthouse@12` com `NODE_OPTIONS=--use-system-ca`, e a rolagem horizontal é medida com o navegador headless a 390 px.

## Data Models

```ts
type ConfigSeo = { title: string; description: string; indexavel: boolean };
type MetaSeo = { title: string; description: string; robots: string; canonical: string | null; ogUrl: string | null };
```
Sem alteração de banco, API ou DTO.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Reflexão: as propriedades de canonical (2.1, 2.2) e de espelhamento Open Graph (3.7) foram unidas na Propriedade 1. As de `noindex` por rota privada e por rota sem configuração (2.3, 2.4) foram unidas na Propriedade 2.

### Property 1: Meta de rota indexável

Para qualquer `ConfigSeo` com `indexavel` verdadeiro e qualquer URL de rota (com ou sem query string, fragmento ou barra final), `montarMetaSeo` devolve `robots` igual a `index, follow`, `canonical` absoluto começando por `https://www.nexo-gestao-escolar.com.br`, sem `?`, `#` nem barra final (exceto a raiz), `ogUrl` igual ao canonical, e `title` e `description` iguais aos da configuração.

**Validates: Requirements 2.1, 2.2, 3.7**

### Property 2: Noindex por padrão

Para qualquer URL de rota e qualquer configuração ausente ou com `indexavel` falso, `montarMetaSeo` devolve `robots` igual a `noindex, nofollow` e `canonical` e `ogUrl` nulos.

**Validates: Requirements 2.3, 2.4**

### Property 3: Navegação não duplica tags

Para qualquer sequência de navegações entre rotas, depois de cada `NavigationEnd` o documento contém exatamente um `<title>`, uma `meta[name=robots]`, uma `meta[name=description]` e no máximo um `link[rel=canonical]`, e os valores correspondem à última rota.

**Validates: Requirements 2.5**

### Property 4: Limites e unicidade da tabela de SEO

Para qualquer par de entradas distintas de `ROTAS_SEO`, os `title` são diferentes e as `description` são diferentes. Para qualquer entrada, `title` tem no máximo 60 caracteres e `description` tem entre 70 e 160 caracteres.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 5: Sitemap igual às rotas indexáveis

Para qualquer subconjunto de rotas gerado a partir de `ROTAS_SEO`, `gerarSitemap` produz XML cujas `<loc>` são exatamente as rotas indexáveis do subconjunto, todas absolutas, `https` e do host `www`, e nenhuma rota não indexável. O `public/sitemap.xml` versionado é igual a `gerarSitemap` aplicado a todas as rotas indexáveis.

**Validates: Requirements 1.2, 1.3, 1.4**

### Property 6: Robots não revela rotas privadas

Para qualquer nome de rota privada extraído de `app.routes.ts` (todas as rotas com `authGuard`), o texto de `robots.txt` não contém esse nome, e também não contém `h2-console`, `/api` nem `/ws`. Para o conjunto de rotas privadas, adicionar ou remover uma rota não altera o conteúdo do arquivo.

**Validates: Requirements 1.7, 1.8**

### Property 7: Política de cabeçalhos por Host

Para qualquer valor de `Host` (incluindo porta, maiúsculas, vazio e nulo), `PoliticaSeoHost.cabecalhos` devolve exatamente `Strict-Transport-Security` e nenhum `X-Robots-Tag` quando o host normalizado pertence aos hosts de produção, e exatamente `X-Robots-Tag: noindex, nofollow` e nenhum `Strict-Transport-Security` caso contrário.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**

## Error Handling

- **Rota sem `data.seo`:** `noindex` (Propriedade 2). Nenhuma exceção.
- **Rota desconhecida:** `Pagina_404` com `noindex`. O status HTTP continua 200 (soft 404, limitação registrada em D6).
- **Host ausente ou malformado no Spring:** tratado como não produção (mais seguro: `noindex`).
- **Proxy que reescreve o Host:** a produção ficaria `noindex` por engano. A verificação com `curl -H "Host: ..."` e a nota da premissa cobrem o risco; o ajuste é trocar a variável do `map`.
- **JSON-LD inválido:** o teste de `JSON.parse` falha o build de CI antes de publicar.
- **Falha do Lighthouse por certificado:** executar com `NODE_OPTIONS=--use-system-ca`; se ainda falhar, registrar em evidência como limitação de ambiente e não como aprovação.

## Testing Strategy

PBT se aplica à lógica pura (`montarMetaSeo`, `caminhoCanonico`, `gerarSitemap`, tabela `ROTAS_SEO`, `PoliticaSeoHost`, geração e conferência de robots). Não se aplica a nginx, Lighthouse e renderização, que usam testes de exemplo e de integração.

- **Biblioteca de propriedades:** `fast-check` no frontend (runner Vitest já presente no projeto) e `jqwik` no backend, se o projeto ainda não tiver biblioteca equivalente (conferir `pom.xml`; se não houver e o usuário preferir não adicionar dependência, usar `@ParameterizedTest` com geração por `Random` de semente fixa, registrando o motivo). Nenhuma implementação própria de PBT.
- **Iterações:** mínimo de 100 por propriedade. Cada propriedade é um único teste, com o comentário `Feature: nexo-seo-publico, Property N: <texto>`.
- **Testes de exemplo:** sitemap e robots versionados (XML válido, regras presentes), `index.html` (title, description, canonical, og:image existente, JSON-LD com campos obrigatórios), `h1` único em cada modo do `Login`, `Pagina_404` (com e sem sessão), links entre `/login` e `/esqueci-senha`, ausência de `http://` no código.
- **Integração (nginx):** subir o `nginx` do `docker/frontend` (ou a imagem), e conferir por `curl -I -H "Host: X"`: produção com HSTS e sem `X-Robots-Tag`, `127.0.0.1`, IP e domínio de teste com `X-Robots-Tag` e sem HSTS, inclusive em 404 de arquivo. Se Docker não estiver disponível, validar com `nginx -t` e registrar a lacuna; o filtro do Spring cobre o equivalente com `MockMvc`.
- **Integração (Spring):** `MockMvc` com `Host` variável, confirmando os cabeçalhos e que `/api/saude` e o fallback do SPA continuam funcionando.
- **Lighthouse 12 mobile local:** `npx --yes lighthouse@12 <url> --form-factor=mobile --only-categories=seo,performance` com `NODE_OPTIONS=--use-system-ca`, em `/login` e `/esqueci-senha`. Meta: SEO ≥ 95. Core Web Vitals de campo e PageSpeed de produção são pendência humana.
- **Rolagem horizontal:** navegador headless a 390 px de largura; `document.documentElement.scrollWidth <= clientWidth` em `/login`, `/esqueci-senha` e na `Pagina_404`.
- **Suíte do projeto:** `npm run test:ci` e `npm run build` em `nexo`; `mvnw test` em `backend` porque o filtro é código de backend.
