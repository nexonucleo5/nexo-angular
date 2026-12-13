package com.nexo.upload;

import com.nexo.api.ApiException;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.IntRange;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** SEG-4 e SEG-5: cabeçalho antes dos pixels, limites, image bomb e re-encode sem metadados. */
class ProcessadorImagemTest {

    private static final UploadConfig CONFIG = UploadConfig.padrao();
    private static final ProcessadorImagem PROCESSADOR = new ProcessadorImagem(CONFIG);
    private static final ValidadorUpload VALIDADOR = new ValidadorUpload(PROCESSADOR, CONFIG);

    private static final String[] PROIBIDOS = {"Exif", "GPS", "http://ns.adobe.com/xap", "<script"};

    private static void assert400(Runnable r) {
        assertThatThrownBy(r::run).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getStatus().value()).isEqualTo(400));
    }

    // ── SEG-4 ───────────────────────────────────────────────────────────────

    // Feature: nexo-seguranca-upload, Property 6: Limite de dimensões pelo cabeçalho
    @Property(tries = 100)
    void limitePorDimensoes(@ForAll @IntRange(min = 1, max = 30_000) int largura,
                            @ForAll @IntRange(min = 1, max = 30_000) int altura) {
        boolean esperado = Math.max(largura, altura) <= 4096 && (long) largura * altura <= 12_000_000L;
        assertThat(ProcessadorImagem.dentroDosLimites(largura, altura, 4096, 12_000_000L)).isEqualTo(esperado);
        if (esperado) {
            PROCESSADOR.conferirLimites(new ProcessadorImagem.Dimensoes(largura, altura));
        } else {
            assert400(() -> PROCESSADOR.conferirLimites(new ProcessadorImagem.Dimensoes(largura, altura)));
        }
    }

    // Feature: nexo-seguranca-upload, Property 6: Limite de dimensões pelo cabeçalho (leitura sem decodificar)
    @Property(tries = 100)
    void cabecalhoDevolveAsDimensoes(@ForAll @IntRange(min = 1, max = 6000) int largura,
                                     @ForAll @IntRange(min = 1, max = 6000) int altura) {
        var d = PROCESSADOR.lerCabecalho(ArquivosMaliciososDeTeste.pngSintetico(largura, altura), TipoReal.PNG);
        assertThat(d).isEqualTo(new ProcessadorImagem.Dimensoes(largura, altura));
    }

    @Provide
    Arbitrary<byte[]> imagensValidas() {
        return Arbitraries.integers().between(1, 40).tuple2().flatMap(t -> Arbitraries.of(
                ArquivosMaliciososDeTeste.jpeg(t.get1(), t.get2()), ArquivosMaliciososDeTeste.png(t.get1(), t.get2()),
                ArquivosMaliciososDeTeste.pngComAlfa(t.get1(), t.get2())));
    }

    // Feature: nexo-seguranca-upload, Property 7: Imagem truncada ou corrompida é rejeitada de forma controlada
    @Property(tries = 100)
    void imagemTruncadaOuCorrompidaEhRejeitadaDeFormaControlada(@ForAll("imagensValidas") byte[] valida,
                                                                @ForAll @IntRange(min = 0, max = 40) int corte,
                                                                @ForAll @IntRange(min = 0, max = 30) int posicao,
                                                                @ForAll byte lixo) {
        byte[] truncada = Arrays.copyOf(valida, Math.min(corte, valida.length));
        byte[] corrompida = valida.clone();
        corrompida[Math.min(posicao, corrompida.length - 1)] = lixo;
        for (byte[] dados : new byte[][]{truncada, corrompida}) {
            try {
                VALIDADOR.validar(dados, "x.png", "image/png", Politica.FOTO_PERFIL);
            } catch (ApiException e) {
                assertThat(e.getStatus().value()).isEqualTo(400);
            }
        }
        // cabeçalho truncado: sempre recusa
        assert400(() -> VALIDADOR.validar(Arrays.copyOf(valida, Math.min(corte, 20)), "x.png", "image/png",
                Politica.FOTO_PERFIL));
    }

    @Test
    @DisplayName("PNG de 20.000 x 20.000 px é recusado com 400 sem alocar a imagem")
    void imageBombNaoAlocaMemoria() {
        byte[] bomba = ArquivosMaliciososDeTeste.pngGigante(20_000);
        System.gc();
        Runtime rt = Runtime.getRuntime();
        long antes = rt.totalMemory() - rt.freeMemory();
        assert400(() -> VALIDADOR.validar(bomba, "x.png", "image/png", Politica.FOTO_PERFIL));
        long depois = rt.totalMemory() - rt.freeMemory();
        // BufferedImage de 20.000 x 20.000 teria 1,6 GB: qualquer coisa perto disso reprova.
        assertThat(depois - antes).isLessThan(32L * 1024 * 1024);
    }

    @Test
    @DisplayName("limites de dimensão: 4097 x 1 recusado; 4096 x 2900 (≈11,9 MP) aceito; 4096 x 4096 recusado por pixels")
    void limitesNasBordas() {
        assert400(() -> VALIDADOR.validar(ArquivosMaliciososDeTeste.pngSintetico(4097, 1), "x.png", "image/png",
                Politica.ANEXO_CHAT));
        assert400(() -> VALIDADOR.validar(ArquivosMaliciososDeTeste.pngSintetico(4096, 4096), "x.png", "image/png",
                Politica.ANEXO_CHAT));
        ArquivoValidado ok = VALIDADOR.validar(ArquivosMaliciososDeTeste.pngSintetico(4096, 2900), "x.png", "image/png",
                Politica.ANEXO_CHAT);
        assertThat(ok.tipo()).isEqualTo(TipoReal.PNG);
    }

    @Test
    @DisplayName("com as vagas de decodificação esgotadas, a próxima recebe 429 com Retry-After")
    void semaforoEsgotado() {
        var processador = new ProcessadorImagem(CONFIG);
        assertThat(processador.ocuparVagaParaTeste()).isTrue();
        assertThat(processador.ocuparVagaParaTeste()).isTrue();
        assertThatThrownBy(() -> processador.reencodar(ArquivosMaliciososDeTeste.png(8, 8), TipoReal.PNG))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus().value()).isEqualTo(429);
                    assertThat(e.getRetryAfterSegundos()).isPositive();
                });
        processador.liberarVagaParaTeste();
        processador.liberarVagaParaTeste();
        assertThat(processador.reencodar(ArquivosMaliciososDeTeste.png(8, 8), TipoReal.PNG).tipo())
                .isEqualTo(TipoReal.PNG);
        assertThat(processador.vagasDeDecodificacao()).isEqualTo(2);
    }

    // ── SEG-5 ───────────────────────────────────────────────────────────────

    @Provide
    Arbitrary<byte[]> imagensComMetadados() {
        Arbitrary<Integer> lado = Arbitraries.integers().between(1, 64);
        return Combinators.combine(lado, lado, Arbitraries.integers().between(1, 8), Arbitraries.of(0, 1, 2))
                .as((w, h, o, k) -> switch (k) {
                    case 0 -> ArquivosMaliciososDeTeste.jpegComExif(w, h, o, true);
                    case 1 -> ArquivosMaliciososDeTeste.pngComMetadados(w, h);
                    default -> ArquivosMaliciososDeTeste.jpegPoliglota();
                });
    }

    // Feature: nexo-seguranca-upload, Property 8: Re-encode remove todo metadado e preserva a imagem
    @Property(tries = 100)
    void reencodeRemoveMetadadosEPreservaDimensoes(@ForAll("imagensComMetadados") byte[] entrada) throws Exception {
        TipoReal tipo = DetectorDeTipo.detectar(entrada).orElseThrow();
        var antes = PROCESSADOR.lerCabecalho(entrada, tipo);
        var limpa = PROCESSADOR.reencodar(entrada, tipo);
        String texto = new String(limpa.bytes(), StandardCharsets.ISO_8859_1);
        for (String proibido : PROIBIDOS) assertThat(texto).doesNotContain(proibido);
        assertThat(DetectorDeTipo.detectar(limpa.bytes())).contains(limpa.tipo());
        BufferedImage img = ImageIO.read(new ByteArrayInputStream(limpa.bytes()));
        boolean troca = tipo == TipoReal.JPEG && ProcessadorImagem.orientacaoExif(entrada) >= 5;
        assertThat(img.getWidth()).isEqualTo(troca ? antes.altura() : antes.largura());
        assertThat(img.getHeight()).isEqualTo(troca ? antes.largura() : antes.altura());
    }

    @Test
    @DisplayName("o JPEG de saída não tem nenhum segmento além do JFIF mínimo")
    void jpegDeSaidaSemSegmentosDeMetadado() {
        byte[] saida = PROCESSADOR.reencodar(ArquivosMaliciososDeTeste.jpegComExif(16, 16, 1, true), TipoReal.JPEG).bytes();
        int i = 2;
        while (i + 4 <= saida.length && (saida[i] & 0xFF) == 0xFF) {
            int marcador = saida[i + 1] & 0xFF;
            if (marcador == 0xDA) break;
            assertThat(marcador).as("só APP0 (JFIF) e tabelas/quadro").isNotIn(0xE1, 0xE2, 0xED, 0xEE, 0xFE);
            i += 2 + (((saida[i + 2] & 0xFF) << 8) | (saida[i + 3] & 0xFF));
        }
    }

    /** Referência independente: giro de 90° horário e espelhos, compostos como na tabela do EXIF. */
    private static BufferedImage girar90(BufferedImage s) {
        BufferedImage d = new BufferedImage(s.getHeight(), s.getWidth(), BufferedImage.TYPE_INT_ARGB);
        for (int y = 0; y < s.getHeight(); y++)
            for (int x = 0; x < s.getWidth(); x++) d.setRGB(s.getHeight() - 1 - y, x, s.getRGB(x, y));
        return d;
    }

    private static BufferedImage espelharH(BufferedImage s) {
        BufferedImage d = new BufferedImage(s.getWidth(), s.getHeight(), BufferedImage.TYPE_INT_ARGB);
        for (int y = 0; y < s.getHeight(); y++)
            for (int x = 0; x < s.getWidth(); x++) d.setRGB(s.getWidth() - 1 - x, y, s.getRGB(x, y));
        return d;
    }

    private static BufferedImage espelharV(BufferedImage s) {
        BufferedImage d = new BufferedImage(s.getWidth(), s.getHeight(), BufferedImage.TYPE_INT_ARGB);
        for (int y = 0; y < s.getHeight(); y++)
            for (int x = 0; x < s.getWidth(); x++) d.setRGB(x, s.getHeight() - 1 - y, s.getRGB(x, y));
        return d;
    }

    private static BufferedImage referencia(BufferedImage s, int o) {
        return switch (o) {
            case 2 -> espelharH(s);
            case 3 -> girar90(girar90(s));
            case 4 -> espelharV(s);
            case 5 -> espelharH(girar90(s));
            case 6 -> girar90(s);
            case 7 -> espelharV(girar90(s));
            case 8 -> girar90(girar90(girar90(s)));
            default -> s;
        };
    }

    // Feature: nexo-seguranca-upload, Property 9: Orientação EXIF aplicada antes de descartar o EXIF
    @Property(tries = 100)
    void orientacaoExifEhAplicadaAosPixels(@ForAll @IntRange(min = 1, max = 8) int largura,
                                           @ForAll @IntRange(min = 1, max = 8) int altura,
                                           @ForAll @IntRange(min = 1, max = 8) int orientacao) throws Exception {
        BufferedImage origem = ImageIO.read(new ByteArrayInputStream(ArquivosMaliciososDeTeste.png(largura, altura)));
        BufferedImage esperado = referencia(origem, orientacao);
        BufferedImage obtido = ProcessadorImagem.aplicarOrientacao(origem, orientacao, true);
        assertThat(obtido.getWidth()).isEqualTo(esperado.getWidth());
        assertThat(obtido.getHeight()).isEqualTo(esperado.getHeight());
        for (int y = 0; y < esperado.getHeight(); y++)
            for (int x = 0; x < esperado.getWidth(); x++)
                assertThat(obtido.getRGB(x, y)).isEqualTo(esperado.getRGB(x, y) | 0xFF000000);
    }

    @Test
    @DisplayName("JPEG com orientação 6 sai girado (largura e altura trocadas) e sem EXIF")
    void orientacaoNoReencode() {
        byte[] entrada = ArquivosMaliciososDeTeste.jpegComExif(24, 8, 6, true);
        assertThat(ProcessadorImagem.orientacaoExif(entrada)).isEqualTo(6);
        var limpa = PROCESSADOR.reencodar(entrada, TipoReal.JPEG);
        assertThat(limpa.largura()).isEqualTo(8);
        assertThat(limpa.altura()).isEqualTo(24);
        assertThat(ProcessadorImagem.orientacaoExif(limpa.bytes())).isEqualTo(1);
    }

    @Test
    @DisplayName("WebP é re-codificado como PNG ou JPEG quando o plugin está presente")
    void webpReencodado() {
        Assumptions.assumeTrue(ProcessadorImagem.pluginWebpPresente(), "plugin de WebP ausente neste ambiente");
        ArquivoValidado v = VALIDADOR.validar(ArquivosMaliciososDeTeste.webp(), "x.webp", "image/webp", Politica.FOTO_PERFIL);
        assertThat(v.tipo()).isIn(TipoReal.PNG, TipoReal.JPEG);
        assertThat(DetectorDeTipo.detectar(v.bytes())).contains(v.tipo());
        assertThat(v.nomeExibicao()).endsWith("." + v.tipo().extensao());
    }

    @Test
    @DisplayName("com o plugin de WebP desligado, WebP é recusado com 400")
    void webpDesligadoEhRecusado() {
        var validador = new ValidadorUpload(new ProcessadorImagem(CONFIG, false), CONFIG);
        assert400(() -> validador.validar(ArquivosMaliciososDeTeste.webp(), "x.webp", "image/webp", Politica.FOTO_PERFIL));
    }
}
