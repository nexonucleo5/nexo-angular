package com.nexo.config;

import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

import java.util.Locale;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class PoliticaSeoHostPropertyTest {

    private static final Set<String> PRODUCAO = Set.of("www.nexo-gestao-escolar.com.br", "nexo-gestao-escolar.com.br");

    @Provide
    Arbitrary<String> hostsDeProducao() {
        Arbitrary<String> base = Arbitraries.of(PRODUCAO.toArray(new String[0]));
        Arbitrary<String> porta = Arbitraries.of("", ":443", ":80", ":8080");
        Arbitrary<Boolean> maiuscula = Arbitraries.of(true, false);
        return Combinators.combine(base, porta, maiuscula)
                .as((b, p, m) -> m ? b.toUpperCase(Locale.ROOT) + p : b + p);
    }

    @Provide
    Arbitrary<String> outrosHosts() {
        Arbitrary<String> fixos = Arbitraries.of("", "   ", "localhost", "localhost:4200", "127.0.0.1:8081", "10.0.0.5",
                "[::1]:8080", "ec2-1-2-3-4.compute.amazonaws.com", "nexo-gestao-escolar.com.br.evil.com",
                "evil-nexo-gestao-escolar.com.br", "demo.nexo-gestao-escolar.com.br");
        return Arbitraries.oneOf(fixos, Arbitraries.strings().alpha().numeric().ofMaxLength(30))
                .filter(h -> !PRODUCAO.contains(PoliticaSeoHost.normalizar(h)));
    }

    // Feature: nexo-seo-publico, Property 7: Política de cabeçalhos por Host
    @Property(tries = 100)
    void producaoTemHstsESemRobots(@ForAll("hostsDeProducao") String host) {
        assertThat(PoliticaSeoHost.cabecalhos(host, PRODUCAO))
                .containsOnlyKeys(PoliticaSeoHost.HSTS)
                .containsEntry(PoliticaSeoHost.HSTS, "max-age=31536000");
    }

    // Feature: nexo-seo-publico, Property 7: Política de cabeçalhos por Host
    @Property(tries = 100)
    void qualquerOutroHostTemNoindexESemHsts(@ForAll("outrosHosts") String host) {
        assertThat(PoliticaSeoHost.cabecalhos(host, PRODUCAO))
                .containsOnlyKeys(PoliticaSeoHost.ROBOTS)
                .containsEntry(PoliticaSeoHost.ROBOTS, "noindex, nofollow");
    }

    // Feature: nexo-seo-publico, Property 7: Política de cabeçalhos por Host
    @Property(tries = 1)
    void hostNuloEhNoindex() {
        assertThat(PoliticaSeoHost.cabecalhos(null, PRODUCAO)).containsOnlyKeys(PoliticaSeoHost.ROBOTS);
    }
}
