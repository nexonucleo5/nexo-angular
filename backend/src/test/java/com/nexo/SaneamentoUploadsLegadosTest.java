package com.nexo;

import com.nexo.domain.FotoPerfil;
import com.nexo.repository.FotoPerfilRepository;
import com.nexo.upload.ArquivosMaliciososDeTeste;
import com.nexo.upload.SaneamentoUploadsLegados;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.test.context.TestPropertySource;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/** SEG-5: saneamento opcional de fotos legadas (ligado por propriedade só neste teste). */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste-seg-saneamento;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "nexo.seed.enabled=true",
        "nexo.upload.sanear-legados=true"
})
class SaneamentoUploadsLegadosTest extends TesteApiBase {

    @Autowired
    private FotoPerfilRepository fotos;
    @Autowired
    private SaneamentoUploadsLegados saneamento;

    @Test
    @DisplayName("foto legada com EXIF e GPS fica limpa e mantém o mesmo id; a inválida é deixada como está")
    void saneiaFotosLegadas() throws Exception {
        String boa = "b".repeat(32);
        String ruim = "c".repeat(32);
        fotos.save(new FotoPerfil(boa, 987_001L, "image/jpeg",
                ArquivosMaliciososDeTeste.jpegComExif(16, 16, 1, true), Instant.now()));
        byte[] invalida = "<html>nao e imagem</html>".getBytes(StandardCharsets.UTF_8);
        fotos.save(new FotoPerfil(ruim, 987_002L, "image/png", invalida, Instant.now()));
        saneamento.run(null);
        FotoPerfil limpa = fotos.findById(boa).orElseThrow();
        assertThat(new String(limpa.getDados(), StandardCharsets.ISO_8859_1)).doesNotContain("Exif", "GPS", "xap");
        assertThat(limpa.getUsuarioId()).isEqualTo(987_001L);
        assertThat(fotos.findById(ruim).orElseThrow().getDados()).isEqualTo(invalida);
    }
}