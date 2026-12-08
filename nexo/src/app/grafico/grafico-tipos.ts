import type { ChartConfiguration, ChartOptions } from 'chart.js';

/** Tipos do gráfico de barras. Só tipos: não puxam o Chart.js para o bundle da tela. */
export type DadosGrafico = ChartConfiguration<'bar'>['data'];
export type OpcoesGrafico = ChartOptions<'bar'>;
