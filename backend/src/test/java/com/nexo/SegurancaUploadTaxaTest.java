package com.nexo;

import com.nexo.upload.ArquivosMaliciososDeTeste;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SEG-6: limites de taxa (chat 20/min e 100/h, foto 10 por janela, leitura de foto por IP). */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-seg-taxa;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true",
        "nexo.upload.foto-leituras-por-minuto-ip=5"
})
class SegurancaUploadTaxaTest extends TesteApiBase {

    @Test
    @DisplayName("o 21º envio de anexo no minuto recebe 429 com Retry-After")
    void chatPorMinuto() throws Exception {
        long diretor = autenticar("diretor", SENHA_PADRAO).get("usuario").get("id").asLong();
        String professor = bearer("professor");
        for (int i = 0; i < 20; i++) {
            mvc.perform(multipart("/api/chat/" + diretor + "/mensagens")
                            .file(new MockMultipartFile("arquivos", "a.pdf", "application/pdf", ArquivosMaliciososDeTeste.pdfMinimo()))
                            .header(HttpHeaders.AUTHORIZATION, professor))
                    .andExpect(status().isOk());
        }
        mvc.perform(multipart("/api/chat/" + diretor + "/mensagens")
                        .file(new MockMultipartFile("arquivos", "a.pdf", "application/pdf", ArquivosMaliciososDeTeste.pdfMinimo()))
                        .header(HttpHeaders.AUTHORIZATION, professor))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    @DisplayName("o 11º envio de foto em 10 minutos recebe 429")
    void fotoPorJanela() throws Exception {
        String aluno = bearer("aluno");
        for (int i = 0; i < 10; i++) {
            mvc.perform(multipart("/api/usuarios/me/foto")
                            .file(new MockMultipartFile("arquivo", "f.png", "image/png", ArquivosMaliciososDeTeste.png(8, 8)))
                            .header(HttpHeaders.AUTHORIZATION, aluno))
                    .andExpect(status().isOk());
        }
        mvc.perform(multipart("/api/usuarios/me/foto")
                        .file(new MockMultipartFile("arquivo", "f.png", "image/png", ArquivosMaliciososDeTeste.png(8, 8)))
                        .header(HttpHeaders.AUTHORIZATION, aluno))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    @DisplayName("a leitura de foto além do limite por IP recebe 429 com Retry-After")
    void leituraPorIp() throws Exception {
        for (int i = 0; i < 5; i++) {
            mvc.perform(get("/api/fotos/nao-existe")).andExpect(status().isNotFound());
        }
        mvc.perform(get("/api/fotos/nao-existe")).andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }
}
