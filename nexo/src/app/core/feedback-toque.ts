/** Elementos que respondem ao toque com o estado "pressionado" (SPEC 6). */
const ALVOS = "button, .btn, .gradient-btn, [role='button']";
/** Tempo mínimo com o atributo ligado: um toque rápido solta em menos de 2 quadros e o efeito não chegaria a pintar. */
const MINIMO_MS = 90;

/**
 * Liga `data-pressionado` no `pointerdown` de toque e caneta e desliga ao soltar ou cancelar.
 * O CSS de movimento.scss trata `[data-pressionado]` como `:active`.
 *
 * Existe porque `:active` por toque não é confiável: o Safari do iPhone só o aplica com um
 * ouvinte de toque no documento, e o Chrome do Android o aplica depois do gesto. O `pointerdown`
 * chega no primeiro quadro. Com mouse o `:active` do navegador já é imediato, então ele fica de fora.
 *
 * @returns função que remove os ouvintes (usada nos testes).
 */
export function instalarFeedbackDeToque(doc: Document): () => void {
  let atual: Element | null = null;
  let desde = 0;
  let adiar: ReturnType<typeof setTimeout> | undefined;

  const soltarJa = (): void => {
    clearTimeout(adiar);
    atual?.removeAttribute('data-pressionado');
    atual = null;
  };
  const soltar = (): void => {
    if (!atual) return;
    const falta = MINIMO_MS - (performance.now() - desde);
    if (falta > 0) {
      clearTimeout(adiar);
      adiar = setTimeout(soltarJa, falta);
    } else {
      soltarJa();
    }
  };
  const apertar = (ev: Event): void => {
    const e = ev as PointerEvent;
    if (e.pointerType === 'mouse') return;
    const alvo = (e.target as Element | null)?.closest?.(ALVOS);
    if (!alvo || alvo.matches(':disabled, [aria-disabled="true"]')) return;
    soltarJa();
    atual = alvo;
    desde = performance.now();
    alvo.setAttribute('data-pressionado', '');
  };

  const opcoes = { capture: true, passive: true } as const;
  doc.addEventListener('pointerdown', apertar, opcoes);
  doc.addEventListener('pointerup', soltar, opcoes);
  doc.addEventListener('pointercancel', soltar, opcoes);
  return () => {
    soltarJa();
    doc.removeEventListener('pointerdown', apertar, opcoes);
    doc.removeEventListener('pointerup', soltar, opcoes);
    doc.removeEventListener('pointercancel', soltar, opcoes);
  };
}
