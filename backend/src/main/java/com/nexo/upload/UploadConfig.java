package com.nexo.upload;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Limites de upload ({@code nexo.upload.*}). Os padrões estão no application.yml. */
@Component
public class UploadConfig {

    public final long fotoMaxBytes;
    public final long anexoMaxBytes;
    public final int ladoMaxPx;
    public final long pixelsMax;
    public final int decodificacoesSimultaneas;
    public final long cotaBytesPorUsuario;
    public final int chatEnviosPorMinuto;
    public final int chatEnviosPorHora;
    public final int fotoEnviosPorJanela;
    public final int fotoLeiturasPorMinutoIp;
    public final boolean saneaLegados;

    @Autowired
    public UploadConfig(
            @Value("${nexo.upload.foto-max-bytes:2097152}") long fotoMaxBytes,
            @Value("${nexo.upload.anexo-max-bytes:5242880}") long anexoMaxBytes,
            @Value("${nexo.upload.lado-max-px:4096}") int ladoMaxPx,
            @Value("${nexo.upload.pixels-max:12000000}") long pixelsMax,
            @Value("${nexo.upload.decodificacoes-simultaneas:2}") int decodificacoesSimultaneas,
            @Value("${nexo.upload.cota-bytes-por-usuario:52428800}") long cotaBytesPorUsuario,
            @Value("${nexo.upload.chat-envios-por-minuto:20}") int chatEnviosPorMinuto,
            @Value("${nexo.upload.chat-envios-por-hora:100}") int chatEnviosPorHora,
            @Value("${nexo.upload.foto-envios-por-janela:10}") int fotoEnviosPorJanela,
            @Value("${nexo.upload.foto-leituras-por-minuto-ip:300}") int fotoLeiturasPorMinutoIp,
            @Value("${nexo.upload.sanear-legados:false}") boolean saneaLegados) {
        this.fotoMaxBytes = fotoMaxBytes;
        this.anexoMaxBytes = anexoMaxBytes;
        this.ladoMaxPx = ladoMaxPx;
        this.pixelsMax = pixelsMax;
        this.decodificacoesSimultaneas = decodificacoesSimultaneas;
        this.cotaBytesPorUsuario = cotaBytesPorUsuario;
        this.chatEnviosPorMinuto = chatEnviosPorMinuto;
        this.chatEnviosPorHora = chatEnviosPorHora;
        this.fotoEnviosPorJanela = fotoEnviosPorJanela;
        this.fotoLeiturasPorMinutoIp = fotoLeiturasPorMinutoIp;
        this.saneaLegados = saneaLegados;
    }

    /** Valores padrão, para testes unitários sem Spring. */
    public static UploadConfig padrao() {
        return new UploadConfig(2L * 1024 * 1024, 5L * 1024 * 1024, 4096, 12_000_000L, 2,
                50L * 1024 * 1024, 20, 100, 10, 300, false);
    }
}
