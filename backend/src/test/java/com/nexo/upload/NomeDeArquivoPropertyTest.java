package com.nexo.upload;

import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

import static org.assertj.core.api.Assertions.assertThat;

/** Propriedades 4 e 5 do design: nome de exibição seguro e chave de armazenamento aleatória. */
class NomeDeArquivoPropertyTest {

    @Provide
    Arbitrary<String> nomesQuaisquer() {
        Arbitrary<String> hostis = Arbitraries.of("", "   ", "../../etc/passwd", "..\\..\\x.png", "C:\\fakepath\\foto.jpg",
                "a\r\nb.png", "a\"b'.png", "..", "...", "foto\u0000.png", "<script>.png", "\u202Eexe.png",
                "x".repeat(500), "ação — çãõ 😀.png", "a/b/c/", "nome.");
        return Arbitraries.oneOf(Arbitraries.strings().all().ofMaxLength(300), hostis);
    }

    // Feature: nexo-seguranca-upload, Property 4: Nome de exibição é sempre seguro
    @Property(tries = 100)
    void nomeDeExibicaoEhSempreSeguro(@ForAll("nomesQuaisquer") String original, @ForAll TipoReal tipo) {
        String nome = NomeDeArquivo.sanitizar(original, tipo);
        assertThat(nome).doesNotContain("/", "\\", "\"", "..", "<", ">");
        assertThat(nome.codePoints().noneMatch(c -> Character.getType(c) == Character.CONTROL
                || Character.getType(c) == Character.FORMAT)).isTrue();
        assertThat(nome.length()).isLessThanOrEqualTo(200).isGreaterThan(tipo.extensao().length() + 1);
        assertThat(nome).endsWith("." + tipo.extensao());
    }

    // Feature: nexo-seguranca-upload, Property 5: Chave de armazenamento é aleatória e independente do nome
    @Property(tries = 100)
    void chaveEhAleatoriaEIndependenteDoNome(@ForAll("nomesComLetraNaoHex") String original) {
        String a = NomeDeArquivo.novaChave();
        String b = NomeDeArquivo.novaChave();
        assertThat(a).matches("[0-9a-f]{32}");
        assertThat(a).doesNotContain(original);
        assertThat(a).isNotEqualTo(b);
    }

    @Provide
    Arbitrary<String> nomesComLetraNaoHex() {
        return Arbitraries.strings().alpha().ofMaxLength(20).map(s -> "x" + s);
    }
}
