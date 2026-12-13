package com.nexo;

import com.fasterxml.jackson.databind.JsonNode;
import com.nexo.upload.ArquivosMaliciososDeTeste;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;

import com.nexo.repository.ChatMensagemRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SEG-6: cota de bytes por usuário (baixada para 3000 bytes só neste teste). */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-seg-cota;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true",
        "nexo.upload.cota-bytes-por-usuario=3000"
})
class SegurancaUploadCotaTest extends TesteApiBase {

    @Autowired
    private ChatMensagemRepository mensagens;

    private long diretor() throws Exception {
        return autenticar("diretor", SENHA_PADRAO).get("usuario").get("id").asLong();
    }

    private org.springframework.test.web.servlet.ResultActions enviarPdf(int bytes) throws Exception {
        return mvc.perform(multipart("/api/chat/" + diretor() + "/mensagens")
                .file(new MockMultipartFile("arquivos", "a.pdf", "application/pdf", ArquivosMaliciososDeTeste.pdfDeTamanho(bytes)))
                .header(HttpHeaders.AUTHORIZATION, bearer("professor")));
    }

    @Test
    @DisplayName("passou da cota: 413 sem gravar a mensagem; apagar a mensagem libera a cota")
    void cotaEsgotadaELiberada() throws Exception {
        JsonNode primeira = json.readTree(enviarPdf(2000).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long antes = mensagens.count();
        enviarPdf(1500).andExpect(status().isPayloadTooLarge());
        assertThat(mensagens.count()).as("a mensagem recusada não é gravada").isEqualTo(antes);
        enviarPdf(900).andExpect(status().isOk());
        enviarPdf(200).andExpect(status().isPayloadTooLarge());
        mvc.perform(delete("/api/chat/mensagens/" + primeira.get("id").asLong())
                .header(HttpHeaders.AUTHORIZATION, bearer("professor"))).andExpect(status().isNoContent());
        enviarPdf(1500).andExpect(status().isOk());
    }
}
