# Implementation Plan: nexo-seguranca-upload

## Overview

Implementa SEG-1 a SEG-7 em ordem, no repositório de referência `C:\nexo-angular-31` (branch `31`). Cria o pacote `com.nexo.upload` no backend, integra foto de perfil e anexos do chat, e ajusta o frontend e o nginx. Cada SEG traz seus próprios testes automatizados. Arquivos maliciosos existem só dentro de testes, gerados em memória, nunca contra produção.

Convenções válidas para todas as tarefas:

- Backend em `backend/` (Java 21, JDK local 25); frontend em `nexo/` (Angular 21 sem zone.js, estado em signals).
- Ambiente de build do backend: `JAVA_HOME=C:\Users\olafe\.jdks\openjdk-25.0.2` e `MAVEN_OPTS=-Djavax.net.ssl.trustStoreType=Windows-ROOT`; comando `mvnw.cmd test` em `backend/`.
- Frontend: `npm run test:ci` e `npm run build` em `nexo/`.
- Testes de propriedade usam jqwik, com mínimo de 100 iterações (`@Property(tries = 100)`) e comentário `Feature: nexo-seguranca-upload, Property N: <título>`.
- Não alterar código fora do escopo de cada tarefa. Não pedir nem expor segredo ou chave.
- Os testes desta spec NÃO são opcionais: fazem parte do requisito não funcional 8.1 e por isso nenhuma sub-tarefa leva o sufixo `*`.
- Ao final de cada SEG, `mvnw.cmd test` deve estar verde antes de passar para o próximo.

## Tasks

- [x] 1. SEG-1: SVG não executa código
  - [x] 1.1 Criar a base do pacote `com.nexo.upload` e as dependências
    - Adicionar ao `backend/pom.xml` `com.twelvemonkeys.imageio:imageio-webp` (escopo compile) e `net.jqwik:jqwik` (escopo test), conferindo no Maven Central a versão estável mais recente compatível com o JUnit Platform do Spring Boot 3.5.16; se a jqwik conflitar, usar `@ParameterizedTest` com gerador de semente fixa e registrar a troca na documentação
    - Criar `TipoReal`, `Politica`, `ArquivoValidado`, `DetectorDeTipo` (JPEG, PNG, WebP, `pareceMarkup`, `ehExecutavel`) e `ValidadorUpload.validar` que aceita só JPEG, PNG e WebP e rejeita SVG, GIF e markup com `ApiException.badRequest`
    - Adicionar `ApiException.payloadTooLarge(String)` (413) e a propriedade `nexo.upload.*` com valores padrão em `application.yml`
    - _Requirements: 1.1, 1.2, 2.1, 2.2, 8.9_
  - [x] 1.2 Criar o helper de testes `ArquivosMaliciososDeTeste`
    - Em `backend/src/test/java/com/nexo/upload/`, gerar em memória: SVG com script (com e sem BOM), executável com nome `.jpg`, JPEG poliglota (JPEG de 8x8 + `<script>`), zip bomb aninhada (5 níveis, poucos KB), PNG de 20.000 x 20.000 px escrito em streaming sem `BufferedImage`, JPEG com EXIF e GPS montado à mão, HTML nomeado `.pdf`
    - Gerar também imagens válidas mínimas (JPEG, PNG, WebP quando o plugin permitir), PDF mínimo válido e áudio mínimo (WebM, Ogg, WAV) para os testes existentes
    - Nenhum arquivo binário é versionado
    - _Requirements: 8.1, 8.2, 8.3_
  - [x] 1.3 Escrever property tests do validador (SVG e allowlist)
    - **Property 1: Tipo decidido só pelos bytes**
    - **Property 2: Formatos ativos e compactados são sempre rejeitados** (neste ponto cobre markup, GIF, BMP, TIFF e executáveis; a assinatura de compactados é completada na SEG-3)
    - **Validates: Requirements 1.1, 1.2, 1.5, 2.1, 2.2, 2.3, 2.4**
  - [x] 1.4 Ajustar o frontend: GIF deixa de ser imagem
    - Em `nexo/src/app/chat/chat.ts`, `ehImagem` aceita só `image/png`, `image/jpeg` e `image/webp`
    - Em `chat.html`, restringir `accept` do seletor a `.jpg,.jpeg,.png,.webp,.pdf,audio/*` e mostrar ajuda com formatos e limite de 5 MB
    - Teste unitário em `chat.spec.ts`: JPEG, PNG e WebP são imagem; GIF e SVG não são
    - _Requirements: 1.4_

- [x] 2. SEG-2: Validar o conteúdo real, nome aleatório e só o servidor decide o tipo
  - [x] 2.1 Completar detector e nomes
    - Em `DetectorDeTipo`, adicionar assinaturas de áudio (WebM, Ogg, MP3, MP4/M4A, WAV, AAC) e a regra `RIFF` + tamanho coerente para WebP
    - Criar `NomeDeArquivo.sanitizar` (sem caminho, controle e aspas; até 200 caracteres; extensão do `TipoReal`) e `NomeDeArquivo.novaChave` (UUID hexadecimal de 32 caracteres)
    - _Requirements: 2.1, 2.5, 2.6_
  - [x] 2.2 Integrar o validador na foto de perfil e no chat
    - `UsuariosController.enviarFoto`: usar `ValidadorUpload.validar(..., FOTO_PERFIL)` e remover `detectarTipoImagem`; gravar o tipo real
    - `ChatService.salvarComAnexos`: validar todos os arquivos com `ANEXO_CHAT` antes de gravar a mensagem; gravar `tipoConteudo` real e nome sanitizado; deixar de usar `tipoSeguro` e o tipo declarado
    - Registrar log `WARN` por rejeição (usuário, motivo, tipo detectado, nome sem CR/LF)
    - _Requirements: 2.2, 2.3, 2.5, 2.6, 2.7, 2.8, 8.7_
  - [x] 2.3 Atualizar e ampliar os testes de integração
    - Em `ChatAnexosTest` e `FotoPerfilTest`, trocar os conteúdos de texto simples por PDF, PNG e áudio válidos do helper da tarefa 1.2
    - Novos casos: executável `.jpg` recusado na foto e no chat; nomes gravados diferentes do enviado e chave de 32 caracteres hexadecimais; anexo e foto com tipo declarado falso gravam o tipo real; SVG nunca gravado (contagem de linhas inalterada)
    - _Requirements: 1.5, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_
  - [x] 2.4 Escrever property tests de nome e chave
    - **Property 4: Nome de exibição é sempre seguro**
    - **Property 5: Chave de armazenamento é aleatória e independente do nome**
    - **Validates: Requirements 2.5, 2.6, 7.8**

- [x] 3. SEG-3: Zip bomb e arquivos compactados
  - [x] 3.1 Rejeitar compactados e extensões bloqueadas
    - Em `DetectorDeTipo.assinaturaDeCompactado`: ZIP (`PK\x03\x04`, `PK\x05\x06`, `PK\x07\x08`), RAR, 7z, GZIP, BZIP2, XZ e TAR (`ustar` no offset 257)
    - Em `ValidadorUpload`: lista de extensões bloqueadas (`svg, svgz, html, htm, xhtml, js, mjs, exe, dll, bat, cmd, sh, ps1, jar, apk, zip, rar, 7z, gz, tgz, bz2, xz, tar, docx, xlsx, pptx, gif`), olhando também extensão dupla e maiúsculas
    - A decisão nunca abre nem descompacta o arquivo
    - _Requirements: 3.1, 3.2, 3.3_
  - [x] 3.2 Escrever testes de zip bomb e compactados
    - **Property 3: Extensão bloqueada é sempre rejeitada**
    - Completar a **Property 2** com geradores de assinatura de compactados (já listada na tarefa 1.3)
    - Teste de exemplo: zip bomb aninhada do helper é rejeitada em menos de 1 segundo, sem abrir o zip, na foto e no chat (resposta 400, nada gravado)
    - Teste de integração: `.docx` e `.zip` no chat recusados com 400
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4**

- [x] 4. SEG-4: Image bomb
  - [x] 4.1 Implementar leitura de cabeçalho e limites
    - Criar `ProcessadorImagem` com `lerCabecalho` (`ImageIO.getImageReaders` + `ImageInputStream` sem cache em disco; `reader.getWidth/getHeight` sem decodificar; WebP pelo plugin) e `conferirLimites` (lado ≤ 4096 e pixels ≤ 12.000.000, em `long`)
    - `Semaphore(2)` para decodificação, com `tryAcquire` de espera curta e erro 429 com `Retry-After` quando cheio
    - Converter qualquer exceção do `ImageIO` e do plugin em `ApiException.badRequest("Não foi possível ler a imagem.")`
    - Ligar o processador ao `ValidadorUpload` para JPEG, PNG e WebP, e ler os limites de `nexo.upload.*`
    - _Requirements: 4.2, 4.3, 4.4, 4.6, 4.7_
  - [x] 4.2 Aplicar os limites de bytes e alinhar o nginx
    - Foto 2 MB e anexo 5 MB lidos de `nexo.upload.*`, antes de `getBytes`
    - `docker/frontend/nginx.conf`: `client_max_body_size 16m`
    - _Requirements: 4.1, 7.9_
  - [x] 4.3 Escrever testes de image bomb
    - **Property 6: Limite de dimensões pelo cabeçalho**
    - **Property 7: Imagem truncada ou corrompida é rejeitada de forma controlada**
    - Exemplo: PNG de 20.000 x 20.000 px do helper rejeitado com 400, sem alocar `BufferedImage` (medir memória usada antes e depois com folga de 32 MB)
    - Exemplo: três decodificações simultâneas, a terceira recebe 429 quando o semáforo está esgotado
    - Exemplo: imagem de 4096 x 4096 aceita; 4097 x 1 rejeitada
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7**

- [x] 5. SEG-5: Remover EXIF e GPS no servidor
  - [x] 5.1 Implementar o re-encode sem metadados
    - `ProcessadorImagem.reencodar`: decodifica e grava JPEG como JPEG (qualidade 0,85), PNG como PNG e WebP como PNG com alfa ou JPEG sem alfa
    - Ler a orientação EXIF (tag `0x0112`) do JPEG antes do re-encode e aplicar a rotação aos pixels
    - Se o plugin de WebP não estiver disponível (`ServiceLoader`), `DetectorDeTipo` e o validador rejeitam WebP com 400
    - Fixar `ImageIO.setUseCache(false)`
    - _Requirements: 5.1, 5.3, 5.4, 5.5_
  - [x] 5.2 Gravar somente a imagem limpa
    - `ValidadorUpload` devolve os bytes re-codificados e o `TipoReal` final; foto e anexo de imagem gravam esses bytes, o tipo final e o tamanho final
    - _Requirements: 5.1, 5.2, 5.4_
  - [x] 5.3 Escrever testes de EXIF e GPS
    - **Property 8: Re-encode remove todo metadado e preserva a imagem**
    - **Property 9: Orientação EXIF aplicada antes de descartar o EXIF**
    - Integração: JPEG com GPS enviado como foto e como anexo é gravado sem `Exif`, `GPS` e `http://ns.adobe.com/xap`
    - Integração: JPEG poliglota gravado sem `<script`
    - Exemplo: plugin de WebP desligado por propriedade de teste faz WebP ser rejeitado
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5**
  - [x] 5.4 Implementar o saneamento opcional de fotos legadas
    - `SaneamentoUploadsLegados` (`ApplicationRunner`) ativo só com `nexo.upload.sanear-legados=true`; reprocessa fotos de perfil em lotes de 20, mantém o id e registra quantas foram limpas, puladas e recusadas
    - Teste de integração com H2: foto legada com EXIF fica sem EXIF e com o mesmo id; com a propriedade desligada nada muda
    - _Requirements: 5.6_

- [x] 6. SEG-6: Não virar hospedagem grátis
  - [x] 6.1 Cota por usuário
    - `CotaUpload.cabe(usado, novo, cota)` puro; `ChatAnexoRepository.somaTamanhoPorRemetente` (join com `chat_mensagens`); índice em `chat_mensagens(remetente_id)` se faltar (conferir `ChatMensagem` e `SchemaMigracao`)
    - `ChatService.salvarComAnexos` confere a cota com o tamanho pós-processamento e responde 413 sem gravar nada
    - _Requirements: 6.3, 6.11_
  - [x] 6.2 Limites de taxa
    - Chat: manter 20 envios por minuto e acrescentar 100 por hora por usuário (`JanelaDeTentativas`)
    - Foto: 10 envios por 10 minutos por usuário em `UsuariosController.enviarFoto`
    - `GET /api/fotos/{id}`: 300 leituras por minuto por IP (`ClienteIp`), com `Retry-After`
    - _Requirements: 6.4, 6.5, 6.6_
  - [x] 6.3 Bloqueio de hotlink e cabeçalhos da foto
    - `DecisaoHotlink.bloquear(secFetchSite)` puro; `FotosController` responde 403 a `cross-site`
    - Adicionar `Cross-Origin-Resource-Policy: same-site`; trocar `cachePublic()` por `cachePrivate()`; confirmar que não há `Access-Control-Allow-Origin` (revisar `corsFilter` para `/api/fotos/*`)
    - Registrar no código, em comentário curto, que a foto é pública de propósito (`<img>` não envia `Authorization`)
    - _Requirements: 6.7, 6.8_
  - [x] 6.4 Exclusão pelo dono
    - Backend: `DELETE /api/chat/anexos/{id}` (204 ao remetente, 404 aos demais) com evento por `ChatWebSocketHandler`; confirmar que apagar a mensagem e `DELETE /api/usuarios/me/foto` já apagam os bytes
    - Frontend: `ChatService.apagarAnexo(id)`
    - _Requirements: 6.9, 6.10, 6.11, 6.12_
  - [x] 6.5 Frontend: mostrar a mensagem do servidor
    - `chat.ts` e `foto-perfil.ts` exibem a mensagem devolvida em 400, 413 e 429 (sem texto genérico que esconda o motivo)
    - Teste unitário com `HttpTestingController` para 413 e 429 no chat e 400 na foto
    - _Requirements: 6.13_
  - [x] 6.6 Escrever testes de cota, hotlink e acesso
    - **Property 11: Cota nunca é excedida**
    - **Property 12: Bloqueio de hotlink só para cross-site**
    - Integração (MockMvc, H2): `GET /api/chat/anexos/{id}` sem token dá 401 e por terceiro dá 404; cota baixa por propriedade de teste dá 413 e não grava mensagem; 21º envio no minuto dá 429; 11º envio de foto em 10 minutos dá 429; foto `cross-site` dá 403 e sem o cabeçalho dá 200 com CORP; DELETE do anexo dá 204 ao dono e 404 a outro; apagar a mensagem libera a cota; `/api/fotos/*` continua `permitAll`
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12**

- [x] 7. SEG-7: PDF e anexo não viram phishing
  - [x] 7.1 Validar PDF
    - Em `DetectorDeTipo`/`ValidadorUpload`: `%PDF-` no offset 0, `%%EOF` nos últimos 1024 bytes e rejeição de `/Launch`, `/JavaScript`, `/JS`, `/EmbeddedFile` em texto claro; mensagem "PDF inválido ou não permitido."
    - _Requirements: 7.1, 7.2, 7.3_
  - [x] 7.2 Cabeçalhos de entrega e redetecção
    - Criar `CabecalhosDeEntrega.para(tipo, nome, anexo)`: `nosniff`, `Content-Security-Policy: sandbox`, `Content-Type` do tipo real, `Content-Disposition: attachment` com `filename*` (RFC 6266) para anexos
    - `ChatController.anexo` usa `CabecalhosDeEntrega` e redetecta o tipo pelos bytes (dado legado cai em `application/octet-stream`); remover `image/gif` de `TIPOS_EXIBIVEIS`
    - `FotosController` usa o mesmo componente sem `attachment`, e um teste confirma que os dois cabeçalhos CSP (global e do controller) coexistem sem afrouxar a política
    - _Requirements: 1.3, 2.9, 7.4, 7.5, 7.6, 7.8_
  - [x] 7.3 Alinhar o CSP do nginx
    - `docker/frontend/security-headers.conf`: `img-src 'self' data: blob:` e `media-src 'self' blob:`
    - _Requirements: 7.9_
  - [x] 7.4 Frontend: só imagem e áudio inline
    - Conferir em `chat.html` e `chat.ts` que PDF e demais arquivos aparecem só como cartão de download e que o download usa `link.download` com object URL (sem `window.open` nem `iframe`)
    - Teste de componente: anexo PDF renderiza cartão e não `<img>`, `<iframe>` nem `<object>`
    - _Requirements: 7.7_
  - [x] 7.5 Escrever testes de PDF e de entrega
    - **Property 10: PDF só com assinatura, fim e sem marcadores ativos**
    - **Property 13: Cabeçalhos de entrega são sempre seguros**
    - **Property 14: Entrega de dado legado nunca promove tipo ativo**
    - Integração: HTML renomeado `.pdf` e declarado `application/pdf` recusado; PDF válido baixa como `attachment` com `nosniff` e CSP `sandbox`; anexo legado `text/html` gravado direto no repositório sai como `application/octet-stream`; nome com aspas e quebra de linha sai codificado
    - **Validates: Requirements 2.9, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.8**

- [x] 8. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Documentação, verificação final e commit
  - [x] 9.1 Atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`
    - Em "5. Segurança", acrescentar as proteções de upload, a tabela de limites, a allowlist, a exceção das fotos públicas, o que foi bloqueado (SVG, GIF, ZIP, Office) e os riscos conhecidos; acrescentar a seção "31 — segurança de upload (SEG-1 a SEG-7)" no histórico
    - Registrar o resultado por requisito (OK / FALHOU / NÃO TESTADO), incluindo a versão final das dependências escolhidas (`imageio-webp`, `jqwik`) e a decisão sobre WebP
    - _Requirements: 8.8_
  - [x] 9.2 Rodar `mvnw.cmd test` em `backend/`
    - Com `JAVA_HOME=C:\Users\olafe\.jdks\openjdk-25.0.2` e `MAVEN_OPTS=-Djavax.net.ssl.trustStoreType=Windows-ROOT`; todos os testes verdes, incluindo os de arquivos maliciosos
    - _Requirements: 8.1, 8.4_
  - [x] 9.3 Rodar `npm run test:ci` e `npm run build` em `nexo/`
    - Ambos verdes
    - _Requirements: 8.5, 8.6_
  - [x] 9.4 Commit na branch `31`
    - Confirmar `git branch --show-current` igual a `31`; adicionar os arquivos por nome (sem `git add -A`); mensagem no formato `FEAT: segurança de upload com validação por conteúdo, limites, remoção de EXIF e cota` (ou `FIX:`/`REFACTOR:` conforme o conteúdo), em português
    - _Requirements: 8.4, 8.5, 8.6_

## Notes

- Cada requisito é rastreado pelas referências `_Requirements: X.Y_`; cada propriedade do design aparece em exatamente uma tarefa de teste.
- As tarefas 1 a 7 correspondem a SEG-1 a SEG-7, nessa ordem; a tarefa 8 é o checkpoint e a 9 fecha com documentação, builds e commit.
- Se `imageio-webp` não resolver no Maven Central com o certificado do Windows, a tarefa 1.1 registra o bloqueio, aplica a decisão segura (rejeitar WebP, requisito 5.5) e segue.
- Segredos e chaves não são necessários em nenhuma tarefa.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "1.4"] },
    { "id": 3, "tasks": ["2.1"] },
    { "id": 4, "tasks": ["2.2"] },
    { "id": 5, "tasks": ["2.3", "2.4"] },
    { "id": 6, "tasks": ["3.1"] },
    { "id": 7, "tasks": ["3.2"] },
    { "id": 8, "tasks": ["4.1"] },
    { "id": 9, "tasks": ["4.2"] },
    { "id": 10, "tasks": ["4.3"] },
    { "id": 11, "tasks": ["5.1"] },
    { "id": 12, "tasks": ["5.2"] },
    { "id": 13, "tasks": ["5.3", "5.4"] },
    { "id": 14, "tasks": ["6.1"] },
    { "id": 15, "tasks": ["6.2"] },
    { "id": 16, "tasks": ["6.3"] },
    { "id": 17, "tasks": ["6.4"] },
    { "id": 18, "tasks": ["6.5"] },
    { "id": 19, "tasks": ["6.6"] },
    { "id": 20, "tasks": ["7.1"] },
    { "id": 21, "tasks": ["7.2"] },
    { "id": 22, "tasks": ["7.3", "7.4"] },
    { "id": 23, "tasks": ["7.5"] },
    { "id": 24, "tasks": ["9.1"] },
    { "id": 25, "tasks": ["9.2"] },
    { "id": 26, "tasks": ["9.3"] },
    { "id": 27, "tasks": ["9.4"] }
  ]
}
```

