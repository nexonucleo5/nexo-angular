package com.nexo.upload;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Decide o tipo de um arquivo só pelos bytes (magic bytes). Função pura: não abre,
 * não descompacta e não decodifica nada, e só olha o começo e o fim do arquivo (o PDF
 * também é varrido em busca de marcadores ativos).
 *
 * <p>É uma allowlist: o que não bate com nenhuma assinatura da lista volta vazio. SVG,
 * HTML, ZIP, GIF e executáveis não precisam de regra própria para serem recusados; os
 * métodos {@link #pareceMarkup}, {@link #assinaturaDeCompactado} e {@link #ehExecutavel}
 * existem para dar um motivo melhor no log e para os testes.
 *
 * <p>shortcut: marcadores de PDF escritos com escape hexadecimal no nome (por exemplo
 * {@code /J#53}) não são vistos; o PDF nunca é aberto pelo servidor e é entregue como
 * download com CSP sandbox. Trocar por um parser de PDF se algum dia o servidor
 * precisar interpretar o arquivo.
 */
public final class DetectorDeTipo {

    private static final int JANELA_EOF = 1024;
    private static final String[] MARCADORES_ATIVOS_PDF = {"/Launch", "/JavaScript", "/JS", "/EmbeddedFile"};

    private DetectorDeTipo() {}

    public static Optional<TipoReal> detectar(byte[] b) {
        if (b == null || b.length < 4) return Optional.empty();
        if (b.length >= 3 && u(b, 0) == 0xFF && u(b, 1) == 0xD8 && u(b, 2) == 0xFF) {
            return Optional.of(TipoReal.JPEG);
        }
        if (comeca(b, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) {
            return Optional.of(TipoReal.PNG);
        }
        if (riff(b, 'W', 'E', 'B', 'P')) {
            return Optional.of(TipoReal.WEBP);
        }
        if (riff(b, 'W', 'A', 'V', 'E')) {
            return Optional.of(TipoReal.AUDIO_WAV);
        }
        if (comeca(b, 0, '%', 'P', 'D', 'F', '-')) {
            return pdfValido(b) ? Optional.of(TipoReal.PDF) : Optional.empty();
        }
        if (comeca(b, 0, 0x1A, 0x45, 0xDF, 0xA3)) return Optional.of(TipoReal.AUDIO_WEBM);
        if (comeca(b, 0, 'O', 'g', 'g', 'S')) return Optional.of(TipoReal.AUDIO_OGG);
        if (b.length >= 12 && comeca(b, 4, 'f', 't', 'y', 'p')) return Optional.of(TipoReal.AUDIO_MP4);
        if (u(b, 0) == 0xFF && (u(b, 1) == 0xF1 || u(b, 1) == 0xF9)) return Optional.of(TipoReal.AUDIO_AAC);
        if (comeca(b, 0, 'I', 'D', '3') || quadroMp3(b)) return Optional.of(TipoReal.AUDIO_MP3);
        return Optional.empty();
    }

    /** {@code %PDF-} no início, {@code %%EOF} nos últimos 1024 bytes e nenhum marcador ativo. */
    public static boolean pdfValido(byte[] b) {
        if (b == null || !comeca(b, 0, '%', 'P', 'D', 'F', '-')) return false;
        int inicioDaJanela = Math.max(0, b.length - JANELA_EOF);
        if (indiceDe(b, "%%EOF", inicioDaJanela) < 0) return false;
        for (String marcador : MARCADORES_ATIVOS_PDF) {
            if (indiceDe(b, marcador, 0) >= 0) return false;
        }
        return true;
    }

    /** Começa com marcação (SVG, XML, HTML, script), com ou sem BOM e espaços. */
    public static boolean pareceMarkup(byte[] b) {
        if (b == null) return false;
        int i = 0;
        if (b.length >= 3 && u(b, 0) == 0xEF && u(b, 1) == 0xBB && u(b, 2) == 0xBF) {
            i = 3;
        } else if (b.length >= 2 && ((u(b, 0) == 0xFE && u(b, 1) == 0xFF) || (u(b, 0) == 0xFF && u(b, 1) == 0xFE))) {
            i = 2;
        }
        int limite = Math.min(b.length, 1024);
        // Espaços e NUL (UTF-16) antes do primeiro caractere útil.
        while (i < limite && (b[i] == ' ' || b[i] == '\t' || b[i] == '\r' || b[i] == '\n' || b[i] == 0)) i++;
        return i < limite && b[i] == '<';
    }

    public static boolean ehExecutavel(byte[] b) {
        if (b == null || b.length < 2) return false;
        if (u(b, 0) == 'M' && u(b, 1) == 'Z') return true;
        if (b[0] == '#' && b[1] == '!') return true;
        if (b.length < 4) return false;
        if (u(b, 0) == 0x7F && b[1] == 'E' && b[2] == 'L' && b[3] == 'F') return true;
        long m = ((long) u(b, 0) << 24) | (u(b, 1) << 16) | (u(b, 2) << 8) | u(b, 3);
        return m == 0xFEEDFACEL || m == 0xFEEDFACFL || m == 0xCEFAEDFEL || m == 0xCFFAEDFEL || m == 0xCAFEBABEL;
    }

    /** ZIP, RAR, 7z, GZIP, BZIP2, XZ e TAR. Só confere a assinatura; nunca abre o arquivo. */
    public static boolean assinaturaDeCompactado(byte[] b) {
        if (b == null || b.length < 3) return false;
        if (comeca(b, 0, 'P', 'K', 3, 4) || comeca(b, 0, 'P', 'K', 5, 6) || comeca(b, 0, 'P', 'K', 7, 8)) return true;
        if (comeca(b, 0, 'R', 'a', 'r', '!', 0x1A, 0x07)) return true;
        if (comeca(b, 0, '7', 'z', 0xBC, 0xAF, 0x27, 0x1C)) return true;
        if (comeca(b, 0, 0x1F, 0x8B)) return true;
        if (comeca(b, 0, 'B', 'Z', 'h')) return true;
        if (comeca(b, 0, 0xFD, '7', 'z', 'X', 'Z', 0x00)) return true;
        return comeca(b, 257, 'u', 's', 't', 'a', 'r');
    }

    // ── auxiliares ──────────────────────────────────────────────────────────

    private static int u(byte[] b, int i) {
        return b[i] & 0xFF;
    }

    private static boolean comeca(byte[] b, int offset, int... esperado) {
        if (b.length < offset + esperado.length) return false;
        for (int i = 0; i < esperado.length; i++) {
            if (u(b, offset + i) != esperado[i]) return false;
        }
        return true;
    }

    /** {@code RIFF} + tamanho + etiqueta de 4 letras; o tamanho declarado precisa caber no arquivo. */
    private static boolean riff(byte[] b, int... etiqueta) {
        if (b.length < 12 || !comeca(b, 0, 'R', 'I', 'F', 'F') || !comeca(b, 8, etiqueta)) return false;
        long tamanho = (long) u(b, 4) | ((long) u(b, 5) << 8) | ((long) u(b, 6) << 16) | ((long) u(b, 7) << 24);
        return tamanho >= 4 && tamanho + 8 <= b.length;
    }

    /** Quadro MPEG de áudio: sincronismo de 11 bits, versão e camada válidas (camada 00 é o AAC/ADTS). */
    private static boolean quadroMp3(byte[] b) {
        if (u(b, 0) != 0xFF || (u(b, 1) & 0xE0) != 0xE0) return false;
        int versao = (u(b, 1) >> 3) & 3;
        int camada = (u(b, 1) >> 1) & 3;
        return versao != 1 && camada != 0;
    }

    private static int indiceDe(byte[] b, String texto, int desde) {
        byte[] alvo = texto.getBytes(StandardCharsets.ISO_8859_1);
        for (int i = desde; i <= b.length - alvo.length; i++) {
            int j = 0;
            while (j < alvo.length && b[i + j] == alvo[j]) j++;
            if (j == alvo.length) return i;
        }
        return -1;
    }
}
