package com.nexo.web;

import com.nexo.api.ApiException;
import com.nexo.security.JanelaDeTentativas;
import com.nexo.security.UsuarioAutenticado;
import com.nexo.security.WsTicketService;
import com.nexo.service.ChatService;
import com.nexo.upload.CabecalhosDeEntrega;
import com.nexo.upload.NomeDeArquivo;
import com.nexo.upload.UploadConfig;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Histórico e contatos do chat direto. Mensagem só de texto vai pelo WebSocket;
 * mensagem com anexo (arquivo ou áudio) e o apagar passam por aqui e são
 * distribuídos ao vivo pelo {@link ChatWebSocketHandler}.
 */
@RestController
@RequestMapping("/api/chat")
@PreAuthorize("hasAnyRole('ALUNO','PROFESSOR','DIRETOR')")
public class ChatController {

    /** Limita gravações multipart, que armazenam bytes no banco e decodificam imagem. */
    private final JanelaDeTentativas enviosPorMinuto;
    private final JanelaDeTentativas enviosPorHora;
    private final ChatService chat;
    private final WsTicketService wsTickets;
    private final ChatWebSocketHandler ws;

    public ChatController(ChatService chat, WsTicketService wsTickets, ChatWebSocketHandler ws,
                          UploadConfig uploadConfig) {
        this.enviosPorMinuto = new JanelaDeTentativas(uploadConfig.chatEnviosPorMinuto, Duration.ofMinutes(1));
        this.enviosPorHora = new JanelaDeTentativas(uploadConfig.chatEnviosPorHora, Duration.ofHours(1));
        this.chat = chat;
        this.wsTickets = wsTickets;
        this.ws = ws;
    }

    @GetMapping("/contatos")
    public List<ChatService.ContatoDTO> contatos(@AuthenticationPrincipal UsuarioAutenticado principal) {
        return chat.contatos(principal.id());
    }

    @GetMapping("/{outroId}")
    public List<ChatService.ChatMensagemDTO> historico(@AuthenticationPrincipal UsuarioAutenticado principal,
                                                       @PathVariable Long outroId) {
        return chat.historico(principal.id(), outroId);
    }

    /** Mensagem com até 3 anexos (arquivos e/ou áudio gravado) e texto opcional. */
    @PostMapping(value = "/{outroId}/mensagens", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatService.ChatMensagemDTO enviarComAnexos(@AuthenticationPrincipal UsuarioAutenticado principal,
                                                       @PathVariable Long outroId,
                                                       @RequestParam(value = "texto", required = false) String texto,
                                                       @RequestPart(value = "arquivos", required = false)
                                                       List<MultipartFile> arquivos) {
        String chave = String.valueOf(principal.id());
        long espera = Math.max(enviosPorMinuto.segundosDeBloqueio(chave), enviosPorHora.segundosDeBloqueio(chave));
        if (espera > 0) {
            throw ApiException.tooManyRequests("CHAT_LIMITE_UPLOAD",
                    "Muitos envios com anexos. Aguarde antes de tentar novamente.", espera);
        }
        enviosPorMinuto.registrarFalha(chave);
        enviosPorHora.registrarFalha(chave);
        ChatService.ChatMensagemDTO salva =
                chat.salvarComAnexos(principal.id(), principal.nome(), outroId, texto, arquivos);
        ws.distribuir(salva.de(), salva.para(), salva);
        return salva;
    }

    /** Apaga a mensagem para os dois lados. Só quem enviou pode apagar. */
    @DeleteMapping("/mensagens/{id}")
    public ResponseEntity<Void> apagar(@AuthenticationPrincipal UsuarioAutenticado principal,
                                       @PathVariable Long id) {
        ChatService.MensagemApagadaDTO evento = chat.apagar(principal.id(), id);
        ws.distribuir(evento.de(), evento.para(), evento);
        return ResponseEntity.noContent().build();
    }

    /** Apaga a mensagem só para quem pediu (própria ou recebida); o outro continua vendo. */
    @PostMapping("/mensagens/{id}/ocultar")
    public ResponseEntity<Void> ocultar(@AuthenticationPrincipal UsuarioAutenticado principal,
                                        @PathVariable Long id) {
        ChatService.MensagemOcultadaDTO evento = chat.ocultar(principal.id(), id);
        ws.enviarAo(principal.id(), evento); // sincroniza as outras abas de quem apagou
        return ResponseEntity.noContent().build();
    }

    /**
     * Download de um anexo, só para os participantes da conversa. Sempre como
     * "attachment", com nosniff e CSP sandbox: abrir a URL direto nunca renderiza o
     * arquivo na origem da aplicação. O tipo é redetectado nos bytes (dado gravado antes
     * da validação, ou adulterado no banco, nunca vira tipo ativo) e a tela busca os bytes
     * via HttpClient (com o token) e exibe imagem/áudio a partir de um blob.
     */
    @GetMapping("/anexos/{id}")
    public ResponseEntity<byte[]> anexo(@AuthenticationPrincipal UsuarioAutenticado principal,
                                        @PathVariable String id) {
        ChatService.ConteudoAnexo a = chat.anexo(principal.id(), id);
        String mime = CabecalhosDeEntrega.mimeDeEntrega(a.dados());
        return ResponseEntity.ok()
                .headers(CabecalhosDeEntrega.para(mime, NomeDeArquivo.sanitizarSemTipo(a.nome()), true))
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=86400")
                .body(a.dados());
    }

    /** Apaga um anexo isolado. Só o remetente da mensagem; os demais recebem 404. */
    @DeleteMapping("/anexos/{id}")
    public ResponseEntity<Void> apagarAnexo(@AuthenticationPrincipal UsuarioAutenticado principal,
                                            @PathVariable String id) {
        Object evento = chat.apagarAnexo(principal.id(), id);
        if (evento instanceof ChatService.MensagemApagadaDTO e) {
            ws.distribuir(e.de(), e.para(), e);
        } else if (evento instanceof ChatService.AnexoApagadoDTO e) {
            ws.distribuir(e.de(), e.para(), e);
        }
        return ResponseEntity.noContent().build();
    }
    /** Ticket de uso único (30s) para o handshake do WebSocket — ver WsTicketService. */
    @GetMapping("/ws-ticket")
    public Map<String, String> wsTicket(@AuthenticationPrincipal UsuarioAutenticado principal) {
        return Map.of("ticket", wsTickets.emitir(principal.id(), principal.nome(), principal.jti()));
    }
}
