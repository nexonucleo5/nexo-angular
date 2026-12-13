package com.nexo.repository;

import com.nexo.domain.ChatAnexo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ChatAnexoRepository extends JpaRepository<ChatAnexo, String> {

    /** Só os metadados — o histórico nunca carrega os bytes. */
    interface Metadados {
        String getId();
        Long getMensagemId();
        String getNome();
        String getTipoConteudo();
        Long getTamanho();
    }

    /** O necessário para responder o download, fora do contexto de persistência (ver FotoPerfilRepository). */
    interface Conteudo {
        Long getMensagemId();
        String getNome();
        String getTipoConteudo();
        byte[] getDados();
    }

    List<Metadados> findByMensagemIdInOrderByCriadoEm(Collection<Long> mensagemIds);

    Optional<Conteudo> findConteudoById(String id);

    void deleteByMensagemId(Long mensagemId);

    boolean existsByMensagemId(Long mensagemId);

    /**
     * Bytes de anexos que o usuário enviou e ainda não apagou (a cota de upload). Usa o índice
     * (remetente_id, destinatario_id) de chat_mensagens, cujo prefixo é remetente_id.
     */
    @Query("select coalesce(sum(a.tamanho), 0) from ChatAnexo a, ChatMensagem m "
            + "where a.mensagemId = m.id and m.remetenteId = :usuarioId")
    long somaTamanhoPorRemetente(@Param("usuarioId") Long usuarioId);
}
