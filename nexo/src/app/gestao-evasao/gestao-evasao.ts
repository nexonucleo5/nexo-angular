import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GestaoDiretorService } from '../api/gestao-diretor.service';
import { AlunoRiscoDTO, RiscoEvasao } from '../core/api.models';
import { exportarCsv } from '../core/csv.util';
import { resolverFoto } from '../core/avatar';

/** Aluno em risco já no formato de exibição da tela (derivado do DTO agregado do backend). */
interface AlunoRiscoView {
  alunoId: number;
  nome: string;
  turma: string;
  frequencia: number | null;
  participacao: number | null;
  notaMedia: number | null;
  ultimoAcesso: string;
  risco: 'Alto' | 'Médio' | 'Baixo' | 'Sem dados';
  motivoPrincipal: string;
  intervencoes: number;
  tempoIntervencao: string;
  foto: string;
}


const RISCO_LABEL: Record<RiscoEvasao, 'Alto' | 'Médio' | 'Baixo' | 'Sem dados'> = {
  SEM_DADOS: 'Sem dados',
  ALTO: 'Alto',
  MEDIO: 'Médio',
  BAIXO: 'Baixo',
};

@Component({
  selector: 'app-gestao-evasao',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './gestao-evasao.html',
  styleUrl: './gestao-evasao.scss',
})
export class GestaoEvasao {
  private readonly gestao = inject(GestaoDiretorService);

  readonly buscaNome = signal('');
  readonly riscoSelecionado = signal('Todos os Riscos');
  readonly turmaSelecionada = signal('Todas as Turmas');

  readonly carregando = signal(true);
  readonly erro = signal(false);
  private readonly alunos = signal<AlunoRiscoView[]>([]);
  readonly detalhe = signal<AlunoRiscoView | null>(null);
  readonly registrandoIntervencao = signal(false);

  readonly riscos = ['Todos os Riscos', 'Risco Alto', 'Risco Médio', 'Risco Baixo', 'Sem dados'];

  /** Turmas reais derivadas dos dados carregados (antes eram fixas e não batiam com o backend). */
  readonly turmas = computed(() => {
    const nomes = Array.from(new Set(this.alunos().map((a) => a.turma))).sort();
    return ['Todas as Turmas', ...nomes];
  });

  readonly alunosFiltrados = computed(() => {
    const termo = this.normalizar(this.buscaNome());
    const risco = this.riscoSelecionado();
    const turma = this.turmaSelecionada();

    return this.alunos().filter((aluno) => {
      const condicaoBusca =
        !termo ||
        this.normalizar(aluno.nome).includes(termo) ||
        this.normalizar(aluno.turma).includes(termo);

      const condicaoRisco =
        risco === 'Todos os Riscos' || this.normalizar(risco).includes(this.normalizar(aluno.risco));

      const condicaoTurma = turma === 'Todas as Turmas' || aluno.turma === turma;

      return condicaoBusca && condicaoRisco && condicaoTurma;
    });
  });

  // KPIs derivados da lista real (antes eram números fixos no template)
  readonly totalEmRisco = computed(() => this.alunos().filter((a) => a.risco === 'Alto' || a.risco === 'Médio').length);
  readonly totalAlto = computed(() => this.alunos().filter((a) => a.risco === 'Alto').length);
  readonly totalMedio = computed(() => this.alunos().filter((a) => a.risco === 'Médio').length);
  readonly totalBaixo = computed(() => this.alunos().filter((a) => a.risco === 'Baixo').length);

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.gestao.riscoEvasao().subscribe({
      next: (lista) => {
        this.alunos.set(lista.map((dto) => this.paraView(dto)));
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  private paraView(dto: AlunoRiscoDTO): AlunoRiscoView {
    return {
      alunoId: dto.alunoId,
      nome: dto.nome,
      turma: dto.turma ?? 'Sem turma',
      frequencia: dto.risco === 'SEM_DADOS' ? null : Math.max(0, Math.round(100 - dto.percentualFaltas)),
      participacao: dto.risco === 'SEM_DADOS' ? null : dto.engajamento,
      notaMedia: dto.risco === 'SEM_DADOS' && dto.media === 0 ? null : dto.media,
      ultimoAcesso: this.formatarRelativo(dto.ultimoAcessoEm),
      risco: RISCO_LABEL[dto.risco],
      motivoPrincipal: dto.motivoPrincipal,
      intervencoes: dto.intervencoes,
      tempoIntervencao: dto.ultimaIntervencaoEm ? this.formatarRelativo(dto.ultimaIntervencaoEm) : 'Nenhuma ainda',
      foto: resolverFoto(dto.foto),
    };
  }

  /** Formata um ISO em texto relativo ("há X dias"), com a formatação no client (padrão do projeto). */
  private formatarRelativo(iso: string | null): string {
    if (!iso) return '—';
    const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    if (dias <= 0) return 'Hoje';
    if (dias === 1) return 'Ontem';
    if (dias < 7) return `Há ${dias} dias`;
    if (dias < 14) return 'Há 1 semana';
    if (dias < 30) return `Há ${Math.floor(dias / 7)} semanas`;
    return `Há ${Math.floor(dias / 30)} mês(es)`;
  }

  private normalizar(s: string): string {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  getClasseRisco(risco: string): string {
    return this.normalizar(risco).replace(/\s+/g, '-');
  }

  /** Exporta a lista filtrada de alunos em risco para CSV. */
  exportar(): void {
    const linhas = this.alunosFiltrados().map((a) => [
      a.nome, a.turma, a.risco, a.frequencia == null ? 'Sem dados' : `${a.frequencia}%`,
      a.participacao == null ? 'Sem dados' : `${a.participacao}%`,
      a.notaMedia ?? 'Sem dados', a.motivoPrincipal,
    ]);
    exportarCsv('alunos-em-risco', [
      'Nome', 'Turma', 'Risco', 'Frequência', 'Participação',
      'Nota Média', 'Motivo Principal',
    ], linhas);
  }

  verDetalhes(aluno: AlunoRiscoView): void {
    this.detalhe.set(aluno);
  }

  registrarIntervencao(aluno: AlunoRiscoView): void {
    if (this.registrandoIntervencao()) return;
    this.registrandoIntervencao.set(true);
    this.gestao.registrarIntervencao(aluno.alunoId).subscribe({
      next: (resposta) => {
        const atualizado = {
          ...aluno,
          intervencoes: resposta.intervencoes,
          tempoIntervencao: this.formatarRelativo(resposta.ultimaIntervencaoEm),
        };
        this.alunos.update((lista) => lista.map((item) =>
          item.alunoId === atualizado.alunoId ? atualizado : item));
        this.detalhe.set(atualizado);
        this.registrandoIntervencao.set(false);
      },
      error: () => this.registrandoIntervencao.set(false),
    });
  }

  fecharDetalhes(): void {
    this.detalhe.set(null);
  }
}
