import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TurmasService } from '../api/turmas.service';
import { TurmaDTO } from '../core/api.models';
import { carregarTurmasDoDiario, formatarDataDiario, hojeIso } from '../diario-classe-comum/diario-turmas';

interface HistoricoView {
  titulo: string;
  data: string;
  descricao: string;
}

/** Conteúdo ministrado: formulário de registro e histórico de aulas da turma. */
import { NxPulso } from '../core/nx-pulso';
@Component({
  selector: 'app-diario-conteudo',
  standalone: true,
  imports: [FormsModule, RouterLink, NxPulso],
  templateUrl: './diario-conteudo.html',
  styleUrl: './diario-conteudo.scss',
})
export class DiarioConteudo implements OnInit {
  private readonly turmasApi = inject(TurmasService);

  readonly turmas = signal<TurmaDTO[]>([]);
  readonly turmaId = signal<number | null>(null);
  readonly dataAula = signal(hojeIso());
  readonly titulo = signal('');
  readonly descricao = signal('');
  readonly observacoes = signal('');
  readonly mensagemSucesso = signal('');
  readonly mensagemErro = signal('');
  readonly salvando = signal(false);
  readonly historico = signal<HistoricoView[]>([]);

  ngOnInit(): void {
    carregarTurmasDoDiario(this.turmasApi, this.turmas, this.turmaId, this.mensagemErro, () => this.carregarHistorico());
  }

  trocarTurma(id: number): void {
    this.turmaId.set(id);
    this.carregarHistorico();
  }

  private carregarHistorico(): void {
    const turmaId = this.turmaId();
    if (turmaId == null) return;
    this.turmasApi.historicoConteudos(turmaId).subscribe({
      next: (conteudos) =>
        this.historico.set(
          conteudos.map((c) => ({ titulo: c.titulo, data: formatarDataDiario(c.data), descricao: c.descricao })),
        ),
      error: () => this.historico.set([]),
    });
  }

  registrarConteudo(): void {
    const turmaId = this.turmaId();
    if (turmaId == null || this.salvando()) return;
    this.mensagemSucesso.set('');
    if (!this.titulo().trim()) {
      this.mensagemErro.set('O título da aula é obrigatório.');
      return;
    }
    if (!this.descricao().trim()) {
      this.mensagemErro.set('Descreva o conteúdo ministrado.');
      return;
    }
    this.mensagemErro.set('');
    this.salvando.set(true);
    this.turmasApi
      .registrarConteudo(turmaId, {
        titulo: this.titulo().trim(),
        descricao: this.descricao().trim(),
        observacoes: this.observacoes().trim(),
        data: this.dataAula(),
      })
      .subscribe({
        next: (conteudo) => {
          this.historico.update((h) => [
            { titulo: conteudo.titulo, data: formatarDataDiario(conteudo.data), descricao: conteudo.descricao },
            ...h,
          ]);
          this.titulo.set('');
          this.descricao.set('');
          this.observacoes.set('');
          this.salvando.set(false);
          this.mensagemSucesso.set('Conteúdo registrado e adicionado ao histórico!');
          setTimeout(() => this.mensagemSucesso.set(''), 3500);
        },
        error: () => {
          this.salvando.set(false);
          this.mensagemErro.set('Falha ao registrar o conteúdo.');
        },
      });
  }
}
