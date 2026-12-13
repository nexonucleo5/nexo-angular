import { Directive, ElementRef, inject } from '@angular/core';

/** Retângulo mínimo de que a conta precisa (compatível com DOMRect). */
export interface RetanguloToque {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Ponto do toque relativo ao canto do elemento e diâmetro da onda: o menor círculo
 * centrado no toque que cobre o canto mais distante. Função pura, testável sem DOM.
 */
export function origemDoToque(
  ev: { clientX: number; clientY: number },
  ret: RetanguloToque,
): { x: number; y: number; tamanho: number } {
  const x = ev.clientX - ret.left;
  const y = ev.clientY - ret.top;
  const dx = Math.max(x, ret.width - x);
  const dy = Math.max(y, ret.height - y);
  return { x, y, tamanho: Math.ceil(2 * Math.hypot(dx, dy)) };
}

/** Movimento reduzido do sistema ou "Animações da interface" desligada nas configurações. */
export function movimentoReduzido(): boolean {
  const reduzido = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return reduzido || document.documentElement.classList.contains('sem-animacoes') || document.body.classList.contains('sem-animacoes');
}

/**
 * Onda a partir do ponto tocado (SPEC 3). Nasce no `pointerdown`, antes do `click`, então
 * o feedback chega nos primeiros quadros. O `<span>` anima só `transform` e `opacity`
 * (movimento.scss) e sai do DOM no `animationend`. Com movimento reduzido não cria o
 * `<span>`: o escurecimento por `:active` de movimento.scss faz o papel de feedback.
 */
@Directive({
  selector: '[nxRipple]',
  host: { '(pointerdown)': 'aoTocar($event)' },
})
export class NxRipple {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  aoTocar(ev: PointerEvent): void {
    if (ev.button > 0 || movimentoReduzido()) return;
    if (this.host.matches(':disabled, [aria-disabled="true"]')) return;
    const { x, y, tamanho } = origemDoToque(ev, this.host.getBoundingClientRect());
    const onda = document.createElement('span');
    onda.className = 'nx-ripple';
    onda.setAttribute('aria-hidden', 'true');
    onda.style.setProperty('--x', `${x}px`);
    onda.style.setProperty('--y', `${y}px`);
    onda.style.setProperty('--tam', `${tamanho}px`);
    const remover = () => onda.remove();
    onda.addEventListener('animationend', remover, { once: true });
    // Rede de segurança: aba em segundo plano não dispara animationend.
    setTimeout(remover, 800);
    this.host.appendChild(onda);
  }
}
