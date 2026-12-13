import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Grafico } from '../grafico/grafico';
import type { DadosGrafico, OpcoesGrafico } from '../grafico/grafico-tipos';
import { GestaoDiretorService } from '../api/gestao-diretor.service';
import { DesempenhoDTO } from '../core/api.models';
import { Icone } from '../icone/icone';

interface StatRelatorio {
  label: string;
  value: string;
  icon: string;
  color: string;
}

interface DisciplinaDesempenho {
  nome: string;
  valor: number;
  status: 'normal' | 'critico';
}

interface Gargalo {
  turma: string;
  info: string;
  media: number;
  nivel: 'Alta' | 'Média';
}

/** Cor da marca (--nx-brand) em rgba com a opacidade pedida; o Chart.js não lê variáveis CSS. */
export function corMarcaComOpacidade(opacidade: number): string {
  const bruto = typeof document === 'undefined'
    ? ''
    : getComputedStyle(document.documentElement).getPropertyValue('--nx-brand').trim();
  const m = /^#([0-9a-f]{6})$/i.exec(bruto);
  const hex = m ? m[1] : '6D28D9';
  const n = parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${opacidade})`;
}
@Component({
  selector: 'app-relatorios-diretor',
  standalone: true,
  imports: [CommonModule, FormsModule, Grafico, Icone],
  templateUrl: './relatorios-diretor.html',
  styleUrl: './relatorios-diretor.scss',
})
export class RelatoriosDiretor {
  private readonly gestao = inject(GestaoDiretorService);

  /** Vazio = todos os períodos. Os demais valores são os de Nota.periodo (ex.: "2026-1"). */
  readonly periodoSelecionado = signal('');
  readonly periodos = signal<string[]>([]);

  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly exportando = signal(false);
  private readonly desempenho = signal<DesempenhoDTO | null>(null);

  /** KPIs reais calculados pelo backend (antes eram números fixos: NPS, egressos, ouvidoria). */
  readonly stats = computed<StatRelatorio[]>(() => {
    const d = this.desempenho();
    if (!d) return [];
    return [
      { label: 'Taxa de Aprovação', value: `${d.taxaAprovacao}%`, icon: 'trend', color: 'green' },
      { label: 'Média Geral', value: `${d.mediaGeral}`, icon: 'star', color: 'orange' },
      { label: 'Frequência Média', value: `${d.frequenciaMedia}%`, icon: 'calendar', color: 'blue' },
      { label: 'Engajamento Médio', value: `${d.engajamentoMedio}%`, icon: 'pulse', color: 'purple' },
    ];
  });

  /** Barras por turma (média em escala 0-100; crítico quando média < 6). */
  readonly disciplinasDesempenho = computed<DisciplinaDesempenho[]>(() =>
    (this.desempenho()?.turmas ?? []).map((t) => ({
      nome: t.turma,
      valor: Math.round(t.media * 10),
      status: t.media < 6 ? 'critico' : 'normal',
    }))
  );

  /** Turmas gargalo: menor média primeiro, apenas as abaixo de 7.0. */
  readonly gargalos = computed<Gargalo[]>(() =>
    (this.desempenho()?.turmas ?? [])
      .filter((t) => t.media < 7)
      .sort((a, b) => a.media - b.media)
      .map((t) => ({
        turma: t.turma,
        info: `${t.alunos} alunos • Frequência ${t.frequencia}%`,
        media: t.media,
        nivel: t.media < 6 ? 'Alta' : 'Média',
      }))
  );

  readonly totalAlunos = computed(() => this.desempenho()?.totalAlunos ?? 0);

  // Gráfico de desempenho por turma (Chart.js — padroniza o gráfico "à mão")

  readonly chartData = computed<DadosGrafico>(() => {
    const turmas = this.desempenho()?.turmas ?? [];
    return {
      labels: turmas.map((t) => t.turma),
      datasets: [
        {
          label: 'Média (x10)',
          data: turmas.map((t) => Math.round(t.media * 10)),
          backgroundColor: turmas.map((t) => (t.media < 6 ? '#ef4444' : '#2ec4b6')),
          borderRadius: 6,
        },
        {
          label: 'Frequência (%)',
          data: turmas.map((t) => t.frequencia),
          backgroundColor: corMarcaComOpacidade(0.55),
          borderRadius: 6,
        },
      ],
    };
  });

  readonly graficoOpcoes: OpcoesGrafico = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { color: '#8a99ad', usePointStyle: true } } },
    scales: {
      y: { beginAtZero: true, max: 100, ticks: { color: '#8a99ad' }, grid: { color: 'rgba(255,255,255,0.05)' } },
      x: { ticks: { color: '#8a99ad' }, grid: { display: false } },
    },
  };

  constructor() {
    // Se a lista de períodos falhar, o filtro fica só com "Todos os períodos".
    this.gestao.periodosRelatorio().subscribe({ next: (p) => this.periodos.set(p), error: () => {} });
    this.carregar();
  }

  selecionarPeriodo(periodo: string): void {
    this.periodoSelecionado.set(periodo);
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.gestao.desempenho(this.periodoSelecionado() || undefined).subscribe({
      next: (dados) => {
        this.desempenho.set(dados);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  /** Exportação real (PDF/XLSX) — antes os botões não tinham handler. */
  exportar(formato: 'pdf' | 'xlsx'): void {
    if (this.exportando()) return;
    this.exportando.set(true);
    this.gestao.exportarDesempenho(formato, this.periodoSelecionado() || undefined).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `relatorio-desempenho.${formato}`;
        link.click();
        URL.revokeObjectURL(url);
        this.exportando.set(false);
      },
      error: () => this.exportando.set(false),
    });
  }
}
