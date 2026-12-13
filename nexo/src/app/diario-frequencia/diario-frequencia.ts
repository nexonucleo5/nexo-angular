import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TurmasService } from '../api/turmas.service';
import { PresencaAluno, TurmaDTO } from '../core/api.models';
import { exportarCsv } from '../core/csv.util';
import { AVATAR_PADRAO } from '../core/avatar';
import { Icone } from '../icone/icone';
import { carregarTurmasDoDiario, hojeIso } from '../diario-classe-comum/diario-turmas';

interface AlunoFreqView {
  alunoId: number;
  nome: string;
  matricula: string;
  presente: boolean | null;
  foto: string;
}

/** Chamada do dia: filtros de turma e data, estatísticas, marcação, salvar e exportar CSV. */
import { NxPulso } from '../core/nx-pulso';
import { NxRevela } from '../core/nx-revela';
@Component({
  selector: 'app-diario-frequencia',
  standalone: true,
  imports: [NxRevela, CommonModule, FormsModule, RouterLink, Icone, NxPulso],
  templateUrl: './diario-frequencia.html',
  styleUrl: './diario-frequencia.scss',
})
export class DiarioFrequencia implements OnInit {
  private readonly turmasApi = inject(TurmasService);

  readonly turmas = signal<TurmaDTO[]>([]);
  readonly turmaId = signal<number | null>(null);
  readonly dataAula = signal(hojeIso());
  readonly mensagemSucesso = signal('');
  readonly mensagemErro = signal('');
  readonly salvando = signal(false);
  /** Conta os salvamentos com sucesso; o botão Salvar pulsa a cada incremento (D-1). */
  readonly salvouAgora = signal(0);
  readonly alunos = signal<AlunoFreqView[]>([]);

  readonly stats = computed(() => {
    const lista = this.alunos();
    const total = lista.length;
    const presentes = lista.filter((a) => a.presente === true).length;
    const ausentes = lista.filter((a) => a.presente === false).length;
    const taxa = total > 0 ? Math.round((presentes / total) * 100) : 0;
    return [
      { label: 'Total de Alunos', value: `${total}` },
      { label: 'Presentes Hoje', value: `${presentes}` },
      { label: 'Ausentes Hoje', value: `${ausentes}` },
      { label: 'Taxa de Frequência', value: `${taxa}%` },
    ];
  });

  ngOnInit(): void {
    carregarTurmasDoDiario(this.turmasApi, this.turmas, this.turmaId, this.mensagemErro, () => this.atualizarDados());
  }

  trocarTurma(id: number): void {
    this.turmaId.set(id);
    this.atualizarDados();
  }

  trocarData(data: string): void {
    this.dataAula.set(data);
    this.atualizarDados();
  }

  atualizarDados(): void {
    const turmaId = this.turmaId();
    if (turmaId == null) return;
    this.turmasApi.frequenciaDoDia(turmaId, this.dataAula()).subscribe({
      next: (presencas) => this.alunos.set(presencas.map((p) => this.paraView(p))),
      error: () => this.mensagemErro.set('Não foi possível carregar a frequência.'),
    });
  }

  private paraView(p: PresencaAluno): AlunoFreqView {
    return {
      alunoId: p.alunoId,
      nome: p.nome,
      matricula: `2024${String(p.alunoId).padStart(3, '0')}`,
      // Sem registro do dia (presente null) assume presente por padrão para a chamada
      presente: p.presente ?? true,
      foto: AVATAR_PADRAO,
    };
  }

  marcarPresenca(aluno: AlunoFreqView, presente: boolean): void {
    this.alunos.update((lista) =>
      lista.map((a) => (a.alunoId === aluno.alunoId ? { ...a, presente } : a)),
    );
  }

  marcarTodosPresentes(): void {
    this.alunos.update((lista) => lista.map((a) => ({ ...a, presente: true })));
  }

  salvarFrequencia(): void {
    const turmaId = this.turmaId();
    if (turmaId == null || this.salvando()) return;
    this.salvando.set(true);
    const presencas = this.alunos().map((a) => ({ alunoId: a.alunoId, presente: a.presente === true }));
    this.turmasApi.salvarFrequencia(turmaId, this.dataAula(), presencas).subscribe({
      next: (resumo) => {
        this.salvando.set(false);
        this.salvouAgora.update((n) => n + 1);
        this.exibirSucesso(`Frequência salva! ${resumo.presentes} presentes, ${resumo.ausentes} ausentes.`);
      },
      error: () => {
        this.salvando.set(false);
        this.mensagemSucesso.set('');
        this.mensagemErro.set('Falha ao salvar a frequência.');
      },
    });
  }

  /** Exporta a chamada do dia (frequência) para CSV. */
  exportarDiario(): void {
    const turma = this.turmas().find((t) => t.id === this.turmaId());
    const linhas = this.alunos().map((a) => [
      a.nome, a.matricula, a.presente === true ? 'Presente' : 'Ausente',
    ]);
    exportarCsv(`diario-${turma?.nome ?? 'turma'}-${this.dataAula()}`, ['Aluno', 'Matrícula', 'Presença'], linhas);
  }

  private exibirSucesso(msg: string): void {
    this.mensagemErro.set('');
    this.mensagemSucesso.set(msg);
    setTimeout(() => this.mensagemSucesso.set(''), 3500);
  }
}
