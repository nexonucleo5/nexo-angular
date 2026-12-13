package com.nexo.upload;

import com.nexo.api.ApiException;
import com.nexo.domain.FotoPerfil;
import com.nexo.repository.FotoPerfilRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;

/**
 * Reprocessa as fotos de perfil gravadas antes da validação de upload (podem ter EXIF e
 * GPS). Só roda com {@code nexo.upload.sanear-legados=true}; as fotos mantêm o mesmo id,
 * então a URL guardada no usuário continua valendo. Lotes de 20 para não carregar
 * muitos bytes de uma vez. A foto que não passa na validação é contada e deixada como está.
 */
@Component
@ConditionalOnProperty(name = "nexo.upload.sanear-legados", havingValue = "true")
public class SaneamentoUploadsLegados implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SaneamentoUploadsLegados.class);
    static final int LOTE = 20;

    private final FotoPerfilRepository fotos;
    private final ValidadorUpload validador;
    private final TransactionTemplate tx;

    public SaneamentoUploadsLegados(FotoPerfilRepository fotos, ValidadorUpload validador, TransactionTemplate tx) {
        this.fotos = fotos;
        this.validador = validador;
        this.tx = tx;
    }

    @Override
    public void run(ApplicationArguments args) {
        int[] total = executar();
        log.warn("Saneamento de fotos legadas: limpas={} recusadas={}", total[0], total[1]);
    }

    /** @return {limpas, recusadas} */
    int[] executar() {
        int limpas = 0;
        int recusadas = 0;
        // Os ids são lidos antes, em páginas, e cada foto é reprocessada na própria transação:
        // a paginação não é afetada pela troca dos bytes.
        for (int pagina = 0; ; pagina++) {
            Page<FotoPerfil> lote = fotos.findAll(PageRequest.of(pagina, LOTE, org.springframework.data.domain.Sort.by("id")));
            for (FotoPerfil f : lote) {
                try {
                    ArquivoValidado v = validador.validar(f.getUsuarioId(), f.getDados(), "foto", f.getTipoConteudo(),
                            Politica.FOTO_PERFIL);
                    tx.executeWithoutResult(s -> {
                        fotos.deleteById(f.getId());
                        fotos.flush();
                        fotos.save(new FotoPerfil(f.getId(), f.getUsuarioId(), v.tipo().mime(), v.bytes(), Instant.now()));
                    });
                    limpas++;
                } catch (ApiException e) {
                    recusadas++;
                }
            }
            if (!lote.hasNext()) break;
        }
        return new int[]{limpas, recusadas};
    }
}
