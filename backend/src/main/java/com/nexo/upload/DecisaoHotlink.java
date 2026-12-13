package com.nexo.upload;

/** Bloqueio de uso da foto por outro site (hotlink). Função pura sobre {@code Sec-Fetch-Site}. */
public final class DecisaoHotlink {

    private DecisaoHotlink() {}

    /** Só {@code cross-site} é bloqueado; ausente (clientes sem o cabeçalho) e os demais valores passam. */
    public static boolean bloquear(String secFetchSite) {
        return secFetchSite != null && secFetchSite.equalsIgnoreCase("cross-site");
    }
}
