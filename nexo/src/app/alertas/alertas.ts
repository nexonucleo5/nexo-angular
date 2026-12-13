import { Component, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { GestaoDiretorService } from '../api/gestao-diretor.service';
import { ConfiguracaoDiretorService } from '../configuracao-diretor/configuracao-diretor.service';
import { AlunoRiscoDTO, ProfessorMonitorDTO } from '../core/api.models';
import { montarAlertas } from '../diretor-dashboard/alertas.util';
import { NxRipple } from '../core/nx-ripple';
import { NxExagero } from '../core/nx-exagero';

/** Alertas críticos do diretor, antes uma coluna do painel. As regras são as do painel. */
import { carregandoComAtraso } from '../core/carregando-atraso';
@Component({
  selector: 'app-alertas',
  standalone: true,
  imports: [NgClass, NxRipple, NxExagero],
  templateUrl: './alertas.html',
  styleUrl: './alertas.scss',
})
export class Alertas {
  private readonly gestao = inject(GestaoDiretorService);
  private readonly configuracao = inject(ConfiguracaoDiretorService);

  readonly carregando = signal(true);
  /** Indicador só depois de 150 ms e por ao menos 300 ms (D-5). */
  readonly carregandoVisivel = carregandoComAtraso(this.carregando);
  readonly erro = signal(false);
  private readonly risco = signal<AlunoRiscoDTO[]>([]);
  private readonly docentes = signal<ProfessorMonitorDTO[]>([]);
  private readonly cadastrosAguardando = signal(0);

  readonly alertas = computed(() =>
    montarAlertas({
      risco: this.risco(),
      docentes: this.docentes(),
      cadastrosAguardando: this.cadastrosAguardando(),
      avisarCadastros: this.configuracao.settings().notificacoes.novosCadastrosPendentes,
    }),
  );

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.gestao.dashboard().subscribe({
      next: ({ alunos, professores, cadastrosPendentes }) => {
        this.risco.set(alunos);
        this.docentes.set(professores);
        this.cadastrosAguardando.set(cadastrosPendentes);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }
}
