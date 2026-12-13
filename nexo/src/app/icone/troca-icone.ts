import { Component, computed, input } from '@angular/core';
import { idDoSimbolo } from './icone';

/**
 * Troca de ícone com desfoque (D-2). Duas camadas `<svg>` na mesma célula de uma caixa de
 * 1em: `a` aparece com `estado` falso e `b` com `estado` verdadeiro. A camada que sai vai a
 * opacidade 0, blur de 4 px e escala 0,9; a que entra faz o caminho inverso (detalhes-design.scss).
 * É transição CSS: trocar de novo no meio parte do valor atual, sem fila.
 */
@Component({
  selector: 'app-troca-icone',
  template: `
    <span class="nx-troca-icone" [class.b]="estado()" aria-hidden="true">
      <svg class="ic nx-ti-a"><use [attr.href]="hrefA()" /></svg>
      <svg class="ic nx-ti-b"><use [attr.href]="hrefB()" /></svg>
    </span>
  `,
  host: { style: 'display: inline-flex' },
})
export class TrocaIcone {
  /** Ícone mostrado com `estado` falso. */
  readonly a = input.required<string>();
  /** Ícone mostrado com `estado` verdadeiro. */
  readonly b = input.required<string>();
  readonly estado = input(false);
  protected readonly hrefA = computed(() => 'assets/icones/nexo-icons.svg#' + idDoSimbolo(this.a()));
  protected readonly hrefB = computed(() => 'assets/icones/nexo-icons.svg#' + idDoSimbolo(this.b()));
}
