package com.nexo.service;

import com.nexo.domain.Aluno;
import com.nexo.repository.AlunoRepository;
import com.nexo.repository.ProfessorRepository;
import com.nexo.repository.TurmaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Monta o painel executivo em um único snapshot. Antes o navegador chamava três
 * endpoints e desempenho/evasão carregavam alunos, notas e frequência duas vezes.
 */
@Service
public class DiretorDashboardService {

    public record ProfessorMonitorDTO(Long id, Long usuarioId, String nome, String disciplina, String foto,
                                      String turmas, int correcoesPendentes, double tempoRespostaDias,
                                      int interacoesSemana, double avaliacao, int tarefasConcluidas,
                                      int tarefasTotal, String status) {}

    public record DashboardDTO(RelatorioService.Desempenho desempenho,
                               List<EvasaoService.AlunoRiscoDTO> alunos,
                               List<ProfessorMonitorDTO> professores,
                               long cadastrosPendentes) {}

    private final AlunoRepository alunos;
    private final TurmaRepository turmas;
    private final ProfessorRepository professores;
    private final AgregadosAcademicos agregados;
    private final EvasaoService evasao;
    private final RelatorioService relatorios;
    private final AlunoService alunoService;

    public DiretorDashboardService(AlunoRepository alunos, TurmaRepository turmas,
                                   ProfessorRepository professores, AgregadosAcademicos agregados,
                                   EvasaoService evasao, RelatorioService relatorios,
                                   AlunoService alunoService) {
        this.alunos = alunos;
        this.turmas = turmas;
        this.professores = professores;
        this.agregados = agregados;
        this.evasao = evasao;
        this.relatorios = relatorios;
        this.alunoService = alunoService;
    }

    @Transactional(readOnly = true)
    public DashboardDTO montar() {
        List<Aluno> todos = alunos.findAllComTurma();
        AgregadosAcademicos.Indices indices = agregados.carregar(null);
        RelatorioService.Desempenho desempenho =
                relatorios.montarDesempenho(todos, indices, turmas.findAll());
        List<EvasaoService.AlunoRiscoDTO> riscos = todos.stream()
                .map(a -> evasao.avaliar(a, indices))
                .sorted((a, b) -> b.risco().compareTo(a.risco()))
                .toList();
        return new DashboardDTO(desempenho, riscos, monitoramento(), alunoService.contarPendentes());
    }

    @Transactional(readOnly = true)
    public List<ProfessorMonitorDTO> monitoramento() {
        return professores.findAllComMaterias().stream()
                .sorted((a, b) -> Double.compare(b.getAvaliacao(), a.getAvaliacao()))
                .map(p -> new ProfessorMonitorDTO(p.getId(),
                        p.getUsuario() != null ? p.getUsuario().getId() : null,
                        p.getNome(), p.getDisciplinas(), p.getFoto(), p.getTurmas(),
                        p.getCorrecoesPendentes(), p.getTempoRespostaDias(),
                        p.getInteracoesSemana(), p.getAvaliacao(), p.getTarefasConcluidas(),
                        p.getTarefasTotal(), statusDe(p.getAvaliacao(), p.getTarefasTotal())))
                .toList();
    }

    private static String statusDe(double avaliacao, int totalTarefas) {
        if (totalTarefas <= 0 && avaliacao <= 0) return "Sem dados";
        if (avaliacao >= 4.7) return "Excelente";
        if (avaliacao >= 4.3) return "Bom";
        return "Atenção";
    }
}
