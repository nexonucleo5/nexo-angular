import { Directive, ElementRef, effect, inject, input, untracked } from '@angular/core';
import { movimentoReduzido } from './nx-ripple';

/**
 * Exagero (SPEC 2): quando o valor ligado muda, o elemento cresce até
 * `--nx-escala-exagero` e volta (`.nx-exagero`, movimento.scss). A primeira leitura
 * do valor não anima, só as mudanças. A classe é tirada e recolocada para a animação
 * reiniciar a partir do estado atual quando o valor muda de novo antes do fim.
 */
@Directive({
  selector: '[nxExagero]',
  host: { '(animationend)': 'aoTerminar($event)' },
})
export class NxExagero {
  /** Valor observado; qualquer mudança dispara o exagero. */
  readonly nxExagero = input<unknown>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private primeira = true;

  constructor() {
    effect(() => {
      this.nxExagero();
      if (this.primeira) {
        this.primeira = false;
        return;
      }
      untracked(() => this.disparar());
    });
  }

  private disparar(): void {
    if (movimentoReduzido()) return;
    this.host.classList.remove('nx-exagero');
    void this.host.offsetWidth; // reflow para a animação reiniciar
    this.host.classList.add('nx-exagero');
  }

  aoTerminar(ev: AnimationEvent): void {
    if (ev.target === this.host && ev.animationName === 'nx-exagero') this.host.classList.remove('nx-exagero');
  }
}
