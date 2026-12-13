package com.nexo.upload;

import org.springframework.http.HttpHeaders;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Cabeçalhos de toda resposta que devolve arquivo de usuário: o tipo vem dos bytes
 * (nunca do que foi gravado), nunca é HTML, SVG ou XML, e o navegador não adivinha outro.
 */
public final class CabecalhosDeEntrega {

    public static final String BINARIO = "application/octet-stream";

    private CabecalhosDeEntrega() {}

    /**
     * Tipo de resposta para bytes já gravados (inclusive dados anteriores a esta validação):
     * o tipo detectado se estiver na allowlist, senão binário genérico.
     */
    public static String mimeDeEntrega(byte[] dados) {
        Optional<TipoReal> tipo = DetectorDeTipo.detectar(dados);
        return tipo.map(TipoReal::mime).orElse(BINARIO);
    }

    public static HttpHeaders para(TipoReal tipo, String nomeExibicao, boolean anexo) {
        return para(tipo.mime(), nomeExibicao, anexo);
    }

    public static HttpHeaders para(String mime, String nomeExibicao, boolean anexo) {
        HttpHeaders h = new HttpHeaders();
        h.set(HttpHeaders.CONTENT_TYPE, mime);
        h.set("X-Content-Type-Options", "nosniff");
        // Mesmo que o arquivo seja aberto direto numa aba, nada nele executa nem carrega recurso.
        h.set("Content-Security-Policy", "default-src 'none'; sandbox");
        if (anexo) {
            h.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + codificar(nomeExibicao));
        }
        return h;
    }

    /** RFC 5987/6266: tudo fora de [A-Za-z0-9.-_] vira %XX em UTF-8 (sem aspas nem quebras de linha). */
    static String codificar(String nome) {
        String n = NomeDeArquivo.sanitizarSemTipo(nome);
        StringBuilder sb = new StringBuilder();
        for (byte b : n.getBytes(StandardCharsets.UTF_8)) {
            int c = b & 0xFF;
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '.' || c == '-' || c == '_') {
                sb.append((char) c);
            } else {
                sb.append('%').append(String.format("%02X", c));
            }
        }
        return sb.toString();
    }
}
