package com.nexo.upload;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class DetectorDeTipoTest {

    private static byte[] b(int... valores) {
        byte[] r = new byte[Math.max(valores.length, 16)];
        for (int i = 0; i < valores.length; i++) r[i] = (byte) valores[i];
        return r;
    }

    @Test
    @DisplayName("assinaturas de áudio")
    void audio() {
        assertThat(DetectorDeTipo.detectar(ArquivosMaliciososDeTeste.audioWebm())).contains(TipoReal.AUDIO_WEBM);
        assertThat(DetectorDeTipo.detectar(ArquivosMaliciososDeTeste.audioOgg())).contains(TipoReal.AUDIO_OGG);
        assertThat(DetectorDeTipo.detectar(ArquivosMaliciososDeTeste.audioWav())).contains(TipoReal.AUDIO_WAV);
        assertThat(DetectorDeTipo.detectar(b('I', 'D', '3', 4))).contains(TipoReal.AUDIO_MP3);
        assertThat(DetectorDeTipo.detectar(b(0xFF, 0xFB, 0x90, 0))).contains(TipoReal.AUDIO_MP3);
        assertThat(DetectorDeTipo.detectar(b(0xFF, 0xF1, 0x50, 0x80))).contains(TipoReal.AUDIO_AAC);
        assertThat(DetectorDeTipo.detectar(b(0xFF, 0xF9, 0x50, 0x80))).contains(TipoReal.AUDIO_AAC);
        assertThat(DetectorDeTipo.detectar(b(0, 0, 0, 0x20, 'f', 't', 'y', 'p', 'M', '4', 'A', ' '))).contains(TipoReal.AUDIO_MP4);
    }

    @Test
    @DisplayName("WebP exige RIFF com tamanho coerente; WAV e WebP não se confundem")
    void riff() {
        ByteBuffer ok = ByteBuffer.allocate(20).order(ByteOrder.LITTLE_ENDIAN);
        ok.put("RIFF".getBytes(StandardCharsets.ISO_8859_1)).putInt(12).put("WEBP".getBytes(StandardCharsets.ISO_8859_1));
        assertThat(DetectorDeTipo.detectar(ok.array())).contains(TipoReal.WEBP);
        ByteBuffer incoerente = ByteBuffer.allocate(20).order(ByteOrder.LITTLE_ENDIAN);
        incoerente.put("RIFF".getBytes(StandardCharsets.ISO_8859_1)).putInt(5000).put("WEBP".getBytes(StandardCharsets.ISO_8859_1));
        assertThat(DetectorDeTipo.detectar(incoerente.array())).isEmpty();
        assertThat(DetectorDeTipo.detectar(ArquivosMaliciososDeTeste.audioWav())).contains(TipoReal.AUDIO_WAV);
    }

    @Test
    @DisplayName("GIF, BMP, executáveis, markup e compactados não são tipos permitidos")
    void proibidos() {
        assertThat(DetectorDeTipo.detectar("GIF89a......".getBytes(StandardCharsets.ISO_8859_1))).isEmpty();
        assertThat(DetectorDeTipo.detectar(ArquivosMaliciososDeTeste.executavelComoJpg())).isEmpty();
        assertThat(DetectorDeTipo.detectar(ArquivosMaliciososDeTeste.svgComScript(true))).isEmpty();
        assertThat(DetectorDeTipo.pareceMarkup(ArquivosMaliciososDeTeste.svgComScript(true))).isTrue();
        assertThat(DetectorDeTipo.ehExecutavel(ArquivosMaliciososDeTeste.executavelComoJpg())).isTrue();
        assertThat(DetectorDeTipo.assinaturaDeCompactado(ArquivosMaliciososDeTeste.zipBombAninhada(1))).isTrue();
        assertThat(DetectorDeTipo.assinaturaDeCompactado(ArquivosMaliciososDeTeste.jpeg(8, 8))).isFalse();
    }
}
