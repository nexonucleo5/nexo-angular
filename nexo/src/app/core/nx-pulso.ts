import { Directive, ElementRef, effect, inject, input, untracked } from '@angular/core';
import { movimentoReduzido } from './nx-ripple';

/**
 * Pulsar para confirmar (D-1). Quando o valor ligado muda para um valor verdadeiro, o
 * elemento cresce a 1,08 e volta (`.nx-pulso`, detalhes-design.scss), uma vez. Em erro o
 * valor observado não muda, então nada pulsa. A classe é tirada em `animationend` e, se o
 * valor mudar de novo no meio, é tirada e recolocada para reiniciar sem empilhar.
 *
 * `nxPulsoAoCriar`: mensagens de sucesso nascem dentro de um `@if`, então o primeiro valor
 * já é a confirmação. Sem ele (selos de lista) a primeira leitura não anima.
 */
@Directive({
  selector: '[nxPulso]',
  host: { '(animationend)': 'aoTerminar($event)' },
})
export class NxPulso {
  readonly nxPulso = input<unknown>();
  readonly nxPulsoAoCriar = input<boolean>(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private primeira = true;

  constructor() {
    effect(() => {
      const valor = this.nxPulso();
      const aoCriar = this.nxPulsoAoCriar();
      const eraPrimeira = this.primeira;
      this.primeira = false;
      if (!valor || (eraPrimeira && !aoCriar)) return;
      untracked(() => this.disparar());
    });
  }

  private disparar(): void {
    if (movimentoReduzido()) return;
    this.host.classList.remove('nx-pulso');
    void this.host.offsetWidth; // reflow: a animação recomeça do zero
    this.host.classList.add('nx-pulso');
  }

  aoTerminar(ev: AnimationEvent): void {
    if (ev.target === this.host && ev.animationName === 'nx-pulso') this.host.classList.remove('nx-pulso');
  }
}
