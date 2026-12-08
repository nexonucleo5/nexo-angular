package com.nexo.service;

import com.nexo.api.ApiException;
import com.nexo.domain.EventoAuditoria;
import com.nexo.domain.Materia;
import com.nexo.domain.Professor;
import com.nexo.domain.Role;
import com.nexo.repository.MateriaRepository;
import com.nexo.repository.ProfessorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * Cadastro de professor: dados básicos + matérias que leciona. Reutiliza o
 * mesmo CredenciaisService do cadastro de aluno para gerar o acesso.
 */
@Service
public class ProfessorService {

    /** Não se contrata menor de idade para lecionar. */
    private static final int IDADE_MINIMA_PROFESSOR = 18;
    private static final int IDADE_MAXIMA_PROFESSOR = 100;

    /**
     * Teto de matérias por docente. Sem ele dava para marcar o catálogo inteiro e
     * criar um professor que leciona tudo — o que, além de irreal, desmonta a regra
     * de "só mexe na matéria dele": quem leciona todas não é limitado por nada.
     */
    private static final int MAXIMO_MATERIAS = 3;

    private final ProfessorRepository professores;
    private final MateriaRepository materias;
    private final CredenciaisService credenciais;
    private final AuditoriaService auditoria;

    public ProfessorService(ProfessorRepository professores, MateriaRepository materias,
                            CredenciaisService credenciais, AuditoriaService auditoria) {
        this.professores = professores;
        this.materias = materias;
        this.credenciais = credenciais;
        this.auditoria = auditoria;
    }

    public record CadastroProfessor(String nome, String dataNascimento, String sexo, List<Long> materiaIds,
                                    String emailRecuperacao) {}

    public record ProfessorCriado(Long id, String nome, String disciplinas, String emailInstitucional,
                                  String senhaProvisoria) {}

    @Transactional
    public ProfessorCriado cadastrar(CadastroProfessor dados, String operador) {
        Map<String, String> erros = new LinkedHashMap<>();

        if (dados.nome() == null || dados.nome().trim().length() < 3) {
            erros.put("nome", "Informe o nome completo.");
        }
        LocalDate nascimento = DataNascimento.validar(dados.dataNascimento(),
                IDADE_MINIMA_PROFESSOR, IDADE_MAXIMA_PROFESSOR, erros);
        if (dados.sexo() == null || dados.sexo().isBlank()) {
            erros.put("sexo", "Selecione o sexo.");
        }

        List<Materia> selecionadas = validarMaterias(dados.materiaIds(), erros);
        if (!erros.isEmpty()) {
            throw ApiException.validation("Dados de cadastro inválidos.", erros);
        }

        String emailRecuperacao = RecuperacaoSenhaService.normalizarEmail(dados.emailRecuperacao());

        Professor professor = new Professor();
        professor.setNome(dados.nome().trim());
        professor.setDataNascimento(nascimento);
        professor.setSexo(dados.sexo());
        professor.setMaterias(new LinkedHashSet<>(selecionadas));
        // Sem foto: o cliente mostra o avatar padrão até o docente enviar a dele.
        professor.setFoto(null);

        var acesso = credenciais.gerar(professor.getNome());
        professor.setEmail(acesso.login());
        professor.setUsuario(credenciais.criarUsuario(professor.getNome(), cargo(professor), Role.PROFESSOR, acesso,
                emailRecuperacao));
        professores.save(professor);

        auditoria.registrar(operador, EventoAuditoria.Tipo.ALTERACAO,
                "Professor cadastrado", "Professor: " + professor.getNome(), null);

        return new ProfessorCriado(professor.getId(), professor.getNome(), professor.getDisciplinas(),
                acesso.login(), acesso.senhaProvisoria());
    }

    public record ProfessorResumo(Long id, String nome, String email, List<Long> materiaIds, String disciplinas) {
        static ProfessorResumo of(Professor p) {
            return new ProfessorResumo(p.getId(), p.getNome(), p.getEmail(),
                    p.getMaterias().stream().map(Materia::getId).toList(), p.getDisciplinas());
        }
    }

    /** Docentes já cadastrados, com as matérias atuais, para a tela de gestão. */
    @Transactional(readOnly = true)
    public List<ProfessorResumo> listar() {
        return professores.findAllComMaterias().stream().map(ProfessorResumo::of).toList();
    }

    /**
     * Troca as matérias de um docente já cadastrado. Antes isso só existia no cadastro, e
     * corrigir uma matéria exigia recadastrar o professor (e gerar outro login).
     *
     * <p>Mesmo teto e mesma validação do cadastro. O conteúdo que ele publicou numa matéria
     * removida continua no catálogo; ele só deixa de poder editá-lo.
     */
    @Transactional
    public ProfessorResumo atualizarMaterias(Long professorId, List<Long> materiaIds, String operador) {
        Professor professor = professores.findById(professorId)
                .orElseThrow(() -> ApiException.notFound("Professor não encontrado."));
        Map<String, String> erros = new LinkedHashMap<>();
        List<Materia> selecionadas = validarMaterias(materiaIds, erros);
        if (!erros.isEmpty()) {
            throw ApiException.validation("Matérias inválidas.", erros);
        }

        String antes = professor.getDisciplinas();
        professor.setMaterias(new LinkedHashSet<>(selecionadas));
        if (professor.getUsuario() != null) {
            professor.getUsuario().setCargo(cargo(professor));
        }
        professores.save(professor);

        auditoria.registrar(operador, EventoAuditoria.Tipo.ALTERACAO, "Matérias do professor alteradas",
                "Professor: " + professor.getNome() + " — " + antes + " → " + professor.getDisciplinas(), null);
        return ProfessorResumo.of(professor);
    }

    /** De 1 a {@link #MAXIMO_MATERIAS} matérias, todas existentes. Regra única de cadastro e edição. */
    private List<Materia> validarMaterias(List<Long> materiaIds, Map<String, String> erros) {
        if (materiaIds == null || materiaIds.isEmpty()) {
            erros.put("materiaIds", "Selecione ao menos uma matéria.");
            return List.of();
        }
        long distintas = materiaIds.stream().distinct().count();
        if (distintas > MAXIMO_MATERIAS) {
            erros.put("materiaIds", "Um professor leciona no máximo " + MAXIMO_MATERIAS + " matérias.");
            return List.of();
        }
        List<Materia> selecionadas = materias.findByIdIn(materiaIds);
        if (selecionadas.size() != distintas) {
            erros.put("materiaIds", "Alguma matéria selecionada não existe.");
        }
        return selecionadas;
    }

    /** Cargo exibido no perfil, no mesmo formato dos docentes já existentes. */
    private static String cargo(Professor professor) {
        String titulo = "F".equalsIgnoreCase(professor.getSexo()) ? "Professora" : "Professor";
        return titulo + " de " + professor.getDisciplinas();
    }
}
