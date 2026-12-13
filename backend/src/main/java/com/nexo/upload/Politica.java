package com.nexo.upload;

/** Quais tipos cada ponto de envio aceita. */
public enum Politica {
    /** Foto de perfil: só imagem. */
    FOTO_PERFIL,
    /** Anexo do chat: imagem, PDF e áudio. */
    ANEXO_CHAT;

    boolean aceita(TipoReal tipo) {
        return switch (this) {
            case FOTO_PERFIL -> tipo.imagem();
            case ANEXO_CHAT -> true;
        };
    }
}
