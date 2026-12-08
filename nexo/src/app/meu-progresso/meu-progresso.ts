import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlunoDashboardService } from '../api/aluno-dashboard.service';
import { MateriaProgressoDTO } from '../core/api.models';

/** Progresso do aluno em cada matéria da etapa dele, com a média geral. */
@Component({
  selector: 'app-meu-progresso',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './meu-progresso.html',
  styleUrl: './meu-progresso.scss',
})
export class MeuProgresso {
  private readonly api = inject(AlunoDashboardService);

  readonly materias = signal<MateriaProgressoDTO[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal(false);
  /** Média de `percentual` das matérias; 0 sem matérias. */
  readonly progressoGeral = computed(() => {
    const lista = this.materias();
    if (!lista.length) return 0;
    return Math.round(lista.reduce((s, m) => s + m.percentual, 0) / lista.length);
  });

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.api.materias().subscribe({
      next: (lista) => {
        this.materias.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }
}
