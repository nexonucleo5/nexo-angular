package com.nexo.web;

import com.nexo.service.DiretorDashboardService;
import com.nexo.service.EvasaoService;
import com.nexo.service.RelatorioService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Endpoints exclusivos do Diretor: evasão, relatórios e monitoramento docente. */
@RestController
@PreAuthorize("hasRole('DIRETOR')")
@org.springframework.transaction.annotation.Transactional(readOnly = true)
public class GestaoDiretorController {

    private final EvasaoService evasaoService;
    private final RelatorioService relatorioService;
    private final DiretorDashboardService dashboardService;

    public GestaoDiretorController(EvasaoService evasaoService, RelatorioService relatorioService,
                                   DiretorDashboardService dashboardService) {
        this.evasaoService = evasaoService;
        this.relatorioService = relatorioService;
        this.dashboardService = dashboardService;
    }

    /** Painel consolidado: um único carregamento de alunos, notas e frequência. */
    @GetMapping("/api/diretor/dashboard")
    public DiretorDashboardService.DashboardDTO dashboard() {
        return dashboardService.montar();
    }

    // ── Gestão de Evasão ─────────────────────────────────────────────────────

    @GetMapping("/api/evasao/risco")
    public List<EvasaoService.AlunoRiscoDTO> risco(@RequestParam(required = false) EvasaoService.Risco risco,
                                                   @RequestParam(required = false) Long turma,
                                                   @RequestParam(required = false) String busca) {
        return evasaoService.calcularRisco(risco, turma, busca);
    }

    @PostMapping("/api/evasao/alunos/{alunoId}/intervencoes")
    public EvasaoService.IntervencaoDTO registrarIntervencao(@PathVariable Long alunoId) {
        return evasaoService.registrarIntervencao(alunoId);
    }

    // ── Relatórios ───────────────────────────────────────────────────────────

    @GetMapping("/api/relatorios/desempenho")
    public RelatorioService.Desempenho desempenho(@RequestParam(required = false) String periodo) {
        return relatorioService.desempenho(periodo);
    }

    @GetMapping("/api/relatorios/periodos")
    public List<String> periodos() {
        return relatorioService.periodosDisponiveis();
    }

    @GetMapping("/api/relatorios/desempenho/export")
    public ResponseEntity<byte[]> exportar(@RequestParam String formato,
                                           @RequestParam(required = false) String periodo) {
        byte[] arquivo = relatorioService.exportar(formato, periodo);
        boolean pdf = "pdf".equalsIgnoreCase(formato);
        String nome = "relatorio-desempenho." + (pdf ? "pdf" : "xlsx");
        MediaType tipo = pdf ? MediaType.APPLICATION_PDF
                : MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + nome + "\"")
                .contentType(tipo)
                .body(arquivo);
    }

    // ── Monitoramento Docente ────────────────────────────────────────────────

    @GetMapping("/api/monitoramento/professores")
    public List<DiretorDashboardService.ProfessorMonitorDTO> monitoramento() {
        return dashboardService.monitoramento();
    }
}
