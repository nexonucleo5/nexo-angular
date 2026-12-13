package com.nexo;

import com.fasterxml.jackson.databind.JsonNode;
import com.nexo.domain.ChatAnexo;
import com.nexo.repository.ChatAnexoRepository;
import com.nexo.repository.ChatMensagemRepository;
import com.nexo.upload.ArquivosMaliciososDeTeste;
import com.nexo.upload.SaneamentoUploadsLegados;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.TestPropertySource;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SEG-1 a SEG-7 no chat: o que entra, o que é recusado, o que sai gravado e como é entregue. */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-seg-upload;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true"
})
class SegurancaUploadTest extends TesteApiBase {

    @Autowired
    private ChatAnexoRepository anexos;
    @Autowired
    private ChatMensagemRepository mensagens;
    @Autowired
    private ApplicationContext contexto;

    private long idDe(String login) throws Exception {
        return autenticar(login, SENHA_PADRAO).get("usuario").get("id").asLong();
    }

    private static MockMultipartFile arq(String nome, String tipo, byte[] dados) {
        return new MockMultipartFile("arquivos", nome, tipo, dados);
    }

    private JsonNode enviar(String de, long para, MockMultipartFile... arquivos) throws Exception {
        var req = multipart("/api/chat/" + para + "/mensagens");
        for (var a : arquivos) req.file(a);
        req.header(HttpHeaders.AUTHORIZATION, bearer(de));
        return json.readTree(mvc.perform(req).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private void recusar(String de, long para, MockMultipartFile arquivo) throws Exception {
        long mensagensAntes = mensagens.count();
        long anexosAntes = anexos.count();
        mvc.perform(multipart("/api/chat/" + para + "/mensagens").file(arquivo)
                        .header(HttpHeaders.AUTHORIZATION, bearer(de)))
                .andExpect(status().isBadRequest());
        assertThat(mensagens.count()).as("nenhuma mensagem gravada").isEqualTo(mensagensAntes);
        assertThat(anexos.count()).as("nenhum anexo gravado").isEqualTo(anexosAntes);
    }

    private ChatAnexo gravado(JsonNode msg, int indice) {
        return anexos.findById(msg.get("anexos").get(indice).get("id").asText()).orElseThrow();
    }

    @Test
    @DisplayName("PNG, PDF e áudio válidos são aceitos, com tipo real, nome sanitizado e chave aleatória")
    void aceitaValidos() throws Exception {
        long diretor = idDe("diretor");
        JsonNode msg = enviar("professor", diretor,
                arq("..\\..\\C:\\fakepath\\relatório\"final\".pdf", "image/gif",
                        ArquivosMaliciososDeTeste.pdfMinimo()),
                arq("foto.png", "text/html", ArquivosMaliciososDeTeste.png(8, 8)),
                arq("voz", "application/octet-stream", ArquivosMaliciososDeTeste.audioWebm()));
        assertThat(msg.get("anexos")).hasSize(3);
        assertThat(gravado(msg, 0).getTipoConteudo()).isEqualTo("application/pdf");
        assertThat(gravado(msg, 1).getTipoConteudo()).isEqualTo("image/png");
        assertThat(gravado(msg, 2).getTipoConteudo()).isEqualTo("audio/webm");
        for (int i = 0; i < 3; i++) {
            ChatAnexo a = gravado(msg, i);
            assertThat(a.getId()).matches("[0-9a-f]{32}");
            assertThat(a.getNome()).doesNotContain("\"", "\\", "/", "..");
        }
        assertThat(gravado(msg, 2).getNome()).isEqualTo("voz.webm");
    }

    @Test
    @DisplayName("SVG, ZIP, DOCX, GIF e executável são recusados e nada é gravado")
    void formatosProibidos() throws Exception {
        long diretor = idDe("diretor");
        recusar("professor", diretor, arq("a.png", "image/png", ArquivosMaliciososDeTeste.svgComScript(false)));
        recusar("professor", diretor, arq("a.png", "image/png", ArquivosMaliciososDeTeste.svgComScript(true)));
        recusar("professor", diretor, arq("a.zip", "application/zip", ArquivosMaliciososDeTeste.zipBombAninhada(2)));
        recusar("professor", diretor, arq("a.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                ArquivosMaliciososDeTeste.zipBombAninhada(1)));
        recusar("professor", diretor, arq("a.jpg", "image/jpeg", ArquivosMaliciososDeTeste.executavelComoJpg()));
        recusar("professor", diretor, arq("a.gif", "image/gif", "GIF89a\u0001\u0000\u0001\u0000"
                .getBytes(StandardCharsets.ISO_8859_1)));
        recusar("professor", diretor, arq("boleto.pdf", "application/pdf", ArquivosMaliciososDeTeste.htmlComoPdf()));
        recusar("professor", diretor, arq("a.pdf", "application/pdf",
                ArquivosMaliciososDeTeste.pdfComMarcador("/JavaScript (app.alert(1))")));
    }

    @Test
    @DisplayName("zip bomb aninhada é recusada em menos de 1 segundo, sem abrir o zip")
    void zipBomb() throws Exception {
        long diretor = idDe("diretor");
        byte[] bomba = ArquivosMaliciososDeTeste.zipBombAninhada(5);
        assertThat(bomba.length).isLessThan(100 * 1024);
        String professor = bearer("professor");
        long inicio = System.nanoTime();
        mvc.perform(multipart("/api/chat/" + diretor + "/mensagens").file(arq("a.pdf", "application/pdf", bomba))
                .header(HttpHeaders.AUTHORIZATION, professor)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/usuarios/me/foto").file(new MockMultipartFile("arquivo", "a.png", "image/png", bomba))
                .header(HttpHeaders.AUTHORIZATION, professor)).andExpect(status().isBadRequest());
        assertThat((System.nanoTime() - inicio) / 1_000_000).isLessThan(1000);
    }

    @Test
    @DisplayName("imagem de 20.000 x 20.000 px é recusada com 400")
    void imageBomb() throws Exception {
        recusar("professor", idDe("diretor"), arq("a.png", "image/png", ArquivosMaliciososDeTeste.pngGigante(20_000)));
    }

    @Test
    @DisplayName("imagem do chat sai sem EXIF, GPS e XMP, e o poliglota sai sem o script")
    void limpaMetadados() throws Exception {
        long diretor = idDe("diretor");
        JsonNode msg = enviar("professor", diretor,
                arq("gps.jpg", "image/jpeg", ArquivosMaliciososDeTeste.jpegComExif(16, 16, 1, true)),
                arq("p.jpg", "image/jpeg", ArquivosMaliciososDeTeste.jpegPoliglota()),
                arq("t.png", "image/png", ArquivosMaliciososDeTeste.pngComMetadados(8, 8)));
        for (int i = 0; i < 3; i++) {
            String texto = new String(gravado(msg, i).getDados(), StandardCharsets.ISO_8859_1);
            assertThat(texto).doesNotContain("Exif", "GPS", "http://ns.adobe.com/xap", "<script");
        }
        assertThat(msg.get("anexos").get(0).get("tamanho").asLong()).isEqualTo(gravado(msg, 0).getDados().length);
    }

    @Test
    @DisplayName("anexo exige login, é entregue como download seguro e só aos participantes")
    void entregaDoAnexo() throws Exception {
        long diretor = idDe("diretor");
        JsonNode msg = enviar("professor", diretor, arq("laudo.pdf", "application/pdf",
                ArquivosMaliciososDeTeste.pdfMinimo()));
        String id = msg.get("anexos").get(0).get("id").asText();
        mvc.perform(get("/api/chat/anexos/" + id)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/chat/anexos/" + id).header(HttpHeaders.AUTHORIZATION, bearer("aluno")))
                .andExpect(status().isNotFound());
        MockHttpServletResponse r = mvc.perform(get("/api/chat/anexos/" + id)
                        .header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertThat(r.getContentType()).isEqualTo("application/pdf");
        assertThat(r.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(r.getHeaders("Content-Security-Policy")).anyMatch(h -> h.contains("sandbox"));
        assertThat(r.getHeader(HttpHeaders.CONTENT_DISPOSITION)).startsWith("attachment").contains("laudo.pdf");
    }

    @Test
    @DisplayName("dado legado text/html gravado direto no banco sai como application/octet-stream e attachment")
    void legadoNaoViraTipoAtivo() throws Exception {
        long diretor = idDe("diretor");
        JsonNode msg = enviar("professor", diretor, arq("ok.pdf", "application/pdf", ArquivosMaliciososDeTeste.pdfMinimo()));
        long mensagemId = msg.get("id").asLong();
        anexos.save(new ChatAnexo("a".repeat(32), mensagemId, "x\"y\r\nz.html", "text/html",
                "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8), Instant.now()));
        MockHttpServletResponse r = mvc.perform(get("/api/chat/anexos/" + "a".repeat(32))
                        .header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertThat(r.getContentType()).isEqualTo("application/octet-stream");
        String disp = r.getHeader(HttpHeaders.CONTENT_DISPOSITION);
        assertThat(disp).startsWith("attachment").doesNotContain("\"", "\r", "\n");
        assertThat(r.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
    }

    @Test
    @DisplayName("DELETE /api/chat/anexos/{id}: 204 ao dono, 404 a outro; sem texto nem anexos a mensagem some")
    void apagarAnexo() throws Exception {
        long diretor = idDe("diretor");
        long professor = idDe("professor");
        JsonNode msg = enviar("professor", diretor,
                arq("a.pdf", "application/pdf", ArquivosMaliciososDeTeste.pdfMinimo()),
                arq("b.png", "image/png", ArquivosMaliciososDeTeste.png(8, 8)));
        String a = msg.get("anexos").get(0).get("id").asText();
        String b = msg.get("anexos").get(1).get("id").asText();
        mvc.perform(delete("/api/chat/anexos/" + a)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/chat/anexos/" + a).header(HttpHeaders.AUTHORIZATION, bearer("diretor")))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/chat/anexos/" + a).header(HttpHeaders.AUTHORIZATION, bearer("aluno")))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/chat/anexos/" + a).header(HttpHeaders.AUTHORIZATION, bearer("professor")))
                .andExpect(status().isNoContent());
        assertThat(anexos.existsById(a)).isFalse();
        assertThat(anexos.existsById(b)).isTrue();
        mvc.perform(delete("/api/chat/anexos/" + a).header(HttpHeaders.AUTHORIZATION, bearer("professor")))
                .andExpect(status().isNotFound());
        long id = msg.get("id").asLong();
        mvc.perform(delete("/api/chat/anexos/" + b).header(HttpHeaders.AUTHORIZATION, bearer("professor")))
                .andExpect(status().isNoContent());
        assertThat(mensagens.existsById(id)).as("mensagem sem texto e sem anexos some").isFalse();
        assertThat(professor).isPositive();
    }

    @Test
    @DisplayName("fotos continuam públicas, anexos exigem login")
    void regrasDeAcesso() throws Exception {
        mvc.perform(get("/api/fotos/inexistente")).andExpect(status().isNotFound());
        mvc.perform(get("/api/chat/anexos/inexistente")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("saneamento de legados fica desligado por padrão")
    void saneamentoDesligadoPorPadrao() {
        assertThat(contexto.getBeanNamesForType(SaneamentoUploadsLegados.class)).isEmpty();
    }
}
