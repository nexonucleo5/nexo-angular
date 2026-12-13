package com.nexo.upload;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.zip.CRC32;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Arquivos hostis e arquivos válidos mínimos, sempre gerados em memória dentro do teste.
 * Nada aqui é gravado como arquivo binário no repositório nem enviado a produção.
 */
public final class ArquivosMaliciososDeTeste {

    private ArquivosMaliciososDeTeste() {}

    // ── hostis ──────────────────────────────────────────────────────────────

    public static byte[] svgComScript(boolean comBom) {
        byte[] svg = ("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>")
                .getBytes(StandardCharsets.UTF_8);
        return comBom ? concat(new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF}, svg) : svg;
    }

    /** Cabeçalho de executável do Windows; o teste dá a ele o nome {@code foto.jpg}. */
    public static byte[] executavelComoJpg() {
        byte[] b = new byte[256];
        b[0] = 'M';
        b[1] = 'Z';
        return b;
    }

    /** JPEG válido de 8x8 com um {@code <script>} colado no final. */
    public static byte[] jpegPoliglota() {
        return concat(jpeg(8, 8), "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8));
    }

    /** ZIP dentro de ZIP por {@code niveis} níveis, cada um com uma entrada de zeros: poucos KB, expande a GB. */
    public static byte[] zipBombAninhada(int niveis) {
        byte[] atual = zipDe("zeros.bin", new byte[4 * 1024 * 1024]);
        for (int i = 1; i < niveis; i++) atual = zipDe("nivel" + i + ".zip", atual);
        return atual;
    }

    /**
     * PNG de {@code lado} x {@code lado} px (1 bit, tons de cinza) escrito em streaming:
     * o IDAT sai linha a linha de um deflater, sem nunca criar um {@link BufferedImage}.
     */
    public static byte[] pngGigante(int lado) {
        return pngSintetico(lado, lado);
    }

    /** PNG de 1 bit e tons de cinza com as dimensões pedidas, sem criar a imagem em memória. */
    public static byte[] pngSintetico(int largura, int altura) {
        int lado = largura;
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            out.write(new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
            ByteBuffer ihdr = ByteBuffer.allocate(13);
            ihdr.putInt(largura).putInt(altura).put((byte) 1).put((byte) 0).put((byte) 0).put((byte) 0).put((byte) 0);
            chunk(out, "IHDR", ihdr.array());
            ByteArrayOutputStream idat = new ByteArrayOutputStream();
            try (DeflaterOutputStream d = new DeflaterOutputStream(idat, new Deflater(9))) {
                byte[] linha = new byte[1 + (lado + 7) / 8];
                for (int y = 0; y < altura; y++) d.write(linha);
            }
            chunk(out, "IDAT", idat.toByteArray());
            chunk(out, "IEND", new byte[0]);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** JPEG com EXIF (orientação e GPS), XMP e comentário. Contém "Exif", "GPS" e "http://ns.adobe.com/xap". */
    public static byte[] jpegComExif(int largura, int altura, int orientacao, boolean gps) {
        byte[] base = jpeg(largura, altura);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(base, 0, 2); // SOI
        segmento(out, 0xE1, concat("Exif\0\0".getBytes(StandardCharsets.ISO_8859_1), tiff(orientacao, gps)));
        segmento(out, 0xE1, ("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>GPS-LAT 51.5</x:xmpmeta>")
                .getBytes(StandardCharsets.ISO_8859_1));
        segmento(out, 0xFE, "comentario com GPS".getBytes(StandardCharsets.ISO_8859_1));
        out.write(base, 2, base.length - 2);
        return out.toByteArray();
    }

    /** PNG válido com chunk tEXt (GPS, Exif, xap) depois do IHDR e lixo com {@code <script>} depois do IEND. */
    public static byte[] pngComMetadados(int largura, int altura) {
        try {
            byte[] base = png(largura, altura);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            out.write(base, 0, 33); // assinatura (8) + IHDR (25)
            chunk(out, "tEXt", "Comment\0GPS Exif http://ns.adobe.com/xap".getBytes(StandardCharsets.ISO_8859_1));
            out.write(base, 33, base.length - 33);
            out.write("<script>alert(1)</script>".getBytes(StandardCharsets.ISO_8859_1));
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** PDF válido com {@code tamanho} bytes (preenchimento em comentário antes do %%EOF). */
    public static byte[] pdfDeTamanho(int tamanho) {
        String cabeca = "%PDF-1.4\n%";
        String cauda = "\n%%EOF\n";
        int preenchimento = Math.max(0, tamanho - cabeca.length() - cauda.length());
        return (cabeca + "x".repeat(preenchimento) + cauda).getBytes(StandardCharsets.ISO_8859_1);
    }

    public static byte[] htmlComoPdf() {
        return "<html><body>Entre com sua senha</body></html>".getBytes(StandardCharsets.UTF_8);
    }

    // ── válidos mínimos ─────────────────────────────────────────────────────

    public static byte[] jpeg(int largura, int altura) {
        return imagem(largura, altura, "jpg", false);
    }

    public static byte[] png(int largura, int altura) {
        return imagem(largura, altura, "png", false);
    }

    public static byte[] pngComAlfa(int largura, int altura) {
        return imagem(largura, altura, "png", true);
    }

    /** WebP sem perda de 1x1 px (constante base64 conhecida); só decodifica com o plugin instalado. */
    public static byte[] webp() {
        return Base64.getDecoder().decode("UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==");
    }

    public static byte[] pdfMinimo() {
        return ("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n")
                .getBytes(StandardCharsets.ISO_8859_1);
    }

    public static byte[] pdfComMarcador(String marcador) {
        return ("%PDF-1.4\n1 0 obj\n<< /Type /Catalog " + marcador + " >>\nendobj\n%%EOF\n")
                .getBytes(StandardCharsets.ISO_8859_1);
    }

    public static byte[] audioWebm() {
        return concat(new byte[]{0x1A, 0x45, (byte) 0xDF, (byte) 0xA3}, new byte[64]);
    }

    public static byte[] audioOgg() {
        return concat("OggS".getBytes(StandardCharsets.ISO_8859_1), new byte[64]);
    }

    public static byte[] audioWav() {
        ByteBuffer b = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        b.put("RIFF".getBytes(StandardCharsets.ISO_8859_1)).putInt(36).put("WAVE".getBytes(StandardCharsets.ISO_8859_1));
        return b.array();
    }

    // ── auxiliares ──────────────────────────────────────────────────────────

    public static byte[] concat(byte[] a, byte[] b) {
        byte[] r = new byte[a.length + b.length];
        System.arraycopy(a, 0, r, 0, a.length);
        System.arraycopy(b, 0, r, a.length, b.length);
        return r;
    }

    private static byte[] imagem(int largura, int altura, String formato, boolean alfa) {
        try {
            BufferedImage img = new BufferedImage(largura, altura,
                    alfa ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
            for (int y = 0; y < altura; y++) {
                for (int x = 0; x < largura; x++) {
                    img.setRGB(x, y, new Color((x * 37) % 256, (y * 53) % 256, (x + y) * 11 % 256,
                            alfa ? 128 : 255).getRGB());
                }
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(img, formato, out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static byte[] zipDe(String nome, byte[] conteudo) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (ZipOutputStream zip = new ZipOutputStream(out)) {
                zip.putNextEntry(new ZipEntry(nome));
                zip.write(conteudo);
                zip.closeEntry();
            }
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void chunk(ByteArrayOutputStream out, String tipo, byte[] dados) throws IOException {
        byte[] t = tipo.getBytes(StandardCharsets.ISO_8859_1);
        out.write(ByteBuffer.allocate(4).putInt(dados.length).array());
        out.write(t);
        out.write(dados);
        CRC32 crc = new CRC32();
        crc.update(t);
        crc.update(dados);
        out.write(ByteBuffer.allocate(4).putInt((int) crc.getValue()).array());
    }

    private static void segmento(ByteArrayOutputStream out, int marcador, byte[] payload) {
        out.write(0xFF);
        out.write(marcador);
        out.write((payload.length + 2) >> 8);
        out.write((payload.length + 2) & 0xFF);
        out.write(payload, 0, payload.length);
    }

    /** TIFF little-endian: IFD0 com orientação (e ponteiro de GPS) e, se pedido, um IFD de GPS. */
    private static byte[] tiff(int orientacao, boolean gps) {
        int entradas = gps ? 2 : 1;
        int gpsOffset = 8 + 2 + entradas * 12 + 4;
        ByteBuffer b = ByteBuffer.allocate(gpsOffset + (gps ? 2 + 12 + 4 : 0)).order(ByteOrder.LITTLE_ENDIAN);
        b.put((byte) 'I').put((byte) 'I').putShort((short) 42).putInt(8);
        b.putShort((short) entradas);
        b.putShort((short) 0x0112).putShort((short) 3).putInt(1).putShort((short) orientacao).putShort((short) 0);
        if (gps) b.putShort((short) 0x8825).putShort((short) 4).putInt(1).putInt(gpsOffset);
        b.putInt(0);
        if (gps) {
            b.putShort((short) 1);
            b.putShort((short) 1).putShort((short) 2).putInt(2).put((byte) 'S').put((byte) 0).putShort((short) 0);
            b.putInt(0);
        }
        return b.array();
    }
}
