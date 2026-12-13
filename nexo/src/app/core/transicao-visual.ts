import { ApplicationRef, Injectable, inject, signal } from '@angular/core';
import { movimentoReduzido } from './nx-ripple';

/**
 * Continuidade entre telas (SPEC 10). Guarda qual elemento leva o `view-transition-name`
 * (só um por instante, para os nomes nunca repetirem) e troca o estado dentro de uma View
 * Transition quando o navegador a oferece. Sem suporte ou com movimento reduzido, apenas
 * troca o estado, em silêncio.
 */
@Injectable({ providedIn: 'root' })
export class TransicaoVisual {
  private readonly app = inject(ApplicationRef);
  /** Id da matéria clicada; o cartão ganha `materia-<id>` (a tela de detalhe tem o mesmo nome). */
  readonly materia = signal<string | null>(null);
  /** Id do conteúdo aberto ou recém-fechado; o cartão ganha `conteudo-<id>`. */
  readonly conteudo = signal<number | null>(null);

  /** Há suporte e o movimento não está reduzido. */
  podeTransitar(): boolean {
    return typeof document.startViewTransition === 'function' && !movimentoReduzido();
  }

  /**
   * `atualizar` muda os signals. Os nomes já foram aplicados pelo chamador, e o `tick`
   * garante que o DOM antigo os tenha antes do instantâneo. `rapida` usa --nx-dur-fast
   * (ações frequentes, como abrir um conteúdo).
   */
  executar(atualizar: () => void, rapida = false): void {
    if (!this.podeTransitar()) {
      atualizar();
      return;
    }
    const raiz = document.documentElement;
    this.app.tick();
    if (rapida) raiz.classList.add('vt-rapida');
    const t = document.startViewTransition(() => {
      atualizar();
      this.app.tick();
    });
    t.finished.catch(() => undefined).finally(() => raiz.classList.remove('vt-rapida'));
  }
}
