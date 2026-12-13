package com.nexo.upload;

import com.nexo.api.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * Único ponto que decide se um arquivo enviado por usuário pode ser guardado. A decisão
 * usa só os bytes (allowlist: JPEG, PNG, WebP, PDF e áudio); o Content-Type e a extensão
 * que o cliente mandou não entram, a não ser pela lista de extensões bloqueadas, que só
 * recusa mais. Imagem sai re-codificada, sem metadados.
 */
@Component
public class ValidadorUpload {

    private static final Logger log = LoggerFactory.getLogger(ValidadorUpload.class);

    static final Set<String> EXTENSOES_BLOQUEADAS = Set.of(
            "svg", "svgz", "html", "htm", "xhtml", "js", "mjs", "exe", "dll", "bat", "cmd", "sh", "ps1",
            "jar", "apk", "zip", "rar", "7z", "gz", "tgz", "bz2", "xz", "tar", "docx", "xlsx", "pptx", "gif");

    private final ProcessadorImagem processador;
    private final UploadConfig config;

    public ValidadorUpload(ProcessadorImagem processador, UploadConfig config) {
        this.processador = processador;
        this.config = config;
    }

    public ArquivoValidado validar(byte[] dados, String nomeOriginal, String tipoDeclarado, Politica politica) {
        return validar(null, dados, nomeOriginal, tipoDeclarado, politica);
    }

    /**
     * @param usuarioId quem enviou, só para o log de rejeição (pode ser nulo)
     * @throws ApiException 400 (formato, PDF, imagem), 413 ou 429 — sempre com mensagem em português
     */
    public ArquivoValidado validar(Long usuarioId, byte[] dados, String nomeOriginal, String tipoDeclarado,
                                   Politica politica) {
        TipoReal detectado = null;
        try {
            if (dados == null || dados.length == 0) {
                throw ApiException.badRequest("Nenhum arquivo enviado.");
            }
            long maximo = politica == Politica.FOTO_PERFIL ? config.fotoMaxBytes : config.anexoMaxBytes;
            if (dados.length > maximo) throw tamanhoExcedido(politica, maximo);
            if (extensaoBloqueada(nomeOriginal)) throw formatoInvalido(politica);

            boolean pareceMarkup = DetectorDeTipo.pareceMarkup(dados);
            if (pareceMarkup || DetectorDeTipo.assinaturaDeCompactado(dados) || DetectorDeTipo.ehExecutavel(dados)) {
                throw formatoInvalido(politica);
            }
            Optional<TipoReal> tipo = DetectorDeTipo.detectar(dados);
            if (tipo.isEmpty()) {
                if (dados.length >= 5 && dados[0] == '%' && dados[1] == 'P' && dados[2] == 'D' && dados[3] == 'F'
                        && dados[4] == '-') {
                    throw ApiException.badRequest("PDF inválido ou não permitido.");
                }
                throw formatoInvalido(politica);
            }
            detectado = tipo.get();
            if (!politica.aceita(detectado)) throw formatoInvalido(politica);
            if (detectado == TipoReal.WEBP && !processador.aceitaWebp()) throw formatoInvalido(politica);

            if (!detectado.imagem()) {
                return new ArquivoValidado(detectado, dados, NomeDeArquivo.sanitizar(nomeOriginal, detectado));
            }
            processador.conferirLimites(processador.lerCabecalho(dados, detectado));
            ProcessadorImagem.ImagemLimpa limpa = processador.reencodar(dados, detectado);
            if (limpa.bytes().length > maximo) throw tamanhoExcedido(politica, maximo);
            return new ArquivoValidado(limpa.tipo(), limpa.bytes(), NomeDeArquivo.sanitizar(nomeOriginal, limpa.tipo()));
        } catch (ApiException e) {
            log.warn("Upload recusado: usuario={} motivo=\"{}\" tipoDetectado={} nome=\"{}\" declarado=\"{}\"",
                    usuarioId, e.getMessage(), detectado, NomeDeArquivo.sanitizarSemTipo(nomeOriginal),
                    NomeDeArquivo.sanitizarSemTipo(tipoDeclarado));
            throw e;
        }
    }

    /** Extensão bloqueada em qualquer posição depois do nome-base: {@code foto.jpg.svg}, {@code A.PHP.EXE}. */
    static boolean extensaoBloqueada(String nome) {
        if (nome == null) return false;
        String n = nome.replace('\\', '/');
        n = n.substring(n.lastIndexOf('/') + 1).toLowerCase(Locale.ROOT);
        String[] partes = n.split("\\.", -1);
        for (int i = 1; i < partes.length; i++) {
            if (EXTENSOES_BLOQUEADAS.contains(partes[i].trim())) return true;
        }
        return false;
    }

    private static ApiException formatoInvalido(Politica politica) {
        return ApiException.badRequest(politica == Politica.FOTO_PERFIL
                ? "Formato inválido. Envie uma imagem JPEG, PNG ou WebP."
                : "Formato inválido. Envie JPEG, PNG, WebP, PDF ou áudio.");
    }

    private static ApiException tamanhoExcedido(Politica politica, long maximo) {
        long mb = Math.max(1, maximo / (1024 * 1024));
        return ApiException.badRequest(politica == Politica.FOTO_PERFIL
                ? "A imagem deve ter no máximo " + mb + " MB."
                : "Cada arquivo deve ter no máximo " + mb + " MB.");
    }
}
