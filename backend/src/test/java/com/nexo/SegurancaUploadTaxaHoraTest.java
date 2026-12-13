package com.nexo;

import com.nexo.upload.ArquivosMaliciososDeTeste;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SEG-6: o limite por hora de envios com anexo (baixado para 3 só neste teste). */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-seg-taxa-hora;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true",
        "nexo.upload.chat-envios-por-minuto=1000",
        "nexo.upload.chat-envios-por-hora=3"
})
class SegurancaUploadTaxaHoraTest extends TesteApiBase {

    @Test
    @DisplayName("o 4º envio de anexo na hora recebe 429")
    void chatPorHora() throws Exception {
        long diretor = autenticar("diretor", SENHA_PADRAO).get("usuario").get("id").asLong();
        String professor = bearer("professor");
        for (int i = 0; i < 3; i++) {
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
}