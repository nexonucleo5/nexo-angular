import { Component, computed, input } from '@angular/core';
import { MAPA_BI } from './mapa-bi';

/** Resolve `ic-x`, `x` ou um `bi-x` legado para o id do símbolo no Sprite. */
export function idDoSimbolo(nome: string): string {
  if (nome.startsWith('bi-')) return 'ic-' + (MAPA_BI[nome] ?? 'info');
  return nome.startsWith('ic-') ? nome : 'ic-' + nome;
}

/**
 * Ícone do Sprite. Usa-se no próprio `<svg>`, que recebe a classe `ic` e as classes de
 * tamanho e cor: `<svg app-icone nome="trend" class="fs-4"></svg>`.
 */
@Component({
  selector: 'svg[app-icone]',
  template: `<svg:use [attr.href]="href()" />`,
  host: { class: 'ic', 'aria-hidden': 'true' },
})
export class Icone {
  /** Nome do símbolo, com ou sem `ic-`, ou um `bi-*` vindo de dado. */
  readonly nome = input.required<string>();
  protected readonly href = computed(() => 'assets/icones/nexo-icons.svg#' + idDoSimbolo(this.nome()));
}
