import { Component, inject, signal } from '@angular/core';
import { AlunoDashboardService } from '../api/aluno-dashboard.service';

export interface MateriaProgresso {
  nome: string;
  porcentagem: number;
  classeCor: string;
}

export interface Estatistica {
  valor: string;
  label: string;
  classeCor: string;
}

/**
 * Corpo da tela de perfil quando o usuário logado é aluno: progresso semanal,
 * progresso por matéria e estatísticas. O cabeçalho fica em Perfil.
 */
@Component({
  selector: 'app-perfil-aluno-bloco',
  templateUrl: './perfil-aluno-bloco.html',
  styleUrl: './perfil-aluno-bloco.scss',
})
export class PerfilAlunoBloco {
  private readonly alunoDashboard = inject(AlunoDashboardService);

  // Gamificação real quando disponível
  readonly estatisticas = signal<Estatistica[]>([
    { valor: '—', label: 'XP Total', classeCor: 'purple-text' },
    { valor: '—', label: 'Ofensiva (dias)', classeCor: 'green-text' },
    { valor: '—', label: 'Tarefas Hoje', classeCor: 'blue-text' },
    { valor: '—', label: 'Ranking da Turma', classeCor: 'gold-text' },
  ]);
  readonly progressoGeral = signal(0);

  // shortcut: valores fixos de demonstração (não vêm da API), trocar por
  // GET /api/aluno/materias (AlunoDashboardService.materias) quando o perfil mostrar dado real.
  readonly materiasProgresso: readonly MateriaProgresso[] = [
    { nome: 'Biologia', porcentagem: 75, classeCor: 'green-fill' },
    { nome: 'Matemática', porcentagem: 60, classeCor: 'blue-fill' },
    { nome: 'História', porcentagem: 85, classeCor: 'orange-fill' },
    { nome: 'Inglês', porcentagem: 70, classeCor: 'pink-fill' },
  ];

  constructor() {
    this.alunoDashboard.dashboard().subscribe({
      next: (d) => {
        this.estatisticas.set([
          { valor: `${d.xpSemana}`, label: 'XP na Semana', classeCor: 'purple-text' },
          { valor: `${d.ofensivaDias}`, label: 'Ofensiva (dias)', classeCor: 'green-text' },
          { valor: `${d.tarefasFeitasHoje}/${d.tarefasHoje}`, label: 'Tarefas Hoje', classeCor: 'blue-text' },
          { valor: `#${d.posicao}`, label: 'Ranking da Turma', classeCor: 'gold-text' },
        ]);
        const meta = d.metaSemanalXp || 1000;
        this.progressoGeral.set(Math.min(100, Math.round((d.xpSemana / meta) * 100)));
      },
      error: () => {},
    });
  }
}
