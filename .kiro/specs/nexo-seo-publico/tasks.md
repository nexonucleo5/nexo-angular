# Implementation Plan: SEO técnico do site público (nexo-seo-publico)

## Overview

Implementa o Bloco C (SEO-1 a SEO-8) na ordem da fonte. O frontend é Angular 21 em `nexo/`, o nginx fica em `docker/frontend/` e o monolito Spring em `backend/`. Cada tarefa pede evidência em `C:\Users\olafe\Documents\nexo-31-evidencias\seo\`. Itens que exigem conta ou produção (Search Console, PageSpeed de produção, resultados ricos, redirecionamento sem `www`) não são testados e ficam como pendência humana na documentação. Trabalhar na branch `31`.

## Tasks

- [x] 1. SEO-1: Sitemap e robots
  - [x] 1.1 Criar a tabela de SEO e as funções puras
    - Criar `nexo/src/app/core/seo/seo.config.ts` com `DOMINIO_CANONICO`, `IMAGEM_OG` e `ROTAS_SEO` (login, esqueci-senha, redefinir-senha, nao-encontrada) com title (≤ 60) e description (70 a 160) únicos
    - Criar `nexo/src/app/core/seo/seo.ts` com `montarMetaSeo`, `caminhoCanonico` e `gerarSitemap`
    - _Requirements: 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3_

  - [x] 1.2 Reescrever `nexo/public/sitemap.xml` e `nexo/public/robots.txt`
    - Sitemap só com `/login` e `/esqueci-senha` no domínio `www`, gerado a partir de `ROTAS_SEO` (sem `priority`, `changefreq` ou `lastmod`)
    - Robots com `Disallow: /`, `Allow` das públicas e dos recursos estáticos, e `Sitemap:` do domínio `www`; sem `/h2-console`, `/api`, `/ws` nem nomes de rotas internas
    - Remover o comentário antigo que cita as rotas internas
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_

  - [x]* 1.3 Escrever teste de propriedade do sitemap
    - **Property 5: Sitemap igual às rotas indexáveis**
    - **Validates: Requirements 1.2, 1.3, 1.4**

  - [x]* 1.4 Escrever teste de propriedade do robots
    - **Property 6: Robots não revela rotas privadas**
    - Extrair as rotas com `authGuard` de `app.routes.ts` e conferir que nenhum nome aparece no `robots.txt`
    - **Validates: Requirements 1.7, 1.8**

  - [x]* 1.5 Escrever testes de exemplo de sitemap e robots
    - XML bem formado e esquema correto, regras `Allow`/`Disallow` presentes, linha `Sitemap:` correta
    - _Requirements: 1.1, 1.5, 1.6_

- [x] 2. SEO-2: Indexação e canonical por rota
  - [x] 2.1 Implementar `SeoService` e ligar às rotas
    - Criar `nexo/src/app/core/seo/seo.service.ts` aplicando title, description, `robots`, canonical (um único `link`), `og:*` e `twitter:*` em cada `NavigationEnd`, com `Meta.updateTag`
    - Iniciar o serviço em `app.config.ts` com `provideAppInitializer`
    - Adicionar `data.seo` às rotas `login`, `esqueci-senha` e `redefinir-senha` em `app.routes.ts` mantendo `data.modo`
    - Rotas sem `data.seo` ficam `noindex, nofollow`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.7_

  - [x] 2.2 Ajustar canonical e `og:url` iniciais do `index.html`
    - Canonical e `og:url` apontando para `https://www.nexo-gestao-escolar.com.br/login`
    - _Requirements: 2.6_

  - [x]* 2.3 Escrever testes de propriedade de `montarMetaSeo`
    - **Property 1: Meta de rota indexável**
    - **Property 2: Noindex por padrão**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 3.7**

  - [x]* 2.4 Escrever teste de propriedade da navegação
    - **Property 3: Navegação não duplica tags**
    - **Validates: Requirements 2.5**

- [x] 3. SEO-3: Title, description e títulos de página
  - [x] 3.1 Ajustar `index.html` e conferir `h1` do `Login`
    - `title` do `index.html` com ≤ 60 caracteres e description ≤ 160
    - Conferir que cada modo do `Login` (entrar, esqueci, redefinir) renderiza exatamente um `h1` e sem salto de nível em `h2`/`h3`; corrigir `login.html` se houver duplicidade
    - _Requirements: 3.4, 3.5, 3.6_

  - [x]* 3.2 Escrever teste de propriedade da tabela de SEO
    - **Property 4: Limites e unicidade da tabela de SEO**
    - **Validates: Requirements 3.1, 3.2, 3.3**

  - [x]* 3.3 Escrever testes de exemplo de `h1` e `index.html`
    - Um `h1` por modo do `Login`; limites de title e description do `index.html`
    - _Requirements: 3.4, 3.5, 3.6_

- [x] 4. SEO-4: Imagens e Open Graph
  - [x] 4.1 Corrigir Open Graph e conferir imagens públicas
    - Remover o `TODO` e as referências a `og-capa.png`; usar `IMAGEM_OG` com 512x512 e `twitter:card` igual a `summary`
    - Conferir `width`, `height` e `alt` das `<img>` de `/login` e `/esqueci-senha` e `loading="lazy"` para o que ficar abaixo da dobra; se existir raster nas páginas públicas, converter para WebP
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [x]* 4.2 Escrever testes de exemplo de Open Graph e imagens
    - `og:image` aponta para arquivo existente no repositório e nenhum arquivo cita `og-capa`
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 5. SEO-5: Dados estruturados JSON-LD
  - [x] 5.1 Adicionar JSON-LD ao `index.html`
    - Bloco `application/ld+json` com `@graph` contendo `Organization` (name, url, logo existente) e `SoftwareApplication` (name, applicationCategory `EducationalApplication`, operatingSystem, url, inLanguage `pt-BR`), sem `offers`, `aggregateRating` nem `review`
    - Confirmar no build servido que a CSP não gera erro no console
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x]* 5.2 Escrever teste de exemplo do JSON-LD
    - `JSON.parse` do bloco e conferência dos campos obrigatórios de cada nó
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 6. SEO-6: Links internos e página 404
  - [x] 6.1 Criar `Pagina_404` e trocar a rota `**`
    - Criar `nexo/src/app/nao-encontrada/` (componente standalone) com `h1` "Página não encontrada", link para `/login` sem sessão e para o painel do perfil com sessão, usando os tokens de estilo existentes
    - Trocar `{ path: '**', redirectTo: '/login' }` por `loadComponent` com `data.seo = ROTAS_SEO['nao-encontrada']`
    - Garantir links `/login` ↔ `/esqueci-senha`
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x]* 6.2 Escrever testes de exemplo da `Pagina_404`
    - Sem sessão e com sessão, `noindex`, title e link de saída; nenhum link das páginas públicas resolve para a 404
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 7. SEO-7: Desempenho, cache e rolagem horizontal
  - [x] 7.1 Criar o Verificador e medir localmente
    - Criar `nexo/scripts/verificar-seo.mjs` (sem dependência nova) para validar sitemap, robots, `index.html`, JSON-LD, mixed content e gravar saída em `C:\Users\olafe\Documents\nexo-31-evidencias\seo\`
    - Servir o build local e rodar `npx --yes lighthouse@12` mobile com `NODE_OPTIONS=--use-system-ca` em `/login` e `/esqueci-senha` (SEO ≥ 95; registrar LCP, CLS e TBT)
    - Medir `scrollWidth <= clientWidth` a 390 px em `/login`, `/esqueci-senha` e na 404
    - Conferir que gzip e cache imutável do `nginx.conf` continuam intactos
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 4.7_

- [x] 8. SEO-8: HTTPS, URLs limpas e demo fora do índice
  - [x] 8.1 Configurar cabeçalhos por Host no nginx
    - Adicionar os três `map` ao `docker/frontend/nginx.conf` e as duas linhas `add_header` ao `security-headers.conf`
    - Testar com `nginx -t` e `curl -I -H "Host: ..."` (produção, `localhost`, IP, domínio de teste, 404 de arquivo); se Docker não estiver disponível, registrar a lacuna na evidência
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [x] 8.2 Aplicar a mesma política no monolito Spring
    - Criar `PoliticaSeoHost` e `CabecalhosSeoFilter` em `backend/src/main/java/com/nexo/config/` com a propriedade `nexo.seo.hosts-producao`
    - _Requirements: 8.5_

  - [x]* 8.3 Escrever teste de propriedade da política por Host
    - **Property 7: Política de cabeçalhos por Host**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**

  - [x]* 8.4 Escrever testes de integração do filtro
    - `MockMvc` com `Host` de produção e de demo; `/api/saude` e o fallback do SPA continuam respondendo
    - _Requirements: 8.2, 8.3, 8.5_

  - [x] 8.5 Verificar HTTPS e URLs limpas no código
    - Busca por `http://` em `nexo/src` e `nexo/public` (exceto namespaces e localhost) e conferência de URLs sem extensão, query ou barra final no sitemap
    - _Requirements: 8.6, 8.7_

- [x] 9. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Documentação, verificação final e commit
  - [x] 10.1 Atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`
    - Seção de SEO com diagnóstico, decisões D1 a D8, limitação do soft 404, premissa de `Host` no proxy e pendências humanas (Search Console, PageSpeed de produção, resultados ricos, redirecionamento sem `www`, capa 1200x630)
    - _Requirements: 8.8, 9.4_

  - [x] 10.2 Rodar testes, build e verificação
    - `npm run test:ci` e `npm run build` em `nexo`; `mvnw test` em `backend`
    - Rodar o Verificador e salvar as evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\seo\` (testes, sitemap, robots, JSON-LD, metas, cabeçalhos por Host, Lighthouse, rolagem a 390 px)
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 10.3 Commitar na branch `31`
    - Conferir `git branch --show-current` igual a `31`, adicionar os arquivos por nome e commitar com mensagem `FEAT: SEO técnico do site público (robots, sitemap, canonical, JSON-LD, 404 e cabeçalhos por host)`
    - _Requirements: 9.5_

- [x] 11. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tarefas com `*` são opcionais (testes) e podem ser puladas num MVP, mas a tarefa 10.2 exige a suíte do projeto verde.
- Cada tarefa cita os requisitos que cobre; as propriedades vêm de `design.md`.
- O que exige conta ou produção não é testado e não pede credenciais: fica documentado como pendência humana.
- Conteúdo de landing, palavras-chave, backlinks e arte da capa 1200x630 estão fora do escopo.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "8.2"] },
    { "id": 2, "tasks": ["2.2", "3.1", "6.1", "8.1", "1.3", "1.4", "1.5", "2.3", "3.2", "8.3", "8.4"] },
    { "id": 3, "tasks": ["4.1", "2.4", "3.3", "6.2"] },
    { "id": 4, "tasks": ["5.1", "4.2"] },
    { "id": 5, "tasks": ["5.2", "7.1", "8.5"] },
    { "id": 6, "tasks": ["10.1"] },
    { "id": 7, "tasks": ["10.2"] },
    { "id": 8, "tasks": ["10.3"] }
  ]
}
```
