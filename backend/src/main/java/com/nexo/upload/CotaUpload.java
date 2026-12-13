package com.nexo.upload;

/** Regra pura da cota de bytes por usuário. */
public final class CotaUpload {

    private CotaUpload() {}

    /** O envio cabe se, e somente se, {@code usado + novo <= cota}. */
    public static boolean cabe(long usadoBytes, long novoBytes, long cotaBytes) {
        if (usadoBytes < 0 || novoBytes < 0) return false;
        return novoBytes <= cotaBytes - usadoBytes;
    }
}
