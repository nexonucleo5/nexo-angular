package com.nexo.web;

import com.nexo.api.ApiException;
import com.nexo.repository.FotoPerfilRepository;
import com.nexo.security.ClienteIp;
import com.nexo.security.JanelaDeTentativas;
import com.nexo.upload.CabecalhosDeEntrega;
import com.nexo.upload.DecisaoHotlink;
import com.nexo.upload.UploadConfig;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Entrega das fotos de perfil. Público de propósito: a tag &lt;img&gt; não envia o
 * header Authorization. O id é um UUID aleatório, então não dá para varrer as fotos
 * dos usuários por id sequencial, e ele muda a cada novo envio (cache-busting).
 *
 * <p>Como o endpoint não exige login, as compensações são: recusa de uso por outro site
 * ({@code Sec-Fetch-Site: cross-site}), {@code Cross-Origin-Resource-Policy: same-site}
 * (e nenhum {@code Access-Control-Allow-Origin}), cache só no navegador e limite de
 * leituras por IP.
 */
@RestController
public class FotosController {

    private final FotoPerfilRepository fotos;
    private final ClienteIp clienteIp;
    private final JanelaDeTentativas leiturasPorIp;

    public FotosController(FotoPerfilRepository fotos, ClienteIp clienteIp, UploadConfig uploadConfig) {
        this.fotos = fotos;
        this.clienteIp = clienteIp;
        this.leiturasPorIp = new JanelaDeTentativas(uploadConfig.fotoLeiturasPorMinutoIp, Duration.ofMinutes(1));
    }

    @GetMapping("/api/fotos/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> foto(@PathVariable String id, HttpServletRequest requisicao) {
        if (DecisaoHotlink.bloquear(requisicao.getHeader("Sec-Fetch-Site"))) {
            throw ApiException.forbidden("Acesso negado.");
        }
        String ip = clienteIp.de(requisicao);
        long espera = leiturasPorIp.segundosDeBloqueio(ip);
        if (espera > 0) {
            throw ApiException.tooManyRequests("FOTO_LIMITE_LEITURA",
                    "Muitas requisições. Aguarde antes de tentar novamente.", espera);
        }
        leiturasPorIp.registrarFalha(ip);
        FotoPerfilRepository.Conteudo foto = fotos.findConteudoById(id)
                .orElseThrow(() -> ApiException.notFound("Foto não encontrada."));
        return ResponseEntity.ok()
                // O id nunca é reaproveitado, então a imagem pode ser cacheada por muito tempo,
                // mas só no navegador: proxy compartilhado não guarda foto de pessoa.
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
                // nosniff + CSP sandbox, e o tipo vem dos bytes (nunca HTML, SVG ou XML): mesmo
                // dado antigo ou adulterado no banco sai como imagem ou binário genérico.
                .headers(CabecalhosDeEntrega.para(CabecalhosDeEntrega.mimeDeEntrega(foto.getDados()), null, false))
                .header("Cross-Origin-Resource-Policy", "same-site")
                .body(foto.getDados());
    }
}
