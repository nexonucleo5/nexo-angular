package com.nexo.web;

import com.nexo.api.ApiException;
import com.nexo.domain.ConteudoMateria;
import com.nexo.domain.EventoAuditoria;
import com.nexo.domain.Materia;
import com.nexo.domain.Professor;
import com.nexo.repository.ConteudoMateriaRepository;
import com.nexo.repository.ProfessorRepository;
import com.nexo.security.ClienteIp;
import com.nexo.security.UsuarioAutenticado;
import com.nexo.service.AuditoriaService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Conteúdo de matéria publicado pelo próprio professor.
 *
 * <p>Não há etapa de aprovação: o que o professor cria entra no ar na hora, para os alunos
 * da etapa da matéria. A única trava é de escopo — ele só mexe nas matérias que leciona
 * (conferidas pelo id da matéria, não por texto vindo do cliente). Administrador e diretor
 * continuam podendo despublicar pelo catálogo se algo precisar sair do ar.
 *
 * <p>Não existe exclusão: o aluno que já concluiu o conteúdo tem progresso preso a ele.
 * Para tirar de circulação, despublica-se.
 */
@RestController
@RequestMapping("/api/professores/me/conteudos")
@PreAuthorize("hasRole('PROFESSOR')")
@Transactional
public class ConteudosProfessorController {

    private static final int MAX_TITULO = 255;
    private static final int MAX_RESUMO = 500;
    private static final int MAX_TEXTO = 4000;
    private static final int MAX_EXEMPLO = 1000;
    private static final int MAX_MINUTOS = 180;

    private final ProfessorRepository professores;
    private final ConteudoMateriaRepository conteudos;
    private final AuditoriaService auditoria;
    private final ClienteIp clienteIp;

    public ConteudosProfessorController(ProfessorRepository professores, ConteudoMateriaRepository conteudos,
                                        AuditoriaService auditoria, ClienteIp clienteIp) {
        this.professores = professores;
        this.conteudos = conteudos;
        this.auditoria = auditoria;
        this.clienteIp = clienteIp;
    }

    public record MateriaDoProfessorDTO(Long id, String nome, String segmento) {}

    public record ConteudoProfessorDTO(Long id, Long materiaId, String materia, String titulo, String resumo,
                                       String texto, String exemplo, int minutos, int ordem, boolean publicado) {
        static ConteudoProfessorDTO of(ConteudoMateria c) {
            return new ConteudoProfessorDTO(c.getId(), c.getMateria().getId(), c.getMateria().getNome(),
                    c.getTitulo(), c.getResumo(), c.getTexto(), c.getExemplo(),
                    c.getMinutos() == null ? 0 : c.getMinutos(), c.getOrdem(), c.isPublicado());
        }
    }

    public record ConteudoRequest(Long materiaId, String titulo, String resumo, String texto,
                                  String exemplo, Integer minutos) {}

    public record PublicadoRequest(Boolean publicado) {}

    /** As matérias que o professor leciona: o que ele pode escolher ao publicar. */
    @GetMapping("/materias")
    @Transactional(readOnly = true)
    public List<MateriaDoProfessorDTO> materias(@AuthenticationPrincipal UsuarioAutenticado operador) {
        return exigirProfessor(operador).getMaterias().stream()
                .sorted(Comparator.comparing(Materia::getNome, String.CASE_INSENSITIVE_ORDER))
                .map(m -> new MateriaDoProfessorDTO(m.getId(), m.getNome(), m.getSegmento().name()))
                .toList();
    }

    /** Conteúdos de uma matéria dele, publicados ou não, na ordem em que o aluno os vê. */
    @GetMapping
    @Transactional(readOnly = true)
    public List<ConteudoProfessorDTO> listar(@RequestParam Long materiaId,
                                             @AuthenticationPrincipal UsuarioAutenticado operador) {
        exigirMateriaDoProfessor(exigirProfessor(operador), materiaId);
        return conteudos.findByMateriaIdOrderByOrdemAsc(materiaId).stream()
                .map(ConteudoProfessorDTO::of).toList();
    }

    /** Cria e já publica. Entra no fim da ordem da matéria. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ConteudoProfessorDTO criar(@RequestBody ConteudoRequest request,
                                      @AuthenticationPrincipal UsuarioAutenticado operador,
                                      HttpServletRequest http) {
        Professor professor = exigirProfessor(operador);
        if (request == null || request.materiaId() == null) {
            throw ApiException.validation("Dados inválidos.", Map.of("materiaId", "Escolha a matéria."));
        }
        Materia materia = exigirMateriaDoProfessor(professor, request.materiaId());
        validar(request);

        int proximaOrdem = conteudos.findByMateriaIdOrderByOrdemAsc(materia.getId()).stream()
                .mapToInt(ConteudoMateria::getOrdem).max().orElse(0) + 1;

        ConteudoMateria conteudo = new ConteudoMateria();
        conteudo.setMateria(materia);
        conteudo.setOrdem(proximaOrdem);
        conteudo.setPublicado(true);
        aplicar(conteudo, request);
        conteudo = conteudos.save(conteudo);

        auditoria.registrar(operador.nome(), EventoAuditoria.Tipo.ALTERACAO, "Conteúdo publicado por professor",
                "Matéria: " + materia.getNome() + " — " + conteudo.getTitulo(), clienteIp.de(http));
        return ConteudoProfessorDTO.of(conteudo);
    }

    /** Edita um conteúdo de matéria dele. A matéria não muda: a ordem e o progresso dependem dela. */
    @PutMapping("/{id}")
    public ConteudoProfessorDTO editar(@PathVariable Long id, @RequestBody ConteudoRequest request,
                                       @AuthenticationPrincipal UsuarioAutenticado operador,
                                       HttpServletRequest http) {
        Professor professor = exigirProfessor(operador);
        ConteudoMateria conteudo = exigirConteudo(id);
        exigirMateriaDoProfessor(professor, conteudo.getMateria().getId());
        if (request == null) {
            throw ApiException.badRequest("Envie os dados do conteúdo.");
        }
        validar(request);
        aplicar(conteudo, request);
        conteudos.save(conteudo);

        auditoria.registrar(operador.nome(), EventoAuditoria.Tipo.ALTERACAO, "Conteúdo editado por professor",
                "Matéria: " + conteudo.getMateria().getNome() + " — " + conteudo.getTitulo(), clienteIp.de(http));
        return ConteudoProfessorDTO.of(conteudo);
    }

    /** Tira do ar ou devolve ao ar. Sem apagar: o progresso de quem já leu fica intacto. */
    @PatchMapping("/{id}/publicado")
    public ConteudoProfessorDTO publicar(@PathVariable Long id, @RequestBody PublicadoRequest request,
                                         @AuthenticationPrincipal UsuarioAutenticado operador,
                                         HttpServletRequest http) {
        Professor professor = exigirProfessor(operador);
        if (request == null || request.publicado() == null) {
            throw ApiException.badRequest("Informe se o conteúdo fica publicado.");
        }
        ConteudoMateria conteudo = exigirConteudo(id);
        exigirMateriaDoProfessor(professor, conteudo.getMateria().getId());
        if (conteudo.isPublicado() != request.publicado()) {
            conteudo.setPublicado(request.publicado());
            conteudos.save(conteudo);
            auditoria.registrar(operador.nome(), EventoAuditoria.Tipo.ALTERACAO,
                    request.publicado() ? "Conteúdo publicado por professor" : "Conteúdo despublicado por professor",
                    "Matéria: " + conteudo.getMateria().getNome() + " — " + conteudo.getTitulo(),
                    clienteIp.de(http));
        }
        return ConteudoProfessorDTO.of(conteudo);
    }

    // ── Apoio ────────────────────────────────────────────────────────────────

    private Professor exigirProfessor(UsuarioAutenticado operador) {
        return professores.findByUsuarioId(operador.id())
                .orElseThrow(() -> ApiException.notFound("Professor não encontrado para o usuário logado."));
    }

    private ConteudoMateria exigirConteudo(Long id) {
        return conteudos.findById(id).orElseThrow(() -> ApiException.notFound("Conteúdo não encontrado."));
    }

    /** Pelo id da matéria: o nome chega do cliente e se escreve de mais de um jeito. */
    private Materia exigirMateriaDoProfessor(Professor professor, Long materiaId) {
        return professor.getMaterias().stream()
                .filter(m -> m.getId().equals(materiaId))
                .findFirst()
                .orElseThrow(() -> ApiException.forbidden("Você só publica conteúdo das matérias que leciona."));
    }

    private static void aplicar(ConteudoMateria conteudo, ConteudoRequest r) {
        conteudo.setTitulo(r.titulo().trim());
        conteudo.setResumo(emBrancoParaNulo(r.resumo()));
        conteudo.setTexto(r.texto().trim());
        conteudo.setExemplo(emBrancoParaNulo(r.exemplo()));
        conteudo.setMinutos(r.minutos() != null ? r.minutos() : estimarMinutos(r.texto()));
    }

    private static void validar(ConteudoRequest r) {
        Map<String, String> erros = new HashMap<>();
        if (r.titulo() == null || r.titulo().isBlank()) {
            erros.put("titulo", "Informe o título.");
        } else if (r.titulo().trim().length() > MAX_TITULO) {
            erros.put("titulo", "O título aceita até " + MAX_TITULO + " caracteres.");
        }
        if (r.texto() == null || r.texto().isBlank()) {
            erros.put("texto", "Escreva o conteúdo.");
        } else if (r.texto().trim().length() > MAX_TEXTO) {
            erros.put("texto", "O texto aceita até " + MAX_TEXTO + " caracteres.");
        }
        if (r.resumo() != null && r.resumo().trim().length() > MAX_RESUMO) {
            erros.put("resumo", "O resumo aceita até " + MAX_RESUMO + " caracteres.");
        }
        if (r.exemplo() != null && r.exemplo().trim().length() > MAX_EXEMPLO) {
            erros.put("exemplo", "O exemplo aceita até " + MAX_EXEMPLO + " caracteres.");
        }
        if (r.minutos() != null && (r.minutos() < 1 || r.minutos() > MAX_MINUTOS)) {
            erros.put("minutos", "O tempo de leitura vai de 1 a " + MAX_MINUTOS + " minutos.");
        }
        if (!erros.isEmpty()) {
            throw ApiException.validation("Dados inválidos.", erros);
        }
    }

    /** Cerca de 180 palavras por minuto; nunca menos de 1. */
    private static int estimarMinutos(String texto) {
        int palavras = texto.trim().split("\\s+").length;
        return Math.min(MAX_MINUTOS, Math.max(1, (int) Math.ceil(palavras / 180.0)));
    }

    private static String emBrancoParaNulo(String valor) {
        return valor == null || valor.isBlank() ? null : valor.trim();
    }
}
