import { DestroyRef, Signal, effect, inject, signal, untracked } from '@angular/core';

/** Só mostra o indicador se a espera passar de 150 ms (D-5). */
export const ATRASO_LOADING_MS = 150;
/** Depois de mostrado, o indicador fica ao menos 300 ms para não piscar (D-5). */
export const MINIMO_LOADING_MS = 300;

/**
 * Indicador de carregamento sem piscada. Devolve um sinal que liga só depois de `atraso` ms
 * com `fonte` verdadeira e, uma vez ligado, só desliga depois de `minimo` ms. Resposta que
 * chega antes de 150 ms nunca mostra indicador. O estado imediato (botão desabilitado e
 * pressionado, SPEC 6) continua vindo da própria `fonte`; este sinal só decide o indicador.
 * Chamar em contexto de injeção (campo do componente).
 */
export function carregandoComAtraso(fonte: Signal<boolean>, atraso = ATRASO_LOADING_MS, minimo = MINIMO_LOADING_MS): Signal<boolean> {
  const visivel = signal(false);
  let espera: ReturnType<typeof setTimeout> | undefined;
  let desde = 0;
  const limpar = (): void => {
    clearTimeout(espera);
    espera = undefined;
  };
  effect(() => {
    const ligado = fonte();
    untracked(() => {
      limpar();
      if (ligado) {
        if (visivel()) return;
        espera = setTimeout(() => {
          desde = Date.now();
          visivel.set(true);
        }, atraso);
      } else if (visivel()) {
        const falta = minimo - (Date.now() - desde);
        if (falta > 0) espera = setTimeout(() => visivel.set(false), falta);
        else visivel.set(false);
      }
    });
  });
  inject(DestroyRef).onDestroy(limpar);
  return visivel.asReadonly();
}
