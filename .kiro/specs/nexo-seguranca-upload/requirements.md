# Requirements Document

## Introduction

Esta spec endurece todos os pontos em que o Nexo recebe e entrega arquivos de usuário. Cobre o Bloco B (SEG-1 a SEG-7), vindo do reel de okauanbattista: SVG que executa código, validação do conteúdo real do arquivo, zip bomb, image bomb, EXIF/GPS, uso do sistema como hospedagem grátis e PDF/anexo usado para phishing. "100% protegido" é gancho do vídeo; esta spec mitiga os sete riscos, não promete proteção total.

Código de referência: `C:\nexo-angular-31` (branch `31`), backend Spring Boot 3.5 em `backend/` (Java 21, JDK local 25) e frontend Angular 21 sem zone.js em `nexo/`. Não há antivírus no projeto; ele está fora de escopo (ver "Fora de escopo").

### Decisões já tomadas (opção mais segura)

- Imagens aceitas: somente JPEG, PNG e WebP. SVG e GIF são rejeitados.
- O tipo é decidido por magic bytes no servidor. O `Content-Type` e a extensão enviados pelo cliente nunca são confiados.
- A chave de armazenamento é um UUID aleatório. O nome original é só metadado de exibição, sanitizado.
- ZIP, RAR, 7z e qualquer outro formato fora da allowlist são rejeitados, porque nada no Nexo precisa deles.
- Imagens: lado máximo de 4096 px e teto de 12 milhões de pixels, lidos do cabeçalho ANTES de decodificar.
- EXIF/GPS saem por re-encode da imagem no servidor. Como o JDK não lê WebP, a spec adiciona a dependência `com.twelvemonkeys.imageio:imageio-webp` (Maven Central, Java puro). Se o plugin não estiver disponível em tempo de execução, o WebP passa a ser rejeitado (falha segura).
- Todo arquivo de usuário sai com `X-Content-Type-Options: nosniff` e `Content-Security-Policy: sandbox`. Anexos saem com `Content-Disposition: attachment`.
- PDF só é aceito com a assinatura `%PDF-` no início do arquivo.
- HTML de usuário nunca é servido como página.
- Cota por usuário, limite de taxa de upload e exclusão pelo próprio dono.

### Inventário de superfícies de upload

Conferido no código de `C:\nexo-angular-31` antes de escrever os requisitos.

| # | Superfície | Endpoint | Entrada | Validação existente | Entrega |
|---|---|---|---|---|---|
| 1 | Foto de perfil | `POST /api/usuarios/me/foto` (`UsuariosController.enviarFoto`), `DELETE /api/usuarios/me/foto` | `multipart`, parte `arquivo`, perfis autenticados | Máx. 2 MB; magic bytes de JPEG, PNG e WebP (`detectarTipoImagem`); tipo salvo é o detectado | `GET /api/fotos/{id}` (`FotosController`), pública (`permitAll` em `SecurityConfig`), cache de 365 dias, CSP `default-src 'none'; sandbox` |
| 2 | Anexos do chat | `POST /api/chat/{outroId}/mensagens` (`ChatController.enviarComAnexos` → `ChatService.salvarComAnexos`), `DELETE /api/chat/mensagens/{id}` | `multipart`, parte `arquivos`, até 3 por mensagem, perfis ALUNO, PROFESSOR e DIRETOR | Máx. 5 MB por arquivo; limite de 20 envios por minuto por usuário (`JanelaDeTentativas`); nome sanitizado; tipo é o `Content-Type` declarado pelo cliente (só confere o formato de MIME) | `GET /api/chat/anexos/{id}`: exige login e participação na conversa; `attachment` + `nosniff`; `Content-Type` real só para imagens, áudio e PDF da lista `TIPOS_EXIBIVEIS` (inclui GIF), senão `application/octet-stream` |
| 3 | Conteúdos de matéria e de aula | `ConteudoMateria`, `ConteudoAula`, `POST /api/turmas/{id}/conteudos` | JSON (texto) | Não há upload de arquivo | Não se aplica |
| 4 | Atividades | `AtividadeProfessor`, `AtividadeAluno` | JSON (texto) | Não há upload de arquivo | Não se aplica |
| 5 | Imagem em base64 | (nenhum) | Não existe campo base64 de imagem; `Base64` só aparece em tokens (`WsTicketService`, `RecuperacaoSenhaService`) | Não se aplica | Não se aplica |
| 6 | Importação | (nenhum) | Não há endpoint que receba CSV/XLSX; `poi-ooxml` e `openpdf` só GERAM relatórios (`GestaoDiretorController` devolve `attachment`) | Não se aplica | Não se aplica |

Armazenamento: os bytes de fotos (`fotos_perfil.dados`) e anexos (`chat_anexos.dados`) ficam em colunas `bytea` no banco. Não existe diretório de upload no disco, então não há caminho de arquivo, path traversal nem arquivo executável na raiz web. Proxy nginx: `client_max_body_size 5m` em `docker/frontend/nginx.conf`. Spring: `multipart.max-file-size: 5MB`, `max-request-size: 16MB` em `application.yml`. O frontend envia arquivos em `usuarios.service.ts` (foto, após recorte para 320 px em JPEG no canvas) e `chat.service.ts` (anexos).

### Divergências encontradas no código

- **Anexos do chat não validam o conteúdo (SEG-2, SEG-7).** `ChatService.salvarComAnexos` grava qualquer byte com o tipo declarado pelo cliente. Um `.exe` rotulado `image/jpeg`, ou um HTML rotulado `application/pdf`, é aceito e guardado com esse tipo. O dano é contido porque o download é sempre `attachment` com `nosniff` e a tela busca os bytes por `HttpClient`, mas o tipo gravado é mentira e a lista `TIPOS_EXIBIVEIS` o repassa ao `Content-Type`.
- **GIF é aceito no chat (SEG-1/SEG-2).** `TIPOS_EXIBIVEIS` e `Chat.ehImagem` incluem `image/gif`. A decisão desta spec é rejeitar GIF.
- **Nenhum upload passa por re-encode (SEG-5).** A foto de perfil só perde o EXIF porque o cliente a recorta num canvas; o servidor guarda os bytes recebidos. Quem chamar a API direto, ou enviar imagem pelo chat, mantém EXIF/GPS.
- **Sem limite de dimensões nem de pixels (SEG-4).** O servidor só limita bytes (2 MB e 5 MB). Um PNG pequeno de 20.000 x 20.000 px passa na validação de tamanho. Hoje o servidor não decodifica a imagem, então o risco é para o navegador de quem a abrir (a tela do chat a carrega num `<img>`); ao adicionar o re-encode, o limite precisa vir antes da decodificação.
- **Sem cota por usuário (SEG-6).** Cada usuário pode enviar 20 mensagens por minuto, com 3 anexos de 5 MB, sem teto total. A foto é limitada a uma por usuário (a anterior é apagada).
- **Sem limite de taxa na foto de perfil e no `GET /api/fotos/{id}` (SEG-6).** Só o chat tem `JanelaDeTentativas`.
- **Fotos são servidas sem login de propósito (SEG-6).** `GET /api/fotos/*` é `permitAll` porque `<img src>` não envia o header `Authorization`, e o id é um UUID aleatório que muda a cada envio. Decisão desta spec: manter público (trocar para blob autenticado quebraria todos os `<img>` de avatar, em `core/avatar.ts` e em várias telas) e compensar com `Cross-Origin-Resource-Policy: same-site`, bloqueio de requisição `Sec-Fetch-Site: cross-site` (hotlink), limite de taxa por IP e `Cache-Control` sem `public` compartilhável por proxy intermediário. O requisito "link sem login dá 401" vale para anexos do chat e fica registrado como exceção justificada para fotos de perfil.
- **Cabeçalho de segurança duplicado.** `FotosController` envia seu próprio `Content-Security-Policy`, e o `SecurityConfig` também escreve um CSP global. O resultado em `/api/fotos/{id}` pode ter dois cabeçalhos CSP; o navegador aplica a interseção, o que é seguro, mas deve ser coberto por teste.
- **CSP do nginx diverge do backend.** `docker/frontend/security-headers.conf` usa `img-src 'self' data:` sem `blob:` e não define `media-src`, enquanto `SecurityConfig` permite `blob:` (imagens e áudio do chat vêm de object URL). Atrás do nginx, a pré-visualização dos anexos do chat pode ser bloqueada. A spec alinha o arquivo ao backend.
- **Limite do nginx menor que o do chat.** `docker/frontend/nginx.conf` tem `client_max_body_size 5m` para o corpo inteiro da requisição, enquanto o chat aceita 3 anexos de 5 MB e o Spring aceita 16 MB por requisição. Dois ou três anexos grandes recebem 413 do nginx antes de chegar ao backend. A spec alinha o nginx a 16 MB.
- **Não há upload de conteúdos de aula, de matéria nem de atividades.** Esses módulos só guardam texto. Os requisitos de arquivo dessas superfícies não se aplicam; se um upload for criado no futuro, ele precisa usar o mesmo `ValidadorDeUpload` desta spec.
- **Dados antigos.** Fotos e anexos já gravados antes desta spec não foram validados nem limpos. O serviço de anexo passa a redetectar o tipo na entrega, e uma rotina opcional de saneamento reprocessa fotos antigas.
- **Não existe exclusão individual de anexo.** O dono apaga o anexo apagando a mensagem inteira (`DELETE /api/chat/mensagens/{id}`, só o remetente), que remove os anexos (`deleteByMensagemId`).

## Glossary

- **Nexo**: sistema web de gestão acadêmica (Angular 21 sem zone.js + Spring Boot).
- **Backend**: aplicação Spring Boot em `backend/`.
- **Frontend**: aplicação Angular em `nexo/`.
- **Validador_Upload**: componente novo do Backend (`com.nexo.upload`) que identifica o tipo real de um arquivo por magic bytes e aplica a allowlist.
- **Processador_Imagem**: componente novo do Backend que lê o cabeçalho, confere dimensões e re-codifica imagens sem metadados.
- **Allowlist_Tipos**: JPEG, PNG, WebP, PDF e áudio (WebM, Ogg, MP3, MP4/M4A, WAV, AAC). Fotos de perfil aceitam só JPEG, PNG e WebP.
- **Tipo_Real**: tipo MIME decidido pelo Validador_Upload a partir dos bytes, nunca do cliente.
- **Foto_Perfil**: imagem gravada em `fotos_perfil` e entregue por `GET /api/fotos/{id}`.
- **Anexo_Chat**: arquivo gravado em `chat_anexos` e entregue por `GET /api/chat/anexos/{id}`.
- **Controle_Fotos**: `FotosController`.
- **Controle_Chat**: `ChatController` junto com `ChatService`.
- **Cota_Upload**: soma máxima de bytes de Anexo_Chat que um usuário pode manter. Valor padrão: 50 MB, configurável por `nexo.upload.cota-bytes-por-usuario`.
- **Limite_Taxa**: máximo de envios por janela de tempo por usuário, implementado com `JanelaDeTentativas`.
- **Politica_Backend**: regras de `SecurityConfig` e `@PreAuthorize`.
- **Arquivo_Malicioso_Teste**: arquivo gerado em memória dentro de um teste automatizado, usado só em teste e nunca em produção.
- **Nginx**: proxy do frontend configurado em `docker/frontend/`.
- **Documentacao_Projeto**: arquivo `DOCUMENTACAO-PROJETO-APLICADO.md` na raiz do repositório.

## Requirements

### Requirement 1: SEG-1 - SVG não executa código

**User Story:** Como mantenedor do Nexo, quero que SVG e outros formatos que carregam script nunca sejam guardados nem servidos, para que nenhum arquivo enviado execute código na origem da aplicação.

#### Acceptance Criteria

1. WHEN um arquivo SVG (conteúdo iniciado por `<svg`, `<?xml` ou com `<script`, ou declarado como `image/svg+xml`, ou com extensão `.svg`) é enviado como foto de perfil ou anexo do chat, THE Validador_Upload SHALL rejeitar o arquivo com resposta 400 e a mensagem "Formato inválido".
2. THE Validador_Upload SHALL aceitar como imagem somente JPEG, PNG e WebP, e SHALL rejeitar GIF, BMP, TIFF, ICO e AVIF.
3. WHEN uma resposta entrega um arquivo de usuário, THE Backend SHALL incluir `Content-Security-Policy: sandbox` e `X-Content-Type-Options: nosniff`.
4. THE Frontend SHALL listar `image/jpeg`, `image/png` e `image/webp` como únicas imagens exibíveis no chat e SHALL tratar `image/gif` como arquivo comum para baixar, nunca como imagem.
5. WHEN um SVG contendo `<script>` é enviado pelo teste, THE Backend SHALL NOT gravar nenhum byte dele em `fotos_perfil` nem em `chat_anexos`.

### Requirement 2: SEG-2 - Validar o conteúdo real do arquivo

**User Story:** Como mantenedor do Nexo, quero que o servidor decida o tipo do arquivo pelos bytes e guarde com nome aleatório, para que um executável renomeado como imagem não entre no sistema.

#### Acceptance Criteria

1. WHEN o Controle_Chat ou o Controle_Fotos recebe um arquivo, THE Validador_Upload SHALL determinar o Tipo_Real pelos magic bytes e SHALL comparar o resultado com a Allowlist_Tipos.
2. WHEN o Tipo_Real não pertence à Allowlist_Tipos, THE Backend SHALL responder 400 e SHALL NOT gravar o arquivo.
3. THE Backend SHALL ignorar o `Content-Type` e a extensão enviados pelo cliente na decisão de aceitar o arquivo e SHALL gravar o Tipo_Real na coluna `tipoConteudo`.
4. WHEN um executável (cabeçalho `MZ`, `\x7FELF`, `#!`, Mach-O) é enviado com extensão `.jpg` e `Content-Type: image/jpeg`, THE Validador_Upload SHALL rejeitá-lo.
5. THE Backend SHALL usar como chave de armazenamento um UUID aleatório de 128 bits em hexadecimal e SHALL NOT usar o nome enviado pelo cliente como chave nem como caminho.
6. WHEN o nome original é gravado como metadado de exibição, THE Backend SHALL remover caminho, caracteres de controle e aspas, limitar a 200 caracteres e substituir a extensão pela extensão do Tipo_Real.
7. THE Backend SHALL guardar os bytes de upload somente em colunas do banco e SHALL NOT gravar arquivos de usuário no sistema de arquivos do servidor.
8. THE Backend SHALL entregar arquivos de anexo somente por `GET /api/chat/anexos/{id}`, que exige autenticação.
9. WHEN um Anexo_Chat gravado antes desta spec é entregue, THE Controle_Chat SHALL redetectar o Tipo_Real pelos bytes e SHALL entregar o arquivo como `application/octet-stream` se o tipo detectado não pertencer à Allowlist_Tipos.

### Requirement 3: SEG-3 - Zip bomb e arquivos compactados

**User Story:** Como mantenedor do Nexo, quero rejeitar arquivos compactados, para que uma zip bomb não encha o disco nem a memória.

#### Acceptance Criteria

1. WHEN um arquivo com assinatura de ZIP (`PK\x03\x04`, `PK\x05\x06`, `PK\x07\x08`), RAR (`Rar!`), 7z (`7z\xBC\xAF\x27\x1C`), GZIP (`\x1F\x8B`), BZIP2 (`BZh`), XZ ou TAR é enviado, THE Validador_Upload SHALL rejeitá-lo com resposta 400.
2. WHEN um arquivo tem extensão `.zip`, `.rar`, `.7z`, `.gz`, `.tgz`, `.bz2`, `.xz`, `.tar`, `.jar`, `.docx`, `.xlsx` ou `.pptx`, THE Validador_Upload SHALL rejeitá-lo, mesmo que os bytes pareçam de outro tipo.
3. THE Validador_Upload SHALL decidir a rejeição de compactados sem descompactar nenhum byte do arquivo.
4. WHEN uma zip bomb aninhada é enviada pelo teste, THE Backend SHALL rejeitá-la em menos de 1 segundo e SHALL NOT ocupar disco nem memória proporcional ao tamanho descompactado.

### Requirement 4: SEG-4 - Image bomb

**User Story:** Como mantenedor do Nexo, quero limitar tamanho e dimensões das imagens antes de decodificá-las, para que uma imagem enorme não esgote memória.

#### Acceptance Criteria

1. THE Backend SHALL limitar cada imagem a 5 MB no Anexo_Chat e a 2 MB na Foto_Perfil.
2. WHEN uma imagem é recebida, THE Processador_Imagem SHALL ler largura e altura do cabeçalho do arquivo antes de decodificar qualquer pixel.
3. IF o lado maior da imagem excede 4096 px, THEN THE Processador_Imagem SHALL rejeitar a imagem com resposta 400.
4. IF largura multiplicada por altura excede 12 000 000 pixels, THEN THE Processador_Imagem SHALL rejeitar a imagem com resposta 400.
5. WHEN uma imagem de 20.000 x 20.000 px é enviada pelo teste, THE Backend SHALL rejeitá-la sem alocar um buffer de pixels para ela.
6. THE Processador_Imagem SHALL permitir no máximo 2 decodificações simultâneas e SHALL responder 429 com `Retry-After` quando a fila estiver cheia.
7. IF o cabeçalho da imagem é inválido ou truncado, THEN THE Processador_Imagem SHALL rejeitar a imagem com resposta 400 e SHALL NOT propagar a exceção interna ao cliente.

### Requirement 5: SEG-5 - Remover EXIF e GPS no servidor

**User Story:** Como usuário, quero que minhas fotos percam localização e metadados ao serem enviadas, para que ninguém descubra onde estou a partir do arquivo.

#### Acceptance Criteria

1. WHEN uma imagem JPEG, PNG ou WebP válida é enviada, THE Processador_Imagem SHALL decodificá-la e gravar somente a imagem re-codificada, sem EXIF, GPS, XMP, IPTC, comentários nem dados após o fim da imagem.
2. WHEN um JPEG com marcador EXIF contendo coordenadas GPS é enviado pelo teste, THE Backend SHALL gravar um arquivo em que a busca por `Exif`, `GPS` e `http://ns.adobe.com/xap` não encontra ocorrências.
3. WHEN o EXIF do JPEG original indica orientação diferente de 1, THE Processador_Imagem SHALL aplicar a rotação correspondente aos pixels antes de descartar o EXIF.
4. THE Processador_Imagem SHALL gravar JPEG como JPEG, PNG como PNG e WebP como PNG quando a imagem tem canal alfa ou como JPEG quando não tem, e SHALL gravar o Tipo_Real final na coluna `tipoConteudo`.
5. WHERE a biblioteca de leitura de WebP não está disponível em tempo de execução, THE Validador_Upload SHALL rejeitar WebP com resposta 400.
6. WHERE a propriedade `nexo.upload.sanear-legados` está ativa, THE Backend SHALL reprocessar na inicialização as fotos de perfil gravadas antes desta spec e substituir os bytes pelos bytes limpos, mantendo o mesmo id.

### Requirement 6: SEG-6 - Não virar hospedagem grátis

**User Story:** Como mantenedor do Nexo, quero cota, limite de taxa e acesso autenticado aos arquivos, para que o sistema não seja usado como hospedagem de arquivos.

#### Acceptance Criteria

1. WHEN um usuário sem login pede `GET /api/chat/anexos/{id}`, THE Politica_Backend SHALL responder 401.
2. WHEN um usuário autenticado que não participa da conversa pede `GET /api/chat/anexos/{id}`, THE Controle_Chat SHALL responder 404.
3. IF a soma dos bytes dos Anexo_Chat enviados por um usuário mais o novo envio excede a Cota_Upload, THEN THE Controle_Chat SHALL rejeitar o envio com resposta 413 e a mensagem "Cota de arquivos esgotada. Apague mensagens com anexos para liberar espaço." e SHALL NOT gravar a mensagem nem o anexo.
4. THE Controle_Chat SHALL manter o Limite_Taxa de 20 envios com anexo por minuto por usuário e SHALL acrescentar o limite de 100 envios com anexo por hora por usuário.
5. THE Controle_Fotos SHALL limitar a 10 envios de Foto_Perfil por 10 minutos por usuário e SHALL responder 429 com `Retry-After` ao exceder.
6. THE Controle_Fotos SHALL limitar a 300 leituras de `GET /api/fotos/{id}` por minuto por IP e SHALL responder 429 com `Retry-After` ao exceder.
7. WHEN `GET /api/fotos/{id}` recebe `Sec-Fetch-Site: cross-site`, THE Controle_Fotos SHALL responder 403, e SHALL continuar servindo requisições `same-origin`, `same-site`, `none` e sem o cabeçalho.
8. THE Controle_Fotos SHALL incluir `Cross-Origin-Resource-Policy: same-site` e SHALL NOT incluir `Access-Control-Allow-Origin` na resposta de `GET /api/fotos/{id}`.
9. WHEN o dono de um anexo chama `DELETE /api/chat/anexos/{id}`, THE Controle_Chat SHALL apagar o anexo, distribuir o evento aos participantes e responder 204.
10. IF quem chama `DELETE /api/chat/anexos/{id}` não é o remetente da mensagem, THEN THE Controle_Chat SHALL responder 404 e SHALL NOT apagar nada.
11. WHEN o remetente apaga uma mensagem com anexos, THE Controle_Chat SHALL apagar os anexos e liberar a Cota_Upload.
12. WHEN o usuário chama `DELETE /api/usuarios/me/foto`, THE Backend SHALL apagar a Foto_Perfil do usuário.
13. THE Frontend SHALL exibir a mensagem devolvida pelo servidor quando um envio for recusado por cota, taxa, tipo, tamanho ou dimensões.

### Requirement 7: SEG-7 - PDF e anexo não viram phishing

**User Story:** Como aluno, professor ou diretor, quero que anexos nunca abram como página dentro do Nexo, para que ninguém use um arquivo para imitar uma tela de login.

#### Acceptance Criteria

1. WHEN um arquivo declarado como PDF é enviado, THE Validador_Upload SHALL aceitá-lo somente se os 5 primeiros bytes forem `%PDF-` e se `%%EOF` aparecer nos últimos 1024 bytes.
2. WHEN um arquivo HTML renomeado para `.pdf` e declarado `application/pdf` é enviado pelo teste, THE Validador_Upload SHALL rejeitá-lo.
3. WHEN o conteúdo de um PDF contém, em texto claro, `/Launch`, `/JavaScript`, `/JS` ou `/EmbeddedFile`, THE Validador_Upload SHALL rejeitá-lo.
4. THE Controle_Chat SHALL entregar todo Anexo_Chat com `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` e `Content-Type` igual ao Tipo_Real gravado.
5. THE Backend SHALL NOT entregar arquivo de usuário com `Content-Type` `text/html`, `application/xhtml+xml`, `image/svg+xml` ou `text/xml`.
6. THE Controle_Fotos SHALL entregar a Foto_Perfil com `Content-Type` igual ao Tipo_Real gravado, `nosniff` e `Content-Security-Policy: sandbox`, e SHALL entregá-la sem `Content-Disposition: attachment`, porque ela só é exibida em `<img>`.
7. THE Frontend SHALL exibir PDF e demais arquivos do chat somente como cartão de download e SHALL exibir inline apenas imagem (por `<img>` com object URL) e áudio (por `<audio>` com object URL).
8. WHEN o Backend entrega um anexo cujo nome contém quebras de linha, aspas ou caracteres não ASCII, THE Controle_Chat SHALL codificar o nome no `Content-Disposition` pelo formato RFC 6266 (`filename*`).
9. THE Nginx SHALL usar em `docker/frontend/security-headers.conf` uma política `img-src` e `media-src` que inclua `blob:`, igual à do `SecurityConfig`, e `client_max_body_size 16m` em `docker/frontend/nginx.conf`.

### Requirement 8: Requisitos não funcionais

**User Story:** Como mantenedor do Nexo, quero testes e documentação para esta spec, para que as proteções não regridam.

#### Acceptance Criteria

1. THE Backend SHALL ter testes automatizados que usem Arquivo_Malicioso_Teste gerado em memória para: SVG com script, executável com extensão `.jpg`, poliglota (JPEG com HTML anexado), zip bomb aninhada, imagem de 20.000 px, JPEG com GPS no EXIF e HTML renomeado para `.pdf`.
2. THE Backend SHALL executar esses testes somente no perfil de teste e SHALL NOT incluir Arquivo_Malicioso_Teste como recurso versionado.
3. THE Backend SHALL gerar a imagem de 20.000 px no teste como arquivo PNG comprimido de poucos kilobytes, sem alocar o buffer de pixels completo.
4. WHEN `mvnw test` é executado em `backend/`, THE Backend SHALL concluir sem falhas.
5. WHEN `npm run test:ci` é executado em `nexo/`, THE Frontend SHALL concluir sem falhas.
6. WHEN `npm run build` é executado em `nexo/`, THE Frontend SHALL concluir sem erros.
7. THE Backend SHALL registrar em log de aviso cada rejeição de upload com usuário, motivo e Tipo_Real detectado, e SHALL NOT registrar o conteúdo do arquivo nem o nome original sem remover quebras de linha.
8. THE Documentacao_Projeto SHALL descrever as proteções de upload, os limites, as decisões desta spec e a exceção das fotos públicas.
9. THE Backend SHALL ler os limites (`nexo.upload.*`) de propriedades com os valores padrão desta spec, para que os testes possam reduzi-los.

## Fora de escopo

- Antivírus real (ClamAV ou similar): o projeto não tem um e a spec não cria infraestrutura nova. A allowlist, o re-encode e a entrega como `attachment` reduzem o risco de arquivo malicioso, mas não detectam malware dentro de um PDF ou áudio válido.
- Sanitização profunda de PDF e de áudio. A spec valida assinatura e rejeita marcadores ativos em texto claro; não reescreve o arquivo.
- Suporte a DOCX, XLSX, PPTX e outros formatos baseados em ZIP. Ficam bloqueados, o que muda o comportamento atual do chat. Se a escola precisar deles, é uma spec nova com limites de descompactação.
- Troca das fotos de perfil por entrega autenticada (blob com token). Registrado como evolução futura, ver "Riscos".
- Upload de conteúdos de aula, de matéria e de atividades, que não existe hoje.
- Armazenamento em disco ou em serviço de objetos.
- Teste de penetração contra produção. Todos os arquivos maliciosos existem só dentro de testes automatizados.

## Riscos

- **Quebra de uso no chat.** Quem hoje envia DOCX, ZIP, GIF ou TXT pelo chat passa a ser recusado. Mitigação: mensagem clara e `accept` no seletor de arquivos.
- **Falso positivo em PDF.** `%%EOF` nos últimos 1024 bytes e a busca por `/JS` em texto claro podem recusar PDFs legítimos incomuns (por exemplo, com lixo ao final ou com a palavra `/JS` em metadados). Mitigação: mensagem orienta a reexportar o PDF; os limites ficam em constante fácil de ajustar.
- **Dependência nova (`imageio-webp`).** Aumenta a superfície de parsing em código de terceiros. Mitigação: o cabeçalho é lido pelo mesmo plugin só depois de uma checagem própria de tamanho e dimensões RIFF, o decodificador roda limitado a 2 simultâneos e a falha do plugin rejeita o arquivo.
- **Perda de ICC e de animação.** O re-encode descarta perfil de cor e animação (APNG e WebP animado viram imagem estática). Aceitável para fotos.
- **JPEG CMYK e formatos exóticos.** O `ImageIO` do JDK não lê JPEG CMYK; esses arquivos serão rejeitados com mensagem de formato inválido.
- **Fotos de perfil continuam públicas por link.** Quem tem a URL (UUID de 128 bits) vê a foto sem login. Mitigações: id imprevisível, bloqueio de cross-site e CORP. Risco residual: URL vazada continua válida enquanto a foto não for trocada.
- **Cota por soma exige consulta extra.** A soma de `tamanho` por remetente junta `chat_anexos` e `chat_mensagens`; sem índice, fica lenta. Mitigação: índice em `chat_mensagens.remetente_id` (verificar se já existe) e consulta agregada única.
- **Limite de taxa em memória.** `JanelaDeTentativas` vive no processo; com mais de uma instância o limite é por instância.
- **Cliente antigo em cache (PWA).** Um service worker antigo pode oferecer GIF no seletor; o servidor recusa e o cliente mostra a mensagem do servidor.

## Verificação

- Testes de backend com Arquivo_Malicioso_Teste (Requirement 8.1) e `mvnw test` verde.
- `npm run test:ci` e `npm run build` verdes.
- Verificação manual em ambiente local ou de teste, nunca em produção: enviar pelo chat um PNG válido, um PDF válido, um áudio gravado e um SVG; abrir `GET /api/chat/anexos/{id}` sem token e conferir 401; trocar a foto de perfil e conferir que `/api/fotos/{id}` abre em `<img>` e exibe `nosniff`, CSP `sandbox` e CORP.
- Resultado por requisito: OK / FALHOU / NÃO TESTADO, registrado na Documentacao_Projeto.
