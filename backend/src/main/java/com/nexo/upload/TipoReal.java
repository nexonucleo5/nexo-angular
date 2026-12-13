package com.nexo.upload;

/**
 * Tipos de arquivo que o Nexo aceita guardar, decididos pelos bytes do arquivo (nunca
 * pelo Content-Type nem pela extensão que o cliente informou). Tudo que não está aqui
 * é recusado: SVG, GIF, ZIP, Office, HTML e executáveis.
 */
public enum TipoReal {
    JPEG("image/jpeg", "jpg"),
    PNG("image/png", "png"),
    WEBP("image/webp", "webp"),
    PDF("application/pdf", "pdf"),
    AUDIO_WEBM("audio/webm", "webm"),
    AUDIO_OGG("audio/ogg", "ogg"),
    AUDIO_MP3("audio/mpeg", "mp3"),
    AUDIO_MP4("audio/mp4", "m4a"),
    AUDIO_WAV("audio/wav", "wav"),
    AUDIO_AAC("audio/aac", "aac");

    private final String mime;
    private final String extensao;

    TipoReal(String mime, String extensao) {
        this.mime = mime;
        this.extensao = extensao;
    }

    public String mime() {
        return mime;
    }

    public String extensao() {
        return extensao;
    }

    public boolean imagem() {
        return this == JPEG || this == PNG || this == WEBP;
    }

    public boolean audio() {
        return name().startsWith("AUDIO_");
    }
}
