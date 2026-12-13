package com.nexo.upload;

import com.nexo.api.ApiException;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Propriedades 1, 2 e 3 do design: allowlist por bytes, formatos ativos/compactados e extensões bloqueadas. */
class ValidadorUploadPropertyTest {

    private static final UploadConfig CONFIG = UploadConfig.padrao();
    private static final ValidadorUpload VALIDADOR = new ValidadorUpload(new ProcessadorImagem(CONFIG), CONFIG);

    private record Resultado(TipoReal tipo, byte[] bytes, String erro) {
    }

    private static Resultado rodar(byte[] dados, String nome, String declarado, Politica politica) {
        try {
            ArquivoValidado v = VALIDADOR.validar(dados, nome, declarado, politica);
            return new Resultado(v.tipo(), v.bytes(), null);
        } catch (ApiException e) {
            assertThat(e.getStatus().value()).isEqualTo(400);
            return new Resultado(null, null, e.getMessage());
        }
    }

    // ── geradores ───────────────────────────────────────────────────────────

    @Provide
    Arbitrary<byte[]> conteudos() {
        List<byte[]> amostras = List.of(
                ArquivosMaliciososDeTeste.jpeg(8, 8), ArquivosMaliciososDeTeste.png(8, 8),
                ArquivosMaliciososDeTeste.pdfMinimo(), ArquivosMaliciososDeTeste.audioWebm(),
                ArquivosMaliciososDeTeste.audioOgg(), ArquivosMaliciososDeTeste.audioWav(),
                ArquivosMaliciososDeTeste.svgComScript(false), ArquivosMaliciososDeTeste.htmlComoPdf(),
                ArquivosMaliciososDeTeste.executavelComoJpg());
        Arbitrary<byte[]> aleatorios = Arbitraries.bytes().array(byte[].class).ofMaxSize(80);
        return Arbitraries.oneOf(Arbitraries.of(amostras), aleatorios);
    }

    /** Nomes sem extensão bloqueada: o resultado não pode depender deles. */
    @Provide
    Arbitrary<String> nomesLivres() {
        Arbitrary<String> base = Arbitraries.strings().alpha().ofMinLength(1).ofMaxLength(12);
        Arbitrary<String> ext = Arbitraries.of("jpg", "png", "pdf", "webm", "txt", "bin", "");
        return Combinators.combine(base, ext).as((b, e) -> e.isEmpty() ? b : b + "." + e);
    }

    @Provide
    Arbitrary<String> tiposDeclarados() {
        return Arbitraries.of("image/png", "image/jpeg", "application/pdf", "text/html", "image/svg+xml",
                "application/octet-stream", "audio/webm", "", "lixo");
    }

    @Provide
    Arbitrary<byte[]> formatosAtivosECompactados() {
        Arbitrary<byte[]> rabo = Arbitraries.bytes().array(byte[].class).ofMaxSize(40);
        Arbitrary<byte[]> prefixo = Arbitraries.oneOf(
                markup(), assinatura("PK\u0003\u0004"), assinatura("PK\u0005\u0006"), assinatura("PK\u0007\u0008"),
                assinatura("Rar!\u001a\u0007\u0000"), Arbitraries.just(new byte[]{'7', 'z', (byte) 0xBC, (byte) 0xAF, 0x27, 0x1C}),
                Arbitraries.just(new byte[]{0x1F, (byte) 0x8B, 8}), assinatura("BZh9"),
                Arbitraries.just(new byte[]{(byte) 0xFD, '7', 'z', 'X', 'Z', 0}),
                Arbitraries.just(tar()),
                assinatura("GIF87a"), assinatura("GIF89a"), assinatura("BM\u0000\u0000"),
                Arbitraries.just(new byte[]{'I', 'I', '*', 0}), Arbitraries.just(new byte[]{'M', 'M', 0, '*'}),
                Arbitraries.just(new byte[]{0, 0, 1, 0}),
                assinatura("MZ\u0090\u0000"), Arbitraries.just(new byte[]{0x7F, 'E', 'L', 'F'}),
                assinatura("#!/bin/sh\n"), Arbitraries.just(new byte[]{(byte) 0xCF, (byte) 0xFA, (byte) 0xED, (byte) 0xFE}),
                Arbitraries.just(new byte[]{(byte) 0xCA, (byte) 0xFE, (byte) 0xBA, (byte) 0xBE}));
        return Combinators.combine(prefixo, rabo).as(ArquivosMaliciososDeTeste::concat);
    }

    private static Arbitrary<byte[]> assinatura(String s) {
        return Arbitraries.just(s.getBytes(StandardCharsets.ISO_8859_1));
    }

    private static byte[] tar() {
        byte[] b = new byte[300];
        System.arraycopy("ustar".getBytes(StandardCharsets.ISO_8859_1), 0, b, 257, 5);
        return b;
    }

    private static Arbitrary<byte[]> markup() {
        Arbitrary<byte[]> bom = Arbitraries.of(new byte[0], new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF},
                new byte[]{(byte) 0xFE, (byte) 0xFF}, new byte[]{(byte) 0xFF, (byte) 0xFE});
        Arbitrary<byte[]> espacos = Arbitraries.of(" ", "\n", "\t\r\n  ", "").map(s -> s.getBytes(StandardCharsets.ISO_8859_1));
        Arbitrary<byte[]> tag = Arbitraries.of("<svg", "<SVG", "<?xml", "<html", "<HTML", "<!DOCTYPE html", "<!doctype html",
                "<script", "<ScRiPt").map(s -> s.getBytes(StandardCharsets.ISO_8859_1));
        return Combinators.combine(bom, espacos, tag).as((a, b, c) -> ArquivosMaliciososDeTeste.concat(
                ArquivosMaliciososDeTeste.concat(a, b), c));
    }

    // ── propriedades ────────────────────────────────────────────────────────

    // Feature: nexo-seguranca-upload, Property 1: Tipo decidido só pelos bytes
    @Property(tries = 100)
    void tipoDecididoSoPelosBytes(@ForAll("conteudos") byte[] dados,
                                  @ForAll("nomesLivres") String nome1, @ForAll("nomesLivres") String nome2,
                                  @ForAll("tiposDeclarados") String tipo1, @ForAll("tiposDeclarados") String tipo2) {
        for (Politica p : Politica.values()) {
            Resultado a = rodar(dados, nome1, tipo1, p);
            Resultado b = rodar(dados, nome2, tipo2, p);
            assertThat(a.tipo() == b.tipo() && Arrays.equals(a.bytes(), b.bytes()))
                    .as("o aceite e o tipo não dependem de nome nem de Content-Type").isTrue();
            if (a.tipo() != null) {
                assertThat(p.aceita(a.tipo())).as("tipo aceito pertence à allowlist da política").isTrue();
                assertThat(a.tipo().mime()).doesNotContain("svg", "html", "xml");
            }
        }
    }

    // Feature: nexo-seguranca-upload, Property 2: Formatos ativos e compactados são sempre rejeitados
    @Property(tries = 100)
    void formatosAtivosECompactadosSaoRejeitados(@ForAll("formatosAtivosECompactados") byte[] dados,
                                                 @ForAll("nomesLivres") String nome,
                                                 @ForAll("tiposDeclarados") String declarado) {
        for (Politica p : Politica.values()) {
            assertThatThrownBy(() -> VALIDADOR.validar(dados, nome, declarado, p))
                    .isInstanceOfSatisfying(ApiException.class,
                            e -> assertThat(e.getStatus().value()).isEqualTo(400));
        }
    }

    // Feature: nexo-seguranca-upload, Property 3: Extensão bloqueada é sempre rejeitada
    @Property(tries = 100)
    void extensaoBloqueadaEhRejeitada(@ForAll("validos") byte[] dados,
                                      @ForAll("extensoesBloqueadas") String extensao,
                                      @ForAll("nomeBase") String base,
                                      @ForAll boolean extensaoDupla) {
        String nome = extensaoDupla ? base + "." + extensao + ".jpg" : base + ".jpg." + extensao;
        assertThatThrownBy(() -> VALIDADOR.validar(dados, nome, "image/jpeg", Politica.ANEXO_CHAT))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getStatus().value()).isEqualTo(400));
    }

    @Provide
    Arbitrary<byte[]> validos() {
        return Arbitraries.of(ArquivosMaliciososDeTeste.jpeg(8, 8), ArquivosMaliciososDeTeste.png(8, 8),
                ArquivosMaliciososDeTeste.pdfMinimo());
    }

    @Provide
    Arbitrary<String> extensoesBloqueadas() {
        return Combinators.combine(Arbitraries.of(ValidadorUpload.EXTENSOES_BLOQUEADAS.toArray(new String[0])),
                Arbitraries.of(true, false)).as((e, maiuscula) -> maiuscula ? e.toUpperCase(Locale.ROOT) : e);
    }

    @Provide
    Arbitrary<String> nomeBase() {
        return Arbitraries.strings().alpha().ofMinLength(1).ofMaxLength(10);
    }
}
