# Requirements Document

## Introduction

Esta spec cobre o SEO técnico do site público `https://www.nexo-gestao-escolar.com.br` (Bloco C, itens SEO-1 a SEO-8, da fonte `.kiro/specs/_fonte/specs-animacao-nexo-2026-12-09.md`). O alvo é o domínio de produção, não o demo da EC2 (HTTP num IP), que não deve ser indexado.

O site público é o próprio app Angular. Não existe landing separada no repositório. A raiz `/` redireciona no cliente para `/login`. Por isso a superfície pública indexável é pequena: `/login` e `/esqueci-senha`. Conteúdo de landing, estratégia de palavras-chave e backlinks estão fora do escopo (decisão de conteúdo do usuário).

### Diagnóstico (estado do código na branch `31`, conferido antes desta spec)

1. **Páginas públicas de fato.** `nexo/src/app/app.routes.ts` declara como públicas (com `visitanteGuard`, sem login) `/login`, `/esqueci-senha` e `/redefinir-senha`. As duas últimas reutilizam o componente `Login` com `data.modo`. A rota `''` faz `redirectTo: '/login'`. Todas as demais rotas usam `authGuard`. Não há landing: nenhuma pasta, rota ou HTML público além do `index.html` do SPA.
2. **robots.txt atual.** Fica em `nexo/public/robots.txt`. Lista 25 linhas `Disallow` com nomes internos (`/h2-console/`, `/api/`, `/ws/`, `/diretor-dashboards`, `/evasao`, `/monitoramento`, `/menu-diretor` e outros). O arquivo anuncia a estrutura interna e exige manutenção a cada rota nova. O `Sitemap:` aponta para o domínio sem `www`.
3. **sitemap.xml atual.** Em `nexo/public/sitemap.xml`. Lista `/` e `/login` no domínio sem `www`. `/` redireciona para `/login` e não deve constar. `/esqueci-senha` não consta.
4. **Meta tags do `index.html`.** Existem `title`, `description`, `canonical` (para `/`, domínio sem `www`), Open Graph e Twitter Card. `og:image` e `twitter:image` apontam para `/assets/imagensProjeto/og-capa.png`. Esse arquivo **não existe** no repositório (busca em todo o repositório retornou 0 resultados; o próprio HTML tem um `TODO` admitindo isso). Não há `robots` meta, JSON-LD nem `Meta`/`Title` do Angular nas telas de rota (apenas um título estático). O `login.html` tem `h1` por modo (Entrar, Esqueci minha senha, Nova senha), em blocos que a spec valida como mutuamente exclusivos, e logo SVG com `alt`, `width` e `height`.
5. **Servimento.** Há dois caminhos. (a) Três containers: `docker/frontend/nginx.conf` serve o build, faz proxy de `/api/` e `/ws/`, tem gzip, cache imutável para bundles com hash, `no-cache` para `index.html` e 404 honesto para arquivo inexistente. (b) Monolito (`Dockerfile` da raiz, usado no Render): o Angular vai para `resources/static` do Spring e `WebConfig` devolve `index.html` para qualquer rota sem extensão.
6. **Cabeçalhos.** `docker/frontend/security-headers.conf` define CSP, `X-Content-Type-Options`, `X-Frame-Options` e `Referrer-Policy`. Não há `Strict-Transport-Security` nem `X-Robots-Tag` no nginx nem no Spring (`SecurityConfig`). Não há `http://` de recurso no frontend (busca em `nexo/src` e `nexo/public`, exceto namespaces e localhost, retornou 0).
7. **Rota desconhecida.** `{ path: '**', redirectTo: '/login' }`: não existe página 404 própria. O servidor responde 200 com `index.html` para qualquer rota sem extensão (soft 404).
8. **Demo da EC2.** Servido por HTTP num IP, com o mesmo `index.html` e `robots.txt` do build. Nada impede a indexação dele hoje.
9. **Documentação.** `DOCUMENTACAO-PROJETO-APLICADO.md` existe na raiz e não menciona SEO.

### Decisões

- **D1. Domínio canônico:** `https://www.nexo-gestao-escolar.com.br`. Todos os canonical, `og:url`, sitemap e `Sitemap:` do robots usam `www`. O redirecionamento 301 do domínio sem `www` para `www` é configuração de DNS/hospedagem e fica como pendência humana.
- **D2. Páginas indexáveis:** `/login` e `/esqueci-senha`, cada uma com title, description e canonical próprios. `/redefinir-senha` recebe `noindex` (a URL depende de token). A raiz `/` não entra no sitemap porque redireciona.
- **D3. Rotas do app (atrás de login), rota 404 e `/redefinir-senha`:** `noindex, nofollow` via meta `robots` aplicada pelo `Servico_Seo`. Rota sem configuração de SEO recebe `noindex` por padrão, de modo que uma rota nova nunca é indexada por esquecimento.
- **D4. robots.txt genérico:** `Disallow: /` com `Allow` apenas para as páginas públicas e para os recursos estáticos que o Google precisa para renderizar. O arquivo não cita `/h2-console/`, `/api/`, `/ws/` nem nome de rota interna. O raciocínio: `Disallow: /` cobre `/api/`, `/ws/`, `/h2-console/` e qualquer rota atual ou futura do app sem anunciá-las, e o `noindex` por meta e por cabeçalho funciona como segunda camada para quem ignora o robots.
- **D5. `og:image`:** não há imagem 1200x630 no repositório e a spec não cria arte. Decisão: remover as referências a `og-capa.png` e usar a imagem existente `assets/imagensProjeto/logo-nexo-v2-mark-512.png` (512x512), com `twitter:card` igual a `summary` e `og:image:width`/`height` iguais a 512. Uma capa 1200x630 fica como pendência humana (decisão de arte).
- **D6. Página 404:** a rota `**` passa a renderizar uma página 404 própria (com `noindex`), com link de volta ao login. O status HTTP continua 200 porque o servidor não conhece as rotas do SPA. Responder 404 real exigiria listar as rotas no nginx e no Spring, o que duplica o roteamento e anuncia rotas internas. O `noindex` neutraliza o soft 404. A limitação fica registrada.
- **D7. Demo da EC2 e hosts não oficiais:** o nginx envia `X-Robots-Tag: noindex, nofollow` em toda resposta cujo `Host` não seja o domínio de produção (`www.nexo-gestao-escolar.com.br` ou `nexo-gestao-escolar.com.br`). O monolito do Spring ganha o mesmo comportamento por filtro configurável. Em produção o cabeçalho não é enviado.
- **D8. HSTS:** `Strict-Transport-Security` só é enviado quando o `Host` é o de produção, com `max-age=31536000` e sem `includeSubDomains` nem `preload` (esses dois ficam como decisão humana por serem difíceis de reverter).

### Pendências humanas (não testáveis aqui, sem pedir credenciais)

- Enviar o sitemap no Google Search Console.
- Rodar o PageSpeed Insights contra a produção.
- Rodar o teste de resultados ricos do Google contra a produção.
- Configurar o redirecionamento do domínio sem `www` para `www` (DNS ou hospedagem).
- Decidir e produzir a capa 1200x630 e o conteúdo de landing (fora do escopo).

## Glossary

- **Site_Publico**: conjunto de páginas acessíveis sem login: `/login` e `/esqueci-senha` (indexáveis) e `/redefinir-senha` (não indexável).
- **Rota_Privada**: qualquer rota do app protegida por `authGuard`.
- **Dominio_Producao**: `www.nexo-gestao-escolar.com.br`, com a variante sem `www` aceita como produção para fins de cabeçalho.
- **Servico_Seo**: serviço Angular que aplica title, description, canonical, `robots` meta e Open Graph conforme a rota ativa.
- **Config_Seo**: objeto em `data.seo` de cada rota com `title`, `description` e `indexavel`.
- **Pagina_404**: componente exibido pela rota `**`.
- **Servidor_Frontend**: nginx da pasta `docker/frontend`.
- **Servidor_Monolito**: aplicação Spring Boot que serve o Angular embutido.
- **Demo_EC2**: instância de demonstração servida por HTTP num endereço IP.
- **Verificador_Seo**: script de teste que valida sitemap, robots, JSON-LD, metas e cabeçalhos.
- **Pasta_Evidencias**: `C:\Users\olafe\Documents\nexo-31-evidencias\seo\`.

## Requirements

### Requirement 1: SEO-1 - Sitemap e robots
**User Story:** Como mantenedor do site, quero um sitemap só com URLs públicas e um robots.txt genérico, para que buscadores indexem apenas o que é público sem eu anunciar rotas internas.

#### Acceptance Criteria

1. THE Site_Publico SHALL publicar `/sitemap.xml` como XML válido do esquema `http://www.sitemaps.org/schemas/sitemap/0.9`.
2. THE sitemap SHALL conter exatamente as URLs `https://www.nexo-gestao-escolar.com.br/login` e `https://www.nexo-gestao-escolar.com.br/esqueci-senha`.
3. THE sitemap SHALL usar apenas URLs absolutas com `https` e host igual ao Dominio_Producao com `www`.
4. THE sitemap SHALL omitir `/`, `/redefinir-senha` e toda Rota_Privada.
5. THE Site_Publico SHALL publicar `/robots.txt` com `User-agent: *`, `Disallow: /`, `Allow` para `/login`, `/esqueci-senha` e `Allow` para os recursos estáticos de renderização (`/*.js$`, `/*.css$`, `/assets/`, `/fonts/`, `/media/`).
6. THE robots.txt SHALL declarar `Sitemap: https://www.nexo-gestao-escolar.com.br/sitemap.xml`.
7. THE robots.txt SHALL omitir os textos `/h2-console`, `/api`, `/ws` e qualquer nome de rota de Rota_Privada.
8. IF uma rota é adicionada ou removida de Rota_Privada, THEN THE robots.txt SHALL permanecer sem alteração.

### Requirement 2: SEO-2 - Indexação e canonical por rota
**User Story:** Como mantenedor do site, quero que cada página pública diga ao buscador qual é a sua URL canônica e que o app atrás de login nunca seja indexado, para evitar páginas vazias e duplicadas no índice.

#### Acceptance Criteria

1. WHEN uma rota com `data.seo.indexavel` igual a `true` é ativada, THE Servico_Seo SHALL definir `<link rel="canonical">` com a URL absoluta `https://www.nexo-gestao-escolar.com.br` mais o caminho da própria rota, sem query string nem fragmento.
2. WHEN uma rota com `data.seo.indexavel` igual a `true` é ativada, THE Servico_Seo SHALL definir `<meta name="robots" content="index, follow">`.
3. WHEN uma Rota_Privada, `/redefinir-senha` ou a Pagina_404 é ativada, THE Servico_Seo SHALL definir `<meta name="robots" content="noindex, nofollow">` e remover o `<link rel="canonical">`.
4. WHEN uma rota sem `data.seo` é ativada, THE Servico_Seo SHALL aplicar `noindex, nofollow`.
5. WHEN a navegação passa de uma rota para outra, THE Servico_Seo SHALL substituir os valores anteriores sem duplicar nenhuma tag.
6. THE `index.html` SHALL conter `<link rel="canonical" href="https://www.nexo-gestao-escolar.com.br/login">` como valor inicial para clientes sem JavaScript.
7. THE Verificador_Seo SHALL falhar IF alguma página de Site_Publico indexável apresentar `noindex` em meta ou em cabeçalho no Dominio_Producao.

### Requirement 3: SEO-3 - Title, description e títulos de página
**User Story:** Como visitante vindo do buscador, quero um título e uma descrição claros e diferentes em cada página, para entender o que vou abrir.

#### Acceptance Criteria

1. WHEN uma rota pública é ativada, THE Servico_Seo SHALL definir o `<title>` da Config_Seo da rota, com no máximo 60 caracteres.
2. WHEN uma rota pública é ativada, THE Servico_Seo SHALL definir `<meta name="description">` da Config_Seo da rota, com entre 70 e 160 caracteres.
3. THE Config_Seo SHALL ter title único e description única entre todas as rotas do Site_Publico.
4. THE Site_Publico SHALL exibir exatamente um elemento `h1` visível por página em cada modo do componente `Login`.
5. WHERE uma página do Site_Publico usa `h2` ou `h3`, THE página SHALL manter a ordem hierárquica sem pular níveis.
6. THE `index.html` SHALL conter `<title>` com no máximo 60 caracteres e `<meta name="description">` com no máximo 160 caracteres.
7. WHEN uma rota é ativada, THE Servico_Seo SHALL atualizar `og:title`, `og:description`, `og:url`, `twitter:title` e `twitter:description` com os mesmos valores de title, description e canonical.

### Requirement 4: SEO-4 - Imagens e Open Graph
**User Story:** Como visitante em rede móvel, quero imagens leves e com dimensões declaradas, para que a página não salte enquanto carrega, e como quem compartilha o link, quero um preview que funcione.

#### Acceptance Criteria

1. THE `index.html` SHALL omitir qualquer referência a `og-capa.png`.
2. THE `index.html` SHALL usar `https://www.nexo-gestao-escolar.com.br/assets/imagensProjeto/logo-nexo-v2-mark-512.png` em `og:image` e `twitter:image`, com `og:image:width` e `og:image:height` iguais a 512 e `twitter:card` igual a `summary`.
3. THE arquivo apontado por `og:image` SHALL existir no repositório.
4. THE Site_Publico SHALL declarar `width`, `height` e `alt` descritivo em cada `<img>` visível das páginas públicas.
5. WHERE uma imagem raster das páginas públicas é exibida, THE imagem SHALL usar o formato WebP.
6. WHERE uma imagem das páginas públicas fica abaixo da dobra, THE imagem SHALL usar `loading="lazy"`.
7. WHEN uma página pública termina de carregar em 390 px de largura, THE página SHALL apresentar CLS menor ou igual a 0,1 no Lighthouse local.

### Requirement 5: SEO-5 - Dados estruturados JSON-LD
**User Story:** Como mantenedor do site, quero dados estruturados válidos no `index.html`, para que o buscador identifique a organização e o software.

#### Acceptance Criteria

1. THE `index.html` SHALL conter um bloco `<script type="application/ld+json">` com JSON válido.
2. THE JSON-LD SHALL conter um nó `Organization` com `@context` igual a `https://schema.org`, `name` igual a `Nexo`, `url` igual a `https://www.nexo-gestao-escolar.com.br/` e `logo` absoluto apontando para um arquivo existente.
3. THE JSON-LD SHALL conter um nó `SoftwareApplication` com `name`, `applicationCategory` igual a `EducationalApplication`, `operatingSystem`, `url` e `inLanguage` igual a `pt-BR`.
4. THE JSON-LD SHALL omitir `offers`, `aggregateRating`, `review` e qualquer dado que não exista no produto.
5. THE Content-Security-Policy do Servidor_Frontend SHALL permitir o bloco JSON-LD sem liberar `unsafe-inline` em `script-src`.

### Requirement 6: SEO-6 - Links internos e página 404
**User Story:** Como visitante que digita uma URL errada, quero uma página 404 clara com saída para o login, para não ser jogado numa tela sem explicação.

#### Acceptance Criteria

1. WHEN uma rota inexistente é acessada, THE aplicação SHALL exibir a Pagina_404 com `h1` "Página não encontrada" e um link para `/login`.
2. WHILE existe sessão ativa, THE Pagina_404 SHALL oferecer link para o painel do perfil em vez do login.
3. THE Pagina_404 SHALL aplicar `noindex, nofollow` e title "Página não encontrada | Nexo".
4. THE Site_Publico SHALL conter links de `/login` para `/esqueci-senha` e de `/esqueci-senha` para `/login`.
5. THE Verificador_Seo SHALL falhar IF algum link interno das páginas públicas resolver para a Pagina_404.
6. IF um arquivo com extensão não existe, THEN THE Servidor_Frontend e THE Servidor_Monolito SHALL responder 404 (comportamento já existente, preservado).

### Requirement 7: SEO-7 - Desempenho, cache e rolagem horizontal
**User Story:** Como visitante em celular, quero que o site carregue rápido e sem rolagem lateral.

#### Acceptance Criteria

1. THE Servidor_Frontend SHALL manter gzip ativo para `text/css`, `application/javascript`, `application/json` e `image/svg+xml`.
2. THE Servidor_Frontend SHALL manter `Cache-Control: public, max-age=31536000, immutable` para bundles com hash e `no-cache` para `index.html`.
3. WHEN o Verificador_Seo mede `/login` e `/esqueci-senha` a 390 px de largura, THE página SHALL ter `scrollWidth` do documento menor ou igual a `clientWidth`.
4. WHEN o Lighthouse 12 roda em modo mobile contra o build local, THE categoria SEO SHALL ter nota maior ou igual a 95 em `/login` e em `/esqueci-senha`.
5. WHEN o Lighthouse 12 roda em modo mobile contra o build local, THE relatório SHALL registrar LCP, CLS e TBT em `Pasta_Evidencias` como referência local, sem exigir verde de Core Web Vitals de campo (dado de produção é pendência humana).

### Requirement 8: SEO-8 - HTTPS, URLs limpas e demo fora do índice
**User Story:** Como mantenedor do site, quero produção só em HTTPS e o demo da EC2 fora do Google, para que o índice contenha apenas o site oficial.

#### Acceptance Criteria

1. WHEN o Host da requisição é o Dominio_Producao, THE Servidor_Frontend SHALL enviar `Strict-Transport-Security: max-age=31536000`.
2. WHEN o Host da requisição não é o Dominio_Producao, THE Servidor_Frontend SHALL enviar `X-Robots-Tag: noindex, nofollow` em toda resposta, inclusive 404 e arquivos estáticos.
3. WHEN o Host da requisição é o Dominio_Producao, THE Servidor_Frontend SHALL omitir o cabeçalho `X-Robots-Tag`.
4. WHEN o Host da requisição não é o Dominio_Producao, THE Servidor_Frontend SHALL omitir o cabeçalho `Strict-Transport-Security`.
5. WHERE o Servidor_Monolito é usado, THE Servidor_Monolito SHALL aplicar as mesmas regras de `X-Robots-Tag` e `Strict-Transport-Security` por Host, com a lista de hosts de produção configurável por propriedade.
6. THE código-fonte do frontend SHALL omitir recursos carregados por `http://` (conteúdo misto).
7. THE URLs do Site_Publico SHALL ser limpas: sem extensão, sem query string e sem barra final.
8. THE documentação SHALL registrar as pendências humanas: envio do sitemap ao Search Console, PageSpeed Insights de produção, teste de resultados ricos, redirecionamento sem `www` para `www`.

### Requirement 9: Qualidade, evidências e documentação

**User Story:** Como mantenedor, quero que a entrega seja verificável e documentada, para auditar o que foi feito.

#### Acceptance Criteria

1. THE entrega SHALL passar em `npm run test:ci` e `npm run build` na pasta `nexo`.
2. IF o backend for alterado, THEN THE entrega SHALL passar em `mvnw test` na pasta `backend`.
3. THE Verificador_Seo SHALL gravar as evidências em `Pasta_Evidencias`: saída dos testes, validação do sitemap e do robots, JSON-LD, metas por rota, cabeçalhos por Host, relatórios Lighthouse e medição de rolagem horizontal a 390 px.
4. THE `DOCUMENTACAO-PROJETO-APLICADO.md` SHALL ganhar uma seção de SEO com o diagnóstico, as decisões D1 a D8, a limitação do soft 404 e as pendências humanas.
5. THE entrega SHALL terminar em um commit na branch `31` com mensagem iniciada por `FEAT:` e escrita em português.
