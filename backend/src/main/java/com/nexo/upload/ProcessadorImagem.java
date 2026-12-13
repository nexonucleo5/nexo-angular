package com.nexo.upload;

import com.nexo.api.ApiException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Iterator;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/**
 * Lê o cabeçalho da imagem (sem decodificar), confere os limites e regrava a imagem sem
 * nenhum metadado. A decodificação completa só acontece depois que as dimensões foram
 * aprovadas, e no máximo {@code decodificacoes-simultaneas} por vez.
 */
@Component
public class ProcessadorImagem {

    public record Dimensoes(int largura, int altura) {}

    public record ImagemLimpa(TipoReal tipo, byte[] bytes, int largura, int altura) {}

    static final String ILEGIVEL = "Não foi possível ler a imagem.";
    private static final float QUALIDADE_JPEG = 0.85f;

    static {
        // Nada de arquivo temporário no disco durante a leitura e a escrita.
        ImageIO.setUseCache(false);
    }

    private final UploadConfig config;
    private final boolean webpHabilitado;
    private final Semaphore decodificacoes;

    @Autowired
    public ProcessadorImagem(UploadConfig config) {
        this(config, true);
    }

    /** {@code webpHabilitado=false} força a recusa de WebP, como se o plugin não estivesse instalado. */
    public ProcessadorImagem(UploadConfig config, boolean webpHabilitado) {
        this.config = config;
        this.webpHabilitado = webpHabilitado && pluginWebpPresente();
        this.decodificacoes = new Semaphore(Math.max(1, config.decodificacoesSimultaneas));
    }

    public boolean aceitaWebp() {
        return webpHabilitado;
    }

    static boolean pluginWebpPresente() {
        return ImageIO.getImageReadersByFormatName("webp").hasNext();
    }

    // ── limites ─────────────────────────────────────────────────────────────

    /** Regra pura: lado maior e total de pixels (em long, sem estouro de int). */
    public static boolean dentroDosLimites(long largura, long altura, int ladoMax, long pixelsMax) {
        return largura > 0 && altura > 0
                && Math.max(largura, altura) <= ladoMax
                && largura * altura <= pixelsMax;
    }

    public void conferirLimites(Dimensoes d) {
        if (!dentroDosLimites(d.largura(), d.altura(), config.ladoMaxPx, config.pixelsMax)) {
            throw ApiException.badRequest("A imagem é grande demais. O máximo é " + config.ladoMaxPx
                    + " px no maior lado.");
        }
    }

    /** Largura e altura direto do cabeçalho do arquivo, sem decodificar os pixels. */
    public Dimensoes lerCabecalho(byte[] dados, TipoReal tipo) {
        try (ImageInputStream in = new MemoryCacheImageInputStream(new ByteArrayInputStream(dados))) {
            ImageReader reader = escolherLeitor(in, tipo);
            try {
                reader.setInput(in, true, true);
                return new Dimensoes(reader.getWidth(0), reader.getHeight(0));
            } finally {
                reader.dispose();
            }
        } catch (ApiException e) {
            throw e;
        } catch (Exception | LinkageError e) {
            throw ApiException.badRequest(ILEGIVEL);
        }
    }

    // ── re-encode ───────────────────────────────────────────────────────────

    /**
     * Decodifica e grava de novo: o resultado não carrega EXIF, GPS, XMP, comentários nem
     * bytes depois do fim da imagem. JPEG volta JPEG (qualidade 0,85), PNG volta PNG e
     * WebP vira PNG (com transparência) ou JPEG (sem). A orientação do EXIF é aplicada
     * aos pixels antes de ser descartada.
     */
    public ImagemLimpa reencodar(byte[] dados, TipoReal tipo) {
        boolean entrou = false;
        try {
            entrou = decodificacoes.tryAcquire(500, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        if (!entrou) {
            throw ApiException.tooManyRequests("UPLOAD_OCUPADO", "Servidor ocupado. Tente novamente em instantes.", 2);
        }
        try {
            BufferedImage origem = decodificar(dados, tipo);
            int orientacao = tipo == TipoReal.JPEG ? orientacaoExif(dados) : 1;
            boolean alfa = tipo != TipoReal.JPEG && origem.getColorModel().hasAlpha();
            BufferedImage saida = aplicarOrientacao(origem, orientacao, alfa);
            TipoReal tipoSaida = alfa || tipo == TipoReal.PNG ? TipoReal.PNG : TipoReal.JPEG;
            return new ImagemLimpa(tipoSaida, codificar(saida, tipoSaida), saida.getWidth(), saida.getHeight());
        } catch (ApiException e) {
            throw e;
        } catch (Exception | LinkageError e) {
            throw ApiException.badRequest(ILEGIVEL);
        } finally {
            decodificacoes.release();
        }
    }

    /** Disponível para os testes: quantas decodificações ainda cabem. */
    int vagasDeDecodificacao() {
        return decodificacoes.availablePermits();
    }

    /** Ocupa uma vaga de decodificação (para testar o 429 com o semáforo esgotado). */
    boolean ocuparVagaParaTeste() {
        return decodificacoes.tryAcquire();
    }

    void liberarVagaParaTeste() {
        decodificacoes.release();
    }

    private ImageReader escolherLeitor(ImageInputStream in, TipoReal tipo) {
        Iterator<ImageReader> it = ImageIO.getImageReaders(in);
        String esperado = tipo.name().toLowerCase();
        while (it.hasNext()) {
            ImageReader r = it.next();
            try {
                if (r.getFormatName().toLowerCase().contains(esperado)) return r;
            } catch (Exception ignorada) {
                // tenta o próximo leitor
            }
            r.dispose();
        }
        throw ApiException.badRequest(ILEGIVEL);
    }

    private BufferedImage decodificar(byte[] dados, TipoReal tipo) throws Exception {
        try (ImageInputStream in = new MemoryCacheImageInputStream(new ByteArrayInputStream(dados))) {
            ImageReader reader = escolherLeitor(in, tipo);
            try {
                reader.setInput(in, true, true);
                BufferedImage img = reader.read(0);
                if (img == null) throw ApiException.badRequest(ILEGIVEL);
                return img;
            } finally {
                reader.dispose();
            }
        }
    }

    private static byte[] codificar(BufferedImage img, TipoReal tipo) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        if (tipo == TipoReal.PNG) {
            if (!ImageIO.write(img, "png", bos)) throw ApiException.badRequest(ILEGIVEL);
            return bos.toByteArray();
        }
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (ImageOutputStream out = new MemoryCacheImageOutputStream(bos)) {
            ImageWriteParam p = writer.getDefaultWriteParam();
            p.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            p.setCompressionQuality(QUALIDADE_JPEG);
            writer.setOutput(out);
            // Metadados nulos: o JDK grava só o cabeçalho JFIF mínimo.
            writer.write(null, new IIOImage(img, null, null), p);
        } finally {
            writer.dispose();
        }
        return bos.toByteArray();
    }

    /**
     * Copia os pixels para uma imagem ARGB/RGB aplicando a orientação EXIF (1 a 8).
     * 1 normal; 2 espelho horizontal; 3 giro de 180°; 4 espelho vertical; 5 transposta;
     * 6 giro de 90° horário; 7 transversa; 8 giro de 90° anti-horário.
     */
    static BufferedImage aplicarOrientacao(BufferedImage src, int orientacao, boolean alfa) {
        int w = src.getWidth();
        int h = src.getHeight();
        boolean troca = orientacao >= 5 && orientacao <= 8;
        int[] in = src.getRGB(0, 0, w, h, null, 0, w);
        int[] out = new int[in.length];
        int ow = troca ? h : w;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int dx;
                int dy;
                switch (orientacao) {
                    case 2 -> { dx = w - 1 - x; dy = y; }
                    case 3 -> { dx = w - 1 - x; dy = h - 1 - y; }
                    case 4 -> { dx = x; dy = h - 1 - y; }
                    case 5 -> { dx = y; dy = x; }
                    case 6 -> { dx = h - 1 - y; dy = x; }
                    case 7 -> { dx = h - 1 - y; dy = w - 1 - x; }
                    case 8 -> { dx = y; dy = w - 1 - x; }
                    default -> { dx = x; dy = y; }
                }
                int pixel = in[y * w + x];
                out[dy * ow + dx] = alfa ? pixel : pixel | 0xFF000000;
            }
        }
        int oh = troca ? w : h;
        BufferedImage dst = new BufferedImage(ow, oh, alfa ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
        dst.setRGB(0, 0, ow, oh, out, 0, ow);
        return dst;
    }

    /** Orientação (tag 0x0112) do EXIF de um JPEG; 1 se não houver ou se algo estiver fora do esperado. */
    static int orientacaoExif(byte[] b) {
        try {
            int i = 2;
            while (i + 4 <= b.length && u(b, i) == 0xFF) {
                int marcador = u(b, i + 1);
                if (marcador == 0xD8 || marcador == 0x01 || (marcador >= 0xD0 && marcador <= 0xD7)) {
                    i += 2;
                    continue;
                }
                if (marcador == 0xDA || marcador == 0xD9) break;
                int tamanho = (u(b, i + 2) << 8) | u(b, i + 3);
                if (tamanho < 2) break;
                if (marcador == 0xE1 && tamanho >= 16 && b[i + 4] == 'E' && b[i + 5] == 'x' && b[i + 6] == 'i'
                        && b[i + 7] == 'f' && b[i + 8] == 0 && b[i + 9] == 0) {
                    return orientacaoDoTiff(b, i + 10, Math.min(b.length, i + 2 + tamanho));
                }
                i += 2 + tamanho;
            }
        } catch (RuntimeException e) {
            // cabeçalho truncado ou malformado: sem rotação
        }
        return 1;
    }

    private static int orientacaoDoTiff(byte[] b, int inicio, int fim) {
        boolean little = b[inicio] == 'I' && b[inicio + 1] == 'I';
        if (!little && !(b[inicio] == 'M' && b[inicio + 1] == 'M')) return 1;
        long ifd = u32(b, inicio + 4, little);
        long pos = inicio + ifd;
        if (ifd < 8 || pos + 2 > fim) return 1;
        int entradas = u16(b, (int) pos, little);
        for (int e = 0; e < entradas; e++) {
            int p = (int) pos + 2 + e * 12;
            if (p + 12 > fim) return 1;
            if (u16(b, p, little) == 0x0112 && u16(b, p + 2, little) == 3) {
                int v = u16(b, p + 8, little);
                return v >= 1 && v <= 8 ? v : 1;
            }
        }
        return 1;
    }

    private static int u(byte[] b, int i) {
        return b[i] & 0xFF;
    }

    private static int u16(byte[] b, int i, boolean little) {
        return little ? u(b, i) | (u(b, i + 1) << 8) : (u(b, i) << 8) | u(b, i + 1);
    }

    private static long u32(byte[] b, int i, boolean little) {
        long a = u16(b, i, little);
        long c = u16(b, i + 2, little);
        return little ? a | (c << 16) : (a << 16) | c;
    }
}
