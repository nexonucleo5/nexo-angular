package com.nexo.upload;

import com.nexo.api.ApiException;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.LongRange;
import net.jqwik.api.constraints.Size;
import org.springframework.http.HttpHeaders;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/** Propriedades 10 a 14 do design: PDF, cota, hotlink, cabeçalhos de entrega e dado legado. */
class EntregaEPoliticasPropertyTest {

    private static final UploadConfig CONFIG = UploadConfig.padrao();
    private static final ValidadorUpload VALIDADOR = new ValidadorUpload(new ProcessadorImagem(CONFIG), CONFIG);
    private static final String[] MARCADORES = {"/Launch", "/JavaScript", "/JS", "/EmbeddedFile"};

    // ── Property 10 ─────────────────────────────────────────────────────────

    @Provide
    Arbitrary<byte[]> candidatosAPdf() {
        Arbitrary<String> cabeca = Arbitraries.of("%PDF-1.4\n", "%PDF-", "<html>", "texto", "%PDF", "");
        Arbitrary<String> corpo = Arbitraries.strings().alpha().ofMaxLength(1800);
        Arbitrary<String> marcador = Arbitraries.of("", "", "", "/Launch", "/JavaScript", "/JS", "/EmbeddedFile");
        Arbitrary<String> fim = Arbitraries.of("%%EOF", "%%EOF\n", "", "%EOF");
        return Combinators.combine(cabeca, corpo, marcador, fim)
                .as((h, c, m, f) -> (h + c + m + "\n" + f).getBytes(StandardCharsets.ISO_8859_1));
    }

    // Feature: nexo-seguranca-upload, Property 10: PDF só com assinatura, fim e sem marcadores ativos
    @Property(tries = 100)
    void pdfSoComAssinaturaFimESemMarcadores(@ForAll("candidatosAPdf") byte[] dados) {
        String s = new String(dados, StandardCharsets.ISO_8859_1);
        int inicioJanela = Math.max(0, s.length() - 1024);
        boolean esperado = s.startsWith("%PDF-") && s.indexOf("%%EOF", inicioJanela) >= 0
                && List.of(MARCADORES).stream().noneMatch(s::contains);
        TipoReal obtido;
        try {
            obtido = VALIDADOR.validar(dados, "arquivo.pdf", "application/pdf", Politica.ANEXO_CHAT).tipo();
        } catch (ApiException e) {
            assertThat(e.getStatus().value()).isEqualTo(400);
            obtido = null;
        }
        assertThat(obtido == TipoReal.PDF).isEqualTo(esperado);
    }

    // ── Property 11 ─────────────────────────────────────────────────────────

    // Feature: nexo-seguranca-upload, Property 11: Cota nunca é excedida
    @Property(tries = 100)
    void cotaNuncaEhExcedida(@ForAll @Size(max = 40) List<@LongRange(min = 0, max = 5_000_000) Long> envios,
                             @ForAll @LongRange(min = 1, max = 50_000_000) long cota) {
        long usado = 0;
        for (long novo : envios) {
            boolean aceito = CotaUpload.cabe(usado, novo, cota);
            assertThat(aceito).isEqualTo(usado + novo <= cota);
            if (aceito) usado += novo;
            assertThat(usado).isLessThanOrEqualTo(cota);
        }
    }

    // ── Property 12 ─────────────────────────────────────────────────────────

    @Provide
    Arbitrary<String> valoresSecFetchSite() {
        return Arbitraries.oneOf(
                Arbitraries.of("cross-site", "Cross-Site", "CROSS-SITE", "same-origin", "same-site", "none", "", " cross-site",
                        "cross-site ", "cross_site"),
                Arbitraries.strings().ofMaxLength(15),
                Arbitraries.just(null));
    }

    // Feature: nexo-seguranca-upload, Property 12: Bloqueio de hotlink só para cross-site
    @Property(tries = 100)
    void hotlinkSoParaCrossSite(@ForAll("valoresSecFetchSite") String valor) {
        assertThat(DecisaoHotlink.bloquear(valor)).isEqualTo(valor != null && valor.equalsIgnoreCase("cross-site"));
    }

    // ── Property 13 ─────────────────────────────────────────────────────────

    // Feature: nexo-seguranca-upload, Property 13: Cabeçalhos de entrega são sempre seguros
    @Property(tries = 100)
    void cabecalhosDeEntregaSaoSeguros(@ForAll TipoReal tipo, @ForAll String nome, @ForAll boolean anexo) {
        HttpHeaders h = CabecalhosDeEntrega.para(tipo, nome, anexo);
        assertThat(h.getFirst("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(h.getFirst("Content-Security-Policy")).contains("sandbox");
        assertThat(h.getFirst(HttpHeaders.CONTENT_TYPE)).isEqualTo(tipo.mime())
                .isNotIn("text/html", "application/xhtml+xml", "image/svg+xml", "text/xml");
        String disp = h.getFirst(HttpHeaders.CONTENT_DISPOSITION);
        if (anexo) {
            assertThat(disp).startsWith("attachment").doesNotContain("\"", "\r", "\n");
        } else {
            assertThat(disp).isNull();
        }
    }

    // ── Property 14 ─────────────────────────────────────────────────────────

    @Provide
    Arbitrary<byte[]> bytesLegados() {
        return Arbitraries.oneOf(
                Arbitraries.bytes().array(byte[].class).ofMaxSize(64),
                Arbitraries.of(ArquivosMaliciososDeTeste.svgComScript(false), ArquivosMaliciososDeTeste.htmlComoPdf(),
                        ArquivosMaliciososDeTeste.jpeg(8, 8), ArquivosMaliciososDeTeste.pdfMinimo(),
                        ArquivosMaliciososDeTeste.audioOgg(), ArquivosMaliciososDeTeste.zipBombAninhada(1)));
    }

    // Feature: nexo-seguranca-upload, Property 14: Entrega de dado legado nunca promove tipo ativo
    @Property(tries = 100)
    void entregaDeDadoLegadoNuncaPromoveTipoAtivo(@ForAll("bytesLegados") byte[] dados) {
        String mime = CabecalhosDeEntrega.mimeDeEntrega(dados);
        Optional<TipoReal> detectado = DetectorDeTipo.detectar(dados);
        assertThat(mime).isEqualTo(detectado.map(TipoReal::mime).orElse("application/octet-stream"));
        assertThat(mime).doesNotContain("html", "svg", "xml", "javascript");
    }
}
