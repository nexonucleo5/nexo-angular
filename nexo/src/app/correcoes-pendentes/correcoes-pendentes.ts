import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvaliacoesService } from '../api/avaliacoes.service';

interface LinhaFila {
  avaliacao: string;
  turma: string;
  data: string;
  pendentes: number;
}

/** Fila de correção do professor, somente leitura: não existe ação de corrigir no sistema. */
@Component({
  selector: 'app-correcoes-pendentes',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './correcoes-pendentes.html',
  styleUrl: './correcoes-pendentes.scss',
})
export class CorrecoesPendentes {
  private readonly api = inject(AvaliacoesService);

  readonly fila = signal<LinhaFila[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly total = computed(() => this.fila().reduce((s, l) => s + l.pendentes, 0));

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.api.filaCorrecao().subscribe({
      next: (lista) => {
        this.fila.set(
          lista.map((a) => ({
            avaliacao: a.titulo,
            turma: a.turma ?? '—',
            data: this.formatarData(a.data),
            pendentes: a.pendentesCorrecao,
          })),
        );
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  private formatarData(iso: string): string {
    if (!iso) return '—';
    return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
