package com.nexo;

import com.fasterxml.jackson.databind.JsonNode;
import com.nexo.repository.FotoPerfilRepository;
import com.nexo.upload.ArquivosMaliciososDeTeste;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Envio e entrega da foto de perfil. O ponto central é que o formato sai do
 * conteúdo do arquivo, não do Content-Type que o cliente declarou: os bytes
 * voltam depois em /api/fotos/{id}, público e na mesma origem da aplicação.
 */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-foto;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true"
})
class FotoPerfilTest extends TesteApiBase {

    @Autowired
    private FotoPerfilRepository fotos;

    private static byte[] pngValido() {
        return ArquivosMaliciososDeTeste.png(8, 8);
    }

    private String enviar(String login, String nome, String tipo, byte[] dados) throws Exception {
        return mvc.perform(multipart("/api/usuarios/me/foto")
                        .file(new MockMultipartFile("arquivo", nome, tipo, dados))
                        .header(HttpHeaders.AUTHORIZATION, bearer(login)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
    }

    private void recusar(String login, String nome, String tipo, byte[] dados) throws Exception {
        long antes = fotos.count();
        mvc.perform(multipart("/api/usuarios/me/foto")
                        .file(new MockMultipartFile("arquivo", nome, tipo, dados))
                        .header(HttpHeaders.AUTHORIZATION, bearer(login)))
                .andExpect(status().isBadRequest());
        assertThat(fotos.count()).as("nada é gravado quando a foto é recusada").isEqualTo(antes);
    }

    @Test
    @DisplayName("arquivo que não é imagem é recusado mesmo declarando image/png")
    void conteudoFalsificado() throws Exception {
        var html = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
        recusar("aluno", "foto.png", "image/png", html);
    }

    @Test
    @DisplayName("SVG com script, com ou sem BOM, é recusado mesmo declarando image/png")
    void svgRecusado() throws Exception {
        recusar("aluno", "foto.png", "image/png", ArquivosMaliciososDeTeste.svgComScript(false));
        recusar("aluno", "foto.png", "image/png", ArquivosMaliciososDeTeste.svgComScript(true));
    }

    @Test
    @DisplayName("executável com nome .jpg é recusado")
    void executavelRecusado() throws Exception {
        recusar("aluno", "foto.jpg", "image/jpeg", ArquivosMaliciososDeTeste.executavelComoJpg());
    }

    @Test
    @DisplayName("imagem de 20.000 x 20.000 px é recusada pelo cabeçalho")
    void imagemGigante() throws Exception {
        recusar("aluno", "foto.png", "image/png", ArquivosMaliciososDeTeste.pngGigante(20_000));
    }

    @Test
    @DisplayName("PNG real é aceito mesmo declarado como octet-stream")
    void tipoDetectadoPeloConteudo() throws Exception {
        enviar("professor", "x.bin", "application/octet-stream", pngValido());
    }

    @Test
    @DisplayName("tipo declarado falso: grava o tipo real")
    void gravaTipoReal() throws Exception {
        JsonNode usuario = json.readTree(enviar("professor", "x.png", "image/gif",
                ArquivosMaliciososDeTeste.jpeg(8, 8)));
        String id = usuario.get("foto").asText().substring("/api/fotos/".length());
        assertThat(id).matches("[0-9a-f]{32}");
        assertThat(fotos.findById(id).orElseThrow().getTipoConteudo()).isEqualTo("image/jpeg");
    }

    @Test
    @DisplayName("foto com EXIF e GPS é gravada sem EXIF, GPS e XMP")
    void removeExifEGps() throws Exception {
        JsonNode usuario = json.readTree(enviar("diretor", "gps.jpg", "image/jpeg",
                ArquivosMaliciososDeTeste.jpegComExif(8, 8, 1, true)));
        String id = usuario.get("foto").asText().substring("/api/fotos/".length());
        String gravado = new String(fotos.findById(id).orElseThrow().getDados(), StandardCharsets.ISO_8859_1);
        assertThat(gravado).doesNotContain("Exif", "GPS", "http://ns.adobe.com/xap");
    }

    @Test
    @DisplayName("JPEG poliglota é gravado sem o script do final")
    void poliglota() throws Exception {
        JsonNode usuario = json.readTree(enviar("diretor", "p.jpg", "image/jpeg",
                ArquivosMaliciososDeTeste.jpegPoliglota()));
        String id = usuario.get("foto").asText().substring("/api/fotos/".length());
        String gravado = new String(fotos.findById(id).orElseThrow().getDados(), StandardCharsets.ISO_8859_1);
        assertThat(gravado).doesNotContain("<script");
    }

    @Test
    @DisplayName("a foto é servida com o tipo detectado, cache longo e cabeçalhos de segurança, sem exigir token")
    void entregaDaFoto() throws Exception {
        JsonNode usuario = json.readTree(enviar("diretor", "x.png", "image/png", pngValido()));
        String url = usuario.get("foto").asText();
        assertThat(url).startsWith("/api/fotos/");
        // Sem Authorization de propósito: <img src> não envia o cabeçalho.
        var resposta = mvc.perform(get(url))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andReturn().getResponse();
        assertThat(resposta.getHeader(HttpHeaders.CACHE_CONTROL))
                .as("o id é um UUID que muda a cada envio, então a imagem pode ser cacheada, só no navegador")
                .contains("immutable", "private");
        assertThat(resposta.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(resposta.getHeaders("Content-Security-Policy")).anyMatch(h -> h.contains("sandbox"));
        assertThat(resposta.getHeader("Cross-Origin-Resource-Policy")).isEqualTo("same-site");
        assertThat(resposta.getHeader("Access-Control-Allow-Origin")).isNull();
    }

    @Test
    @DisplayName("Sec-Fetch-Site cross-site recebe 403; same-origin e sem o cabeçalho recebem 200")
    void hotlinkBloqueado() throws Exception {
        String url = json.readTree(enviar("diretor", "x.png", "image/png", pngValido())).get("foto").asText();
        mvc.perform(get(url).header("Sec-Fetch-Site", "cross-site")).andExpect(status().isForbidden());
        mvc.perform(get(url).header("Sec-Fetch-Site", "same-origin")).andExpect(status().isOk());
        mvc.perform(get(url)).andExpect(status().isOk());
    }

    @Test
    @DisplayName("id de foto inexistente devolve 404")
    void fotoInexistente() throws Exception {
        mvc.perform(get("/api/fotos/nao-existe")).andExpect(status().isNotFound());
    }
}
