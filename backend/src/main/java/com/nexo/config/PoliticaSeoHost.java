package com.nexo.config;

import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Decide, pelo Host da requisição, os cabeçalhos de indexação: domínio de produção recebe HSTS e
 * pode ser indexado; qualquer outro (demo, IP, localhost, Host ausente) sai com
 * {@code X-Robots-Tag: noindex, nofollow} e sem HSTS. Na dúvida, não indexa.
 */
public final class PoliticaSeoHost {

    public static final String ROBOTS = "X-Robots-Tag";
    public static final String HSTS = "Strict-Transport-Security";

    private PoliticaSeoHost() {
    }

    /** Minúsculas, sem porta e sem ponto final. Nulo vira vazio. */
    static String normalizar(String host) {
        if (host == null) return "";
        String h = host.trim().toLowerCase(Locale.ROOT);
        if (h.startsWith("[")) { // IPv6 literal: nunca é produção
            return h;
        }
        int dp = h.indexOf(':');
        if (dp >= 0) h = h.substring(0, dp);
        return h.endsWith(".") ? h.substring(0, h.length() - 1) : h;
    }

    public static Map<String, String> cabecalhos(String host, Set<String> hostsProducao) {
        String h = normalizar(host);
        boolean producao = !h.isEmpty() && hostsProducao.contains(h);
        return producao ? Map.of(HSTS, "max-age=31536000") : Map.of(ROBOTS, "noindex, nofollow");
    }
}
