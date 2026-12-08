import { Component, input } from '@angular/core';
import { BarController, BarElement, CategoryScale, Legend, LinearScale, Tooltip } from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import type { DadosGrafico, OpcoesGrafico } from './grafico-tipos';

/**
 * Único lugar que importa Chart.js e ng2-charts. As telas usam `<app-grafico>` dentro de
 * `@defer`, então o Chunk_Grafico só baixa nas telas que desenham gráfico.
 * Registra só o que os gráficos de barras do Nexo usam (barras, eixos, legenda, dica).
 * shortcut: só gráfico de barras; para outro tipo, registrar o controller e adicionar o input `tipo`.
 */
@Component({
  selector: 'app-grafico',
  imports: [BaseChartDirective],
  providers: [
    provideCharts({ registerables: [BarController, BarElement, CategoryScale, LinearScale, Legend, Tooltip] }),
  ],
  host: { style: 'display: block; position: relative; height: 100%;' },
  template: `<canvas baseChart [data]="dados()" [options]="opcoes()" type="bar"></canvas>`,
})
export class Grafico {
  readonly dados = input.required<DadosGrafico>();
  readonly opcoes = input.required<OpcoesGrafico>();
}
