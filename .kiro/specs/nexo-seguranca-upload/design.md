# Design Document

## Overview

O design centraliza toda decisão sobre arquivos de usuário num pacote novo do backend, `com.nexo.upload`, usado por todos os pontos que hoje recebem arquivo (foto de perfil e anexos do chat). O pacote tem quatro peças puras ou quase puras: detector de tipo por magic bytes, validador com allowlist, processador de imagem (cabeçalho, limites, re-encode sem metadados) e controle de cota e de cabeçalho de entrega. Os controllers e o `ChatService` deixam de decidir tipo e passam a chamar o `ValidadorUpload`.

Pontos de design:

- **Allowlist em vez de blocklist.** Tudo que não for JPEG, PNG, WebP, PDF ou áudio conhecido é recusado. Isso resolve SVG, ZIP/RAR/7z, executáveis e HTML sem listar cada um. As listas de extensões e assinaturas bloqueadas existem para dar mensagem melhor e para fechar a lacuna "extensão enganosa".
- **Servidor decide o tipo.** O `Content-Type` do cliente não entra na decisão e o tipo gravado é o detectado.
- **Re-encode de toda imagem.** Decodificar e gravar de novo elimina EXIF/GPS, XMP, comentários e bytes após o fim da imagem (poliglotas).
- **Cabeçalho antes dos pixels.** Largura e altura são lidas pelo `ImageReader` sem decodificar (`getWidth`/`getHeight`), e as imagens acima dos limites são recusadas antes de qualquer alocação grande.
- **Entrega defensiva.** Um único `CabecalhosDeEntrega` aplica `nosniff`, `CSP: sandbox`, tipo seguro e `Content-Disposition`.
- **Sem mudança de modelo de armazenamento.** Os bytes continuam em `bytea` no banco: não há caminho de arquivo, nem path traversal, nem arquivo na raiz web.

### Decisões e justificativas

| Decisão | Escolhida | Alternativa descartada | Motivo |
|---|---|---|---|
| WebP | Adicionar `com.twelvemonkeys.imageio:imageio-webp` (Maven Central) e re-encodar | Rejeitar WebP | Android e navegadores geram WebP em galerias e capturas; rejeitar quebra uso legítimo. A falha do plugin cai em rejeição (falha segura). |
| Saída de WebP | PNG com alfa ou JPEG sem alfa | Reescrever o WebP | O JDK e o plugin não escrevem WebP; reescrever RIFF à mão é mais arriscado que re-encode. |
| Fotos de perfil | Manter públicas (`permitAll`) com UUID, CORP `same-site`, bloqueio `Sec-Fetch-Site: cross-site` e limite por IP | Exigir login com blob | `<img src>` não manda `Authorization`; exigir login quebraria todos os avatares. |
| Anexos exibidos inline | Manter `attachment` e exibir imagem e áudio por object URL (fetch com token) | `inline` | Já é o padrão no código; `attachment` impede renderização direta na origem. |
| ZIP e Office | Rejeitar | Aceitar com limites | Nada no Nexo depende deles. DOCX/XLSX/PPTX são ZIP, então caem junto (risco registrado). |
| Cota | 50 MB por usuário, somando anexos de chat | Cota em contagem de arquivos | Bytes são o recurso escasso; o limite de 3 anexos por mensagem já limita contagem por envio. |
| PBT | jqwik (`net.jqwik:jqwik`, escopo `test`) | Gerador aleatório manual | Biblioteca madura; evita reimplementar PBT. Se a versão do JUnit Platform do Spring Boot 3.5 conflitar, usar `@ParameterizedTest` com `MethodSource` gerado por `Random` com semente fixa. |

## Architecture

```mermaid
flowchart LR
    subgraph Frontend
        FP[foto-perfil.ts] -->|multipart arquivo| API1
        CH[chat.ts] -->|multipart arquivos| API2
    end
    subgraph Backend
        API1[UsuariosController /me/foto] --> V
        API2[ChatController / ChatService] --> V
        V[ValidadorUpload] --> D[DetectorDeTipo magic bytes]
        V --> P[ProcessadorImagem]
        P --> L[LeitorCabecalho dimensoes]
        P --> R[Re-encode sem metadados]
        API2 --> C[CotaUpload]
        API1 --> T[JanelaDeTentativas]
        API2 --> T
        ENT1[FotosController GET /api/fotos/id] --> H[CabecalhosDeEntrega]
        ENT2[ChatController GET /api/chat/anexos/id] --> H
        V --> DB[(bytea fotos_perfil / chat_anexos)]
    end
```

Fluxo de um envio de anexo:

```mermaid
sequenceDiagram
    participant U as Usuario
    participant CC as ChatController
    participant J as JanelaDeTentativas
    participant CS as ChatService
    participant V as ValidadorUpload
    participant Q as CotaUpload
    participant DB as Banco
    U->>CC: POST /api/chat/{id}/mensagens (multipart)
    CC->>J: limite por minuto e por hora
    J-->>CC: ok ou 429
    CC->>CS: salvarComAnexos
    CS->>V: validar(bytes, nomeOriginal, politica CHAT)
    V-->>CS: ArquivoValidado(tipoReal, bytesLimpos, nomeExibicao) ou erro 400
    CS->>Q: conferir(usuario, soma dos tamanhos novos)
    Q-->>CS: ok ou 413
    CS->>DB: grava mensagem e anexos (UUID aleatorio)
    CS-->>U: ChatMensagemDTO
```

Toda validação acontece antes de gravar a mensagem. Uma falha em qualquer anexo cancela o envio inteiro (já é o comportamento atual: validação antes de `mensagens.save`; a spec mantém essa ordem).

## Components and Interfaces

### Backend: pacote `com.nexo.upload` (novo)

```java
public enum TipoReal { JPEG("image/jpeg","jpg"), PNG("image/png","png"), WEBP("image/webp","webp"),
    PDF("application/pdf","pdf"), AUDIO_WEBM("audio/webm","webm"), AUDIO_OGG("audio/ogg","ogg"),
    AUDIO_MP3("audio/mpeg","mp3"), AUDIO_MP4("audio/mp4","m4a"), AUDIO_WAV("audio/wav","wav"),
    AUDIO_AAC("audio/aac","aac");
    boolean imagem(); boolean audio(); }

public enum Politica { FOTO_PERFIL /* so imagem */, ANEXO_CHAT /* imagem, pdf e audio */ }

public record ArquivoValidado(TipoReal tipo, byte[] bytes, String nomeExibicao) {}

public final class DetectorDeTipo {            // funcao pura
    static Optional<TipoReal> detectar(byte[] b);   // le so os primeiros/ultimos bytes
    static boolean assinaturaDeCompactado(byte[] b);
    static boolean pareceMarkup(byte[] b);          // BOM, espacos, "<svg", "<?xml", "<html", "<!doctype", "<script"
    static boolean ehExecutavel(byte[] b);          // MZ, ELF, #!, Mach-O
}

public final class ValidadorUpload {
    ArquivoValidado validar(byte[] dados, String nomeOriginal, String tipoDeclarado, Politica p);
    // lanca ApiException.badRequest com mensagem em portugues; nunca devolve excecao interna
}

public final class ProcessadorImagem {
    record Dimensoes(int largura, int altura) {}
    Dimensoes lerCabecalho(byte[] dados, TipoReal tipo);        // ImageReader.getWidth/Height, sem decodificar
    static void conferirLimites(Dimensoes d);                   // lado <= 4096 e pixels <= 12_000_000
    ImagemLimpa reencodar(byte[] dados, TipoReal tipo);         // aplica orientacao, descarta metadados
    // Semaphore(2) com tryAcquire(timeout curto) -> 429 com Retry-After
}

public final class NomeDeArquivo {                              // funcao pura
    static String sanitizar(String original, TipoReal tipo);    // sem caminho, controle, aspas; <=200; extensao do tipo
    static String novaChave();                                  // UUID hex de 32 caracteres
}

public final class CotaUpload {                                 // funcao pura + consulta
    static boolean cabe(long usadoBytes, long novoBytes, long cotaBytes);
}

public final class CabecalhosDeEntrega {
    static HttpHeaders para(TipoReal tipo, String nomeExibicao, boolean anexo);
    // nosniff, CSP "sandbox", Content-Type = tipo real (nunca html/svg/xml),
    // Content-Disposition attachment com filename* (RFC 6266) quando anexo
}

public final class DecisaoHotlink {                             // funcao pura
    static boolean bloquear(String secFetchSite);               // true somente para "cross-site"
}
```

Propriedades de configuração (`application.yml`, prefixo `nexo.upload`): `foto-max-bytes` (2 MB), `anexo-max-bytes` (5 MB), `lado-max-px` (4096), `pixels-max` (12000000), `decodificacoes-simultaneas` (2), `cota-bytes-por-usuario` (50 MB), `chat-envios-por-minuto` (20), `chat-envios-por-hora` (100), `foto-envios-por-janela` (10 por 10 min), `foto-leituras-por-minuto-ip` (300), `sanear-legados` (false).

### Detalhes do detector

| Tipo | Regra |
|---|---|
| JPEG | `FF D8 FF` |
| PNG | `89 50 4E 47 0D 0A 1A 0A` |
| WebP | `RIFF` + 4 bytes + `WEBP`; tamanho RIFF coerente com o tamanho do arquivo |
| PDF | `%PDF-` no offset 0, `%%EOF` nos últimos 1024 bytes, sem `/Launch`, `/JavaScript`, `/JS`, `/EmbeddedFile` em texto claro |
| WebM | `1A 45 DF A3` |
| Ogg | `OggS` |
| MP3 | `ID3` ou `FF Ex`/`FF Fx` com camada válida |
| MP4/M4A | `ftyp` nos bytes 4 a 8 |
| WAV | `RIFF` + 4 bytes + `WAVE` |
| AAC | `FF F1` ou `FF F9` (ADTS) |
| Rejeitados | SVG e markup (`<svg`, `<?xml`, `<html`, `<!doctype`, `<script`, com ou sem BOM e espaços), ZIP/RAR/7z/GZIP/BZIP2/XZ/TAR, executáveis (`MZ`, `ELF`, `#!`, Mach-O), GIF, BMP, TIFF, ICO |

Extensões bloqueadas por nome (mensagem melhor e defesa contra extensão enganosa): `svg, svgz, html, htm, xhtml, js, mjs, exe, dll, bat, cmd, sh, ps1, jar, apk, zip, rar, 7z, gz, tgz, bz2, xz, tar, docx, xlsx, pptx, gif`. O bloqueio por extensão complementa, não substitui, a decisão por bytes.

### Backend: pontos de integração

- `UsuariosController.enviarFoto`: troca `detectarTipoImagem` por `ValidadorUpload.validar(..., FOTO_PERFIL)`; grava `ArquivoValidado.bytes()` e `tipo().mime()`; aplica `JanelaDeTentativas` de 10 envios por 10 minutos; remove o método estático antigo (testes de `FotoPerfilTest` continuam válidos).
- `ChatService.salvarComAnexos`: valida cada arquivo com `ANEXO_CHAT` antes de gravar, calcula o tamanho total pós-processamento, confere `CotaUpload`, grava `tipoConteudo` real e `nome` sanitizado com extensão do tipo. `tipoSeguro` e o `tipoDeclarado` deixam de ser usados para decisão.
- `ChatAnexoRepository`: nova consulta `somaTamanhoPorRemetente(Long usuarioId)` (join com `chat_mensagens` por `remetenteId`) e `findRemetenteIdById` para o delete individual.
- `ChatController`: `GET /api/chat/anexos/{id}` passa a usar `CabecalhosDeEntrega` e a redetectar o tipo dos bytes; novo `DELETE /api/chat/anexos/{id}` (204, só o remetente, 404 para os demais) que distribui evento por `ChatWebSocketHandler`; limite por hora adicional; `TIPOS_EXIBIVEIS` perde `image/gif`.
- `FotosController`: antes de buscar, aplica `DecisaoHotlink` e limite por IP (`ClienteIp`); a resposta usa `CabecalhosDeEntrega` (sem `attachment`), adiciona `Cross-Origin-Resource-Policy: same-site` e troca `cachePublic()` por `cachePrivate()` para não deixar proxy compartilhado guardar a foto. Cache de 365 dias continua, porque o id muda a cada foto.
- `SecurityConfig`: sem mudança de regra de acesso. Um teste fixa que `/api/fotos/*` continua `permitAll` e que `/api/chat/anexos/*` exige autenticação.
- `GlobalExceptionHandler`: nova fábrica `ApiException.payloadTooLarge(message)` (413) para cota; a captura de `MaxUploadSizeExceededException` existente permanece.
- `SaneamentoUploadsLegados` (`ApplicationRunner`, ativo só com `nexo.upload.sanear-legados=true`): reprocessa fotos antigas em lotes pequenos e as substitui mantendo o id.
- `pom.xml`: `com.twelvemonkeys.imageio:imageio-webp` (escopo compile) e `net.jqwik:jqwik` (escopo test). As versões exatas são fixadas e conferidas no Maven Central na tarefa SEG-4 e SEG-1.

### Frontend (Angular 21, sem zone.js)

- `chat.ts`: `ehImagem` aceita só `image/png`, `image/jpeg`, `image/webp`; GIF vira cartão de download.
- `chat.html`: `accept` do seletor de arquivos restrito a `.jpg,.jpeg,.png,.webp,.pdf,audio/*` e texto de ajuda com os formatos aceitos e o limite de 5 MB. Erros 400, 413 e 429 do servidor aparecem pelo signal `erro` já existente.
- `chat.service.ts`: método `apagarAnexo(id)` para `DELETE /api/chat/anexos/{id}`.
- `foto-perfil.ts`: sem mudança de fluxo (o recorte em canvas continua); mensagem do servidor é exibida em caso de recusa.
- Nenhuma tela exibe PDF ou HTML inline.

### Configuração de proxy

`docker/frontend/security-headers.conf`: `img-src 'self' data: blob:` e `media-src 'self' blob:`, igual ao `SecurityConfig`. Divergência extra: o nginx tem `client_max_body_size 5m`, que vale para o corpo inteiro da requisição, enquanto o chat aceita 3 anexos de 5 MB (15 MB) e o Spring tem `max-request-size: 16MB`. Hoje 2 ou 3 anexos grandes são cortados pelo nginx com 413. Esta spec alinha o nginx a `client_max_body_size 16m` e mantém os 5 MB por arquivo no backend.

## Data Models

Sem nova tabela. Alterações:

- `chat_anexos.tipoConteudo`: passa a guardar o `TipoReal.mime()` detectado (antes: tipo declarado pelo cliente).
- `chat_anexos.nome`: nome de exibição sanitizado, com extensão do tipo real.
- `chat_anexos.tamanho`: tamanho dos bytes gravados (após re-encode).
- `fotos_perfil.tipoConteudo`: tipo real após re-encode.
- Índice em `chat_mensagens(remetente_id)` se ainda não existir, conferido em `SchemaMigracao` e na entidade `ChatMensagem` na tarefa SEG-6.

Registro `ArquivoValidado(TipoReal tipo, byte[] bytes, String nomeExibicao)` é transitório e não é persistido.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Tipo decidido só pelos bytes

For any array de bytes, any `Content-Type` declarado e qualquer nome de arquivo, o resultado de `ValidadorUpload.validar` (aceito com um `TipoReal`, ou rejeitado) é o mesmo para quaisquer valores de `Content-Type` declarado e de extensão, e o tipo aceito é sempre membro da allowlist da política.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 2: Formatos ativos e compactados são sempre rejeitados

For any arquivo cujos bytes começam com markup (SVG, XML, HTML, script, com ou sem BOM, espaços e variação de maiúsculas), com assinatura de ZIP, RAR, 7z, GZIP, BZIP2, XZ, TAR, GIF, BMP, TIFF ou com cabeçalho de executável, e para qualquer extensão declarada, `ValidadorUpload.validar` rejeita o arquivo e não devolve bytes para gravar.

**Validates: Requirements 1.1, 1.2, 1.5, 2.4, 3.1, 3.3**

### Property 3: Extensão bloqueada é sempre rejeitada

For any arquivo, mesmo com bytes de um tipo permitido, cujo nome termina numa extensão da lista bloqueada (incluindo variação de maiúsculas e extensão dupla, como `foto.jpg.svg`), `ValidadorUpload.validar` rejeita o arquivo.

**Validates: Requirements 1.1, 3.2**

### Property 4: Nome de exibição é sempre seguro

For any string de nome original (com barras, `..`, `\`, quebras de linha, aspas, caracteres de controle, Unicode, string vazia ou muito longa) e qualquer `TipoReal`, `NomeDeArquivo.sanitizar` devolve um nome sem separador de caminho, sem `..` como segmento, sem caractere de controle nem aspas, com no máximo 200 caracteres e terminado na extensão do `TipoReal`.

**Validates: Requirements 2.6, 7.8**

### Property 5: Chave de armazenamento é aleatória e independente do nome

For any nome original, a chave devolvida por `NomeDeArquivo.novaChave` tem exatamente 32 caracteres hexadecimais, não contém o nome original e duas chamadas consecutivas produzem chaves diferentes.

**Validates: Requirements 2.5**

### Property 6: Limite de dimensões pelo cabeçalho

For any par (largura, altura) de inteiros positivos, `ProcessadorImagem.conferirLimites` aceita se, e somente se, `max(largura, altura) <= 4096` e `largura * altura <= 12 000 000` (cálculo em `long`), e a leitura de cabeçalho de um PNG sintético com essas dimensões devolve as mesmas dimensões sem decodificar pixels.

**Validates: Requirements 4.2, 4.3, 4.4, 4.5**

### Property 7: Imagem truncada ou corrompida é rejeitada de forma controlada

For any imagem válida e qualquer truncamento ou corrupção dos seus primeiros bytes de cabeçalho, `ValidadorUpload.validar` rejeita com `ApiException` de status 400 e nunca deixa escapar outra exceção.

**Validates: Requirements 4.7**

### Property 8: Re-encode remove todo metadado e preserva a imagem

For any imagem JPEG, PNG ou WebP válida dentro dos limites, com metadados injetados (EXIF com GPS, comentário JPEG, XMP, chunks de texto PNG, bytes após o fim da imagem), a saída de `ProcessadorImagem.reencodar` não contém `Exif`, `GPS`, `http://ns.adobe.com/xap`, comentário nem sobra de bytes, decodifica para a mesma largura e altura (após a orientação), e o `TipoReal` de saída coincide com `DetectorDeTipo.detectar(saida)`.

**Validates: Requirements 5.1, 5.2, 5.4**

### Property 9: Orientação EXIF aplicada antes de descartar o EXIF

For any imagem JPEG e qualquer valor de orientação de 1 a 8 no EXIF, os pixels da saída correspondem à imagem original transformada pela tabela de orientação, e a saída não tem EXIF.

**Validates: Requirements 5.3**

### Property 10: PDF só com assinatura, fim e sem marcadores ativos

For any array de bytes, `ValidadorUpload` aceita como PDF se, e somente se, começa com `%PDF-`, tem `%%EOF` nos últimos 1024 bytes e não contém `/Launch`, `/JavaScript`, `/JS` nem `/EmbeddedFile` em texto claro; qualquer conteúdo HTML ou texto, mesmo declarado como `application/pdf` ou com nome `.pdf`, é rejeitado.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 11: Cota nunca é excedida

For any sequência de envios com tamanhos não negativos e qualquer cota positiva, aplicar `CotaUpload.cabe` a cada envio e acumular só os aceitos produz sempre uma soma menor ou igual à cota, e um envio é aceito se, e somente se, `usado + novo <= cota`.

**Validates: Requirements 6.3**

### Property 12: Bloqueio de hotlink só para cross-site

For any valor do cabeçalho `Sec-Fetch-Site` (incluindo ausente, vazio, maiúsculas, valores desconhecidos), `DecisaoHotlink.bloquear` é verdadeiro se, e somente se, o valor, sem diferenciar maiúsculas, é `cross-site`.

**Validates: Requirements 6.7**

### Property 13: Cabeçalhos de entrega são sempre seguros

For any `TipoReal` da allowlist e qualquer nome de exibição, `CabecalhosDeEntrega.para` produz `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox`, `Content-Type` igual ao mime do tipo (nunca `text/html`, `application/xhtml+xml`, `image/svg+xml` nem `text/xml`), e, quando anexo, `Content-Disposition` começando por `attachment` sem quebra de linha nem aspas cruas no nome.

**Validates: Requirements 1.3, 7.4, 7.5, 7.6, 7.8**

### Property 14: Entrega de dado legado nunca promove tipo ativo

For any array de bytes legado e qualquer `tipoConteudo` gravado, o tipo usado na resposta de `GET /api/chat/anexos/{id}` é o `TipoReal` detectado nos bytes quando pertence à allowlist; caso contrário é `application/octet-stream`.

**Validates: Requirements 2.9, 7.5**

## Error Handling

| Situação | Resposta | Mensagem (PT-BR) |
|---|---|---|
| Arquivo vazio | 400 | "Nenhum arquivo enviado." |
| Tipo fora da allowlist, SVG, compactado, executável | 400 | "Formato inválido. Envie JPEG, PNG, WebP, PDF ou áudio." (foto: "Envie uma imagem JPEG, PNG ou WebP.") |
| PDF inválido ou com marcador ativo | 400 | "PDF inválido ou não permitido." |
| Imagem acima de 4096 px ou 12 MP | 400 | "A imagem é grande demais. O máximo é 4096 px no maior lado." |
| Imagem corrompida, truncada ou CMYK | 400 | "Não foi possível ler a imagem." |
| Arquivo acima do tamanho | 400 | "Cada arquivo deve ter no máximo 5 MB." / "A imagem deve ter no máximo 2 MB." |
| Cota esgotada | 413 | "Cota de arquivos esgotada. Apague mensagens com anexos para liberar espaço." |
| Taxa excedida | 429 + `Retry-After` | "Muitos envios com anexos. Aguarde antes de tentar novamente." |
| Fila de decodificação cheia | 429 + `Retry-After` | "Servidor ocupado. Tente novamente em instantes." |
| `Sec-Fetch-Site: cross-site` em foto | 403 | "Acesso negado." |
| Anexo sem login | 401 | (padrão do `HttpStatusEntryPoint`) |
| Anexo de outra conversa ou inexistente | 404 | "Arquivo não encontrado." |

Regras:

- Mensagens de erro nunca incluem o nome bruto do arquivo, o stack trace nem o texto da exceção do `ImageIO`.
- Toda exceção do `ImageIO` e do plugin WebP (incluindo `OutOfMemoryError` evitado pelo limite prévio e `RuntimeException`) é convertida em `ApiException.badRequest("Não foi possível ler a imagem.")`.
- Cada rejeição gera um log `WARN` com id do usuário, motivo e tipo detectado, com o nome sanitizado (sem CR/LF).
- Falha na validação cancela a transação do envio; nada é gravado.

## Testing Strategy

### Abordagem dupla

Testes unitários e de integração cobrem exemplos e pontos de integração; testes de propriedade cobrem as 14 propriedades acima. A biblioteca de PBT é a jqwik (`net.jqwik:jqwik`, escopo `test`); a spec NÃO implementa PBT à mão. Cada propriedade é um único teste `@Property(tries = 100)` (mínimo de 100 iterações), com comentário no formato `Feature: nexo-seguranca-upload, Property N: <título>`. Propriedades que decodificam imagens usam imagens de poucos pixels (por exemplo, 1 a 64 px de lado) para manter o tempo de execução baixo.

### Arquivos maliciosos de teste (só em teste, nunca em produção)

Gerados dentro do próprio teste, em memória, num helper `ArquivosMaliciososDeTeste` na pasta de testes. Nenhum é versionado como arquivo binário e nenhum é enviado a produção.

| Arquivo | Como o teste o gera | Esperado |
|---|---|---|
| SVG com script | String `<svg xmlns=...><script>alert(1)</script></svg>`, também com BOM e `Content-Type: image/png` | 400, nada gravado |
| Executável com `.jpg` | Bytes `MZ` + lixo, nome `foto.jpg`, tipo `image/jpeg` | 400 |
| Poliglota | JPEG válido de 8x8 + `<script>alert(1)</script>` anexado ao final | Aceito; bytes gravados não contêm `<script` |
| Zip bomb aninhada | `ZipOutputStream` em memória: um zip dentro de outro por 5 níveis, cada nível com 1 entrada de zeros comprimidos (poucos KB no total) | 400 em menos de 1 s, sem abrir o zip |
| Imagem de 20.000 px | PNG gerado escrevendo cabeçalho IHDR 20000x20000 e IDAT de linhas comprimidas em streaming, sem criar `BufferedImage` | 400 sem alocar o buffer; teste mede a memória usada |
| JPEG com GPS | JPEG pequeno + segmento APP1 EXIF construído à mão com tags GPS | Aceito; saída sem `Exif`, `GPS` e `xap` |
| HTML renomeado `.pdf` | `<html><body>Entre com sua senha</body></html>`, nome `boleto.pdf`, tipo `application/pdf` | 400 |

### Testes de integração (MockMvc, banco H2 em memória, padrão de `ChatAnexosTest` e `FotoPerfilTest`)

- Foto: SVG, executável e imagem gigante recusados; foto com GPS gravada sem GPS; `GET /api/fotos/{id}` devolve `nosniff`, CSP `sandbox`, CORP `same-site`, sem `Access-Control-Allow-Origin`; `Sec-Fetch-Site: cross-site` dá 403; sem o cabeçalho dá 200; 11º envio em 10 minutos dá 429.
- Chat: PNG, PDF e áudio válidos aceitos; SVG, ZIP, EXE e GIF recusados; GET sem token dá 401; GET por terceiro dá 404; cota baixa (via propriedade de teste) recusa com 413 sem gravar mensagem; `DELETE /api/chat/anexos/{id}` dá 204 ao dono e 404 a outro; apagar a mensagem libera cota.
- `ChatAnexosTest` e `FotoPerfilTest` existentes são atualizados: hoje enviam texto simples (`"conteudo de a.pdf"`) como PDF, PNG e áudio, e passam a ser recusados. Os testes passam a gerar PDF, PNG e áudio mínimos válidos pelo helper.
- Dado legado: anexo gravado direto no repositório com `tipoConteudo = text/html` é entregue como `application/octet-stream` e `attachment`.
- `SecurityConfig`: `/api/fotos/*` continua público; `/api/chat/anexos/*` exige login.
- Saneamento de fotos legadas ligado por propriedade de teste.

### Testes de frontend (Vitest/Karma do `ng test`, `npm run test:ci`)

- `Chat.ehImagem`: JPEG, PNG e WebP verdadeiros; GIF e SVG falsos.
- Chat exibe erro do servidor (400, 413, 429) ao falhar o envio.
- Pré-visualização só de imagem e áudio; PDF vira cartão de download.
- `ChatService.apagarAnexo` chama `DELETE /api/chat/anexos/{id}`.

### Por que parte dos critérios não usa PBT

Cabeçalhos de nginx, regras de `SecurityConfig`, limites de taxa (já cobertos por `JanelaDeTentativasTest`) e exclusão pelo dono são configuração, integração ou regra sem variação relevante de entrada. Usam teste de exemplo ou de fumaça.

### Verificações finais

`mvnw test` (JDK `C:\Users\olafe\.jdks\openjdk-25.0.2`, `MAVEN_OPTS=-Djavax.net.ssl.trustStoreType=Windows-ROOT`), `npm run test:ci`, `npm run build`, e verificação manual local (nunca em produção) listada em "Verificação" do requirements.md.
