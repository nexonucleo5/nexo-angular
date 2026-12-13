package com.nexo.service;

import com.nexo.api.ApiException;
import com.nexo.domain.ChatAnexo;
import com.nexo.domain.ChatMensagem;
import com.nexo.domain.ChatMensagemOculta;
import com.nexo.domain.Role;
import com.nexo.domain.Usuario;
import com.nexo.repository.ChatAnexoRepository;
import com.nexo.repository.ChatMensagemOcultaRepository;
import com.nexo.repository.ChatMensagemRepository;
import com.nexo.repository.UsuarioRepository;
import com.nexo.upload.ArquivoValidado;
import com.nexo.upload.CotaUpload;
import com.nexo.upload.Politica;
import com.nexo.upload.UploadConfig;
import com.nexo.upload.ValidadorUpload;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import com.nexo.upload.NomeDeArquivo;
import java.util.stream.Collectors;

/** Chat direto em tempo real entre usuários de papéis diferentes. Persiste o histórico. */
@Service
public class ChatService {

    /** Teto de mensagens devolvidas por conversa — ver {@link #historico}. */
    private static final int LIMITE_HISTORICO = 200;

    /** Anexos aceitos por mensagem (arquivos e/ou áudio gravado). */
    public static final int MAX_ANEXOS = 3;
    /**
     * Tamanho máximo do texto de uma mensagem — o mesmo de {@code ChatMensagem.texto}
     * ({@code @Column(length = 2000)}). Sem o teto aqui, uma mensagem maior que a coluna
     * estourava no banco, a exceção saía do handler do WebSocket e a conexão do usuário caía.
     */
    public static final int TAMANHO_MAXIMO_MENSAGEM = 2000;

    public record ContatoDTO(Long id, String nome, String papel, String foto) {}

    public record AnexoDTO(String id, String nome, String tipo, long tamanho) {
        static AnexoDTO of(ChatAnexoRepository.Metadados a) {
            return new AnexoDTO(a.getId(), a.getNome(), a.getTipoConteudo(), a.getTamanho());
        }

        static AnexoDTO of(ChatAnexo a) {
            return new AnexoDTO(a.getId(), a.getNome(), a.getTipoConteudo(), a.getTamanho());
        }
    }

    public record ChatMensagemDTO(Long id, Long de, String deNome, Long para, String texto, Instant criadaEm,
                                  List<AnexoDTO> anexos) {
        static ChatMensagemDTO of(ChatMensagem m, List<AnexoDTO> anexos) {
            return new ChatMensagemDTO(m.getId(), m.getRemetenteId(), m.getRemetenteNome(),
                    m.getDestinatarioId(), m.getTexto(), m.getCriadaEm(), anexos);
        }
    }

    /** Evento enviado pelo WebSocket aos dois lados quando uma mensagem é apagada. */
    public record MensagemApagadaDTO(String tipo, Long id, Long de, Long para) {
        MensagemApagadaDTO(Long id, Long de, Long para) {
            this("APAGADA", id, de, para);
        }
    }

    /**
     * Evento enviado pelo WebSocket só às abas de quem apagou "para mim" — o outro
     * participante não fica sabendo.
     */
    public record MensagemOcultadaDTO(String tipo, Long id, Long de, Long para) {
        MensagemOcultadaDTO(Long id, Long de, Long para) {
            this("OCULTADA", id, de, para);
        }
    }

    /**
     * Evento enviado pelo WebSocket aos dois lados quando um anexo é apagado e a mensagem
     * continua (tem texto ou outros anexos). Se era o último conteúdo, vai {@link MensagemApagadaDTO}.
     */
    public record AnexoApagadoDTO(String tipo, Long mensagemId, String anexoId, Long de, Long para) {
        AnexoApagadoDTO(Long mensagemId, String anexoId, Long de, Long para) {
            this("ANEXO_APAGADO", mensagemId, anexoId, de, para);
        }
    }

    /** Bytes de um anexo prontos para o download. */
    public record ConteudoAnexo(String nome, String tipo, byte[] dados) {}

    private final ChatMensagemRepository mensagens;
    private final ChatAnexoRepository anexos;
    private final ChatMensagemOcultaRepository ocultas;
    private final UsuarioRepository usuarios;
    private final ConfiguracaoService configuracoes;
    private final ValidadorUpload validador;
    private final UploadConfig uploadConfig;

    public ChatService(ChatMensagemRepository mensagens, ChatAnexoRepository anexos,
                       ChatMensagemOcultaRepository ocultas, UsuarioRepository usuarios,
                       ConfiguracaoService configuracoes, ValidadorUpload validador, UploadConfig uploadConfig) {
        this.mensagens = mensagens;
        this.anexos = anexos;
        this.ocultas = ocultas;
        this.usuarios = usuarios;
        this.configuracoes = configuracoes;
        this.validador = validador;
        this.uploadConfig = uploadConfig;
    }

    /**
     * Papéis com quem cada perfil pode conversar. A conversa é sempre entre papéis
     * diferentes — aluno↔aluno, professor↔professor e diretor↔diretor não são permitidos.
     *
     * <p>Tabela montada uma vez: as listas são imutáveis e não dependem de nada em
     * tempo de execução, então não faz sentido alocar uma nova a cada chamada — e
     * {@link #podeConversar} é chamado a cada mensagem que trafega no WebSocket.
     */
    private static final Map<Role, List<Role>> INTERLOCUTORES = new EnumMap<>(Map.of(
            Role.ALUNO,     List.of(Role.PROFESSOR, Role.DIRETOR),
            Role.PROFESSOR, List.of(Role.ALUNO, Role.DIRETOR),
            Role.DIRETOR,   List.of(Role.ALUNO, Role.PROFESSOR)));

    /**
     * Contatos disponíveis para o usuário, conforme {@link #INTERLOCUTORES}.
     *
     * <p>Para o aluno, o professor que desligou "Perfil visível para alunos" vem sem a
     * foto (a tela cai no avatar padrão). Continua na lista: tirar o professor do chat
     * deixaria o aluno sem como falar com ele.
     */
    @Transactional(readOnly = true)
    public List<ContatoDTO> contatos(Long usuarioId) {
        Role meuPapel = usuarios.findRoleById(usuarioId).orElse(null);
        if (meuPapel == null || !INTERLOCUTORES.containsKey(meuPapel)) return List.of();
        List<Usuario> lista = usuarios.findByRoleInOrderByNome(INTERLOCUTORES.get(meuPapel)).stream()
                .filter(u -> !u.getId().equals(usuarioId))
                .toList();

        Set<Long> semFoto = meuPapel != Role.ALUNO ? Set.of()
                : configuracoes.comPerfilOcultoParaAlunos(lista.stream()
                        .filter(u -> u.getRole() == Role.PROFESSOR).map(Usuario::getId).toList());

        return lista.stream()
                .map(u -> new ContatoDTO(u.getId(), u.getNome(), u.getRole().name(),
                        semFoto.contains(u.getId()) ? null : u.getFoto()))
                .toList();
    }

    /**
     * O par pode trocar mensagens? Verificado no servidor a cada envio, já que o
     * destinatário chega pelo WebSocket e não dá para confiar apenas na lista do cliente.
     * Consulta só a coluna do papel — carregar as duas entidades aqui enchia o contexto
     * de persistência a cada mensagem trocada.
     */
    @Transactional(readOnly = true)
    public boolean podeConversar(Long remetenteId, Long destinatarioId) {
        if (remetenteId == null || destinatarioId == null || remetenteId.equals(destinatarioId)) return false;
        Role de = usuarios.findRoleById(remetenteId).orElse(null);
        Role para = usuarios.findRoleById(destinatarioId).orElse(null);
        if (de == null || para == null) return false;
        // getOrDefault: papéis fora da tabela (ADMIN) não conversam — e não podem virar NPE.
        return INTERLOCUTORES.getOrDefault(de, List.of()).contains(para);
    }

    /**
     * Últimas mensagens da conversa, em ordem cronológica. O corte em
     * {@link #LIMITE_HISTORICO} dá teto ao consumo de memória do endpoint: a tela
     * mostra o fim da conversa, e sem limite o request piorava indefinidamente
     * conforme o par acumulava histórico.
     */
    @Transactional(readOnly = true)
    public List<ChatMensagemDTO> historico(Long usuarioId, Long outroId) {
        // A mesma regra do envio vale para a leitura: sem ela, GET /api/chat/{id} devolvia
        // a conversa com qualquer id informado — inclusive a de pares que o WebSocket
        // jamais deixaria trocar mensagem. Id inexistente cai aqui também (403, e não 404),
        // para a resposta não servir de oráculo de quais usuários existem.
        if (!podeConversar(usuarioId, outroId)) {
            throw ApiException.forbidden("Você não pode acessar esta conversa.");
        }
        List<ChatMensagem> recentes =
                mensagens.conversaRecente(usuarioId, outroId, PageRequest.of(0, LIMITE_HISTORICO));

        // Metadados dos anexos de todas as mensagens numa query só (sem os bytes).
        Map<Long, List<AnexoDTO>> anexosPorMensagem = recentes.isEmpty() ? Map.of()
                : anexos.findByMensagemIdInOrderByCriadoEm(recentes.stream().map(ChatMensagem::getId).toList())
                        .stream()
                        .collect(Collectors.groupingBy(ChatAnexoRepository.Metadados::getMensagemId,
                                LinkedHashMap::new,
                                Collectors.mapping(AnexoDTO::of, Collectors.toList())));

        // A query vem do mais novo para o mais antigo (é assim que se pega o fim da
        // lista no banco); a resposta precisa da ordem cronológica.
        List<ChatMensagemDTO> historico = new ArrayList<>(recentes.size());
        for (int i = recentes.size() - 1; i >= 0; i--) {
            ChatMensagem m = recentes.get(i);
            historico.add(ChatMensagemDTO.of(m, anexosPorMensagem.getOrDefault(m.getId(), List.of())));
        }
        return historico;
    }

    /** Mensagem só de texto (caminho do WebSocket). */
    @Transactional
    public ChatMensagemDTO salvar(Long remetenteId, String remetenteNome, Long destinatarioId, String texto) {
        String limpo = texto.trim();
        if (limpo.length() > TAMANHO_MAXIMO_MENSAGEM) limpo = limpo.substring(0, TAMANHO_MAXIMO_MENSAGEM);
        ChatMensagem m = new ChatMensagem(remetenteId, remetenteNome, destinatarioId, limpo, Instant.now());
        return ChatMensagemDTO.of(mensagens.save(m), List.of());
    }

    /**
     * Mensagem com anexos (arquivos e/ou áudio gravado), enviada por multipart. O texto
     * é opcional quando há anexo. Toda a validação acontece antes de gravar qualquer coisa.
     */
    @Transactional
    public ChatMensagemDTO salvarComAnexos(Long remetenteId, String remetenteNome, Long destinatarioId,
                                           String texto, List<MultipartFile> arquivos) {
        if (!podeConversar(remetenteId, destinatarioId)) {
            throw ApiException.forbidden("Você não pode conversar com este usuário.");
        }
        List<MultipartFile> validos = arquivos == null ? List.of()
                : arquivos.stream().filter(a -> a != null && !a.isEmpty()).toList();
        String limpo = texto == null ? "" : texto.trim();

        if (validos.isEmpty() && limpo.isEmpty()) {
            throw ApiException.badRequest("Envie um texto ou ao menos um arquivo.");
        }
        if (validos.size() > MAX_ANEXOS) {
            throw ApiException.badRequest("Envie no máximo " + MAX_ANEXOS + " arquivos por mensagem.");
        }
        if (limpo.length() > TAMANHO_MAXIMO_MENSAGEM) {
            throw ApiException.badRequest("A mensagem deve ter no máximo " + TAMANHO_MAXIMO_MENSAGEM + " caracteres.");
        }
        // Valida tudo antes de gravar a mensagem: o tipo vem dos bytes, a imagem sai sem
        // EXIF/GPS e o nome é o sanitizado. Uma recusa cancela o envio inteiro.
        List<ArquivoValidado> prontos = new ArrayList<>(validos.size());
        long novoTotal = 0;
        for (MultipartFile a : validos) {
            if (a.getSize() > uploadConfig.anexoMaxBytes) {
                throw ApiException.badRequest("Cada arquivo deve ter no máximo "
                        + uploadConfig.anexoMaxBytes / (1024 * 1024) + " MB.");
            }
            byte[] dados;
            try {
                dados = a.getBytes();
            } catch (Exception e) {
                throw ApiException.badRequest("Não foi possível ler o arquivo enviado.");
            }
            ArquivoValidado v = validador.validar(remetenteId, dados, a.getOriginalFilename(), a.getContentType(),
                    Politica.ANEXO_CHAT);
            novoTotal += v.bytes().length;
            prontos.add(v);
        }
        if (novoTotal > 0 && !CotaUpload.cabe(anexos.somaTamanhoPorRemetente(remetenteId), novoTotal,
                uploadConfig.cotaBytesPorUsuario)) {
            throw ApiException.payloadTooLarge(
                    "Cota de arquivos esgotada. Apague mensagens com anexos para liberar espaço.");
        }
        Instant agora = Instant.now();
        ChatMensagem m = mensagens.save(new ChatMensagem(remetenteId, remetenteNome, destinatarioId, limpo, agora));
        List<AnexoDTO> salvos = new ArrayList<>(prontos.size());
        for (ArquivoValidado v : prontos) {
            ChatAnexo anexo = new ChatAnexo(NomeDeArquivo.novaChave(), m.getId(), v.nomeExibicao(),
                    v.tipo().mime(), v.bytes(), agora);
            salvos.add(AnexoDTO.of(anexos.save(anexo)));
        }
        return ChatMensagemDTO.of(m, salvos);
    }

    /**
     * Apaga a mensagem (e os anexos) para os dois lados. Só o autor pode apagar.
     * Quem não participa da conversa recebe 404, para não confirmar que o id existe.
     */
    @Transactional
    public MensagemApagadaDTO apagar(Long usuarioId, Long mensagemId) {
        ChatMensagem m = mensagens.findById(mensagemId)
                .filter(x -> participa(usuarioId, x))
                .orElseThrow(() -> ApiException.notFound("Mensagem não encontrada."));
        if (!m.getRemetenteId().equals(usuarioId)) {
            throw ApiException.forbidden("Só quem enviou pode apagar a mensagem.");
        }
        anexos.deleteByMensagemId(m.getId());
        ocultas.deleteByMensagemId(m.getId());
        mensagens.delete(m);
        return new MensagemApagadaDTO(m.getId(), m.getRemetenteId(), m.getDestinatarioId());
    }

    /**
     * "Apagar para mim": some só do histórico de quem pediu; o outro continua vendo.
     * Vale para mensagem própria ou recebida. Repetir o pedido não dá erro.
     */
    @Transactional
    public MensagemOcultadaDTO ocultar(Long usuarioId, Long mensagemId) {
        ChatMensagem m = mensagens.findById(mensagemId)
                .filter(x -> participa(usuarioId, x))
                .orElseThrow(() -> ApiException.notFound("Mensagem não encontrada."));
        if (!ocultas.existsByUsuarioIdAndMensagemId(usuarioId, m.getId())) {
            ocultas.save(new ChatMensagemOculta(usuarioId, m.getId(), Instant.now()));
        }
        return new MensagemOcultadaDTO(m.getId(), m.getRemetenteId(), m.getDestinatarioId());
    }

    /**
     * Apaga um anexo isolado. Só o remetente da mensagem pode; os demais (inclusive o
     * destinatário) recebem 404, como em {@link #apagar}. Se a mensagem fica sem texto e
     * sem anexos, ela some também.
     */
    @Transactional
    public Object apagarAnexo(Long usuarioId, String anexoId) {
        ChatAnexoRepository.Conteudo c = anexos.findConteudoById(anexoId)
                .orElseThrow(() -> ApiException.notFound("Arquivo não encontrado."));
        ChatMensagem m = mensagens.findById(c.getMensagemId())
                .filter(x -> x.getRemetenteId().equals(usuarioId))
                .orElseThrow(() -> ApiException.notFound("Arquivo não encontrado."));
        anexos.deleteById(anexoId);
        anexos.flush();
        boolean semTexto = m.getTexto() == null || m.getTexto().isBlank();
        if (semTexto && !anexos.existsByMensagemId(m.getId())) {
            ocultas.deleteByMensagemId(m.getId());
            mensagens.delete(m);
            return new MensagemApagadaDTO(m.getId(), m.getRemetenteId(), m.getDestinatarioId());
        }
        return new AnexoApagadoDTO(m.getId(), anexoId, m.getRemetenteId(), m.getDestinatarioId());
    }
    /** Bytes do anexo, se quem pede participa da conversa. */
    @Transactional(readOnly = true)
    public ConteudoAnexo anexo(Long usuarioId, String anexoId) {
        ChatAnexoRepository.Conteudo c = anexos.findConteudoById(anexoId)
                .orElseThrow(() -> ApiException.notFound("Arquivo não encontrado."));
        mensagens.findById(c.getMensagemId())
                .filter(m -> participa(usuarioId, m))
                // Quem apagou "para mim" também perde o acesso aos anexos da mensagem.
                .filter(m -> !ocultas.existsByUsuarioIdAndMensagemId(usuarioId, m.getId()))
                .orElseThrow(() -> ApiException.notFound("Arquivo não encontrado."));
        return new ConteudoAnexo(c.getNome(), c.getTipoConteudo(), c.getDados());
    }

    private static boolean participa(Long usuarioId, ChatMensagem m) {
        return usuarioId.equals(m.getRemetenteId()) || usuarioId.equals(m.getDestinatarioId());
    }
}
