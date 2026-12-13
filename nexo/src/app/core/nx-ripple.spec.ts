import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NxRipple, movimentoReduzido, origemDoToque } from './nx-ripple';

describe('origemDoToque (SPEC 3)', () => {
  const ret = { left: 100, top: 50, width: 200, height: 40 };

  it('devolve o ponto relativo ao canto do elemento', () => {
    expect(origemDoToque({ clientX: 110, clientY: 55 }, ret)).toMatchObject({ x: 10, y: 5 });
    expect(origemDoToque({ clientX: 290, clientY: 85 }, ret)).toMatchObject({ x: 190, y: 35 });
  });

  it('o diâmetro cobre o canto mais distante, de qualquer lado do toque', () => {
    const noCantoSuperiorEsquerdo = origemDoToque({ clientX: 100, clientY: 50 }, ret);
    const noCantoInferiorDireito = origemDoToque({ clientX: 300, clientY: 90 }, ret);
    const noCentro = origemDoToque({ clientX: 200, clientY: 70 }, ret);
    expect(noCantoSuperiorEsquerdo.tamanho).toBe(Math.ceil(2 * Math.hypot(200, 40)));
    expect(noCantoInferiorDireito.tamanho).toBe(noCantoSuperiorEsquerdo.tamanho);
    expect(noCentro.tamanho).toBeLessThan(noCantoSuperiorEsquerdo.tamanho);
  });
});

@Component({ imports: [NxRipple], template: '<div nxRipple class="alvo">item</div>' })
class Hospedeiro {}

describe('diretiva nxRipple', () => {
  afterEach(() => document.documentElement.classList.remove('sem-animacoes'));

  function tocar(): HTMLElement {
    const f = TestBed.createComponent(Hospedeiro);
    f.detectChanges();
    const alvo = f.nativeElement.querySelector('.alvo') as HTMLElement;
    alvo.dispatchEvent(new MouseEvent('pointerdown', { clientX: 12, clientY: 7, bubbles: true }));
    return alvo;
  }

  it('cria a onda no pointerdown, com a origem em variáveis CSS', () => {
    const alvo = tocar();
    const onda = alvo.querySelector('span.nx-ripple') as HTMLElement;
    expect(onda).not.toBeNull();
    expect(onda.style.getPropertyValue('--x')).toMatch(/px$/);
    expect(onda.getAttribute('aria-hidden')).toBe('true');
  });

  it('remove a onda no fim da animação', () => {
    const alvo = tocar();
    alvo.querySelector('span.nx-ripple')!.dispatchEvent(new Event('animationend'));
    expect(alvo.querySelector('span.nx-ripple')).toBeNull();
  });

  it('não cria o <span> com movimento reduzido (.sem-animacoes)', () => {
    document.documentElement.classList.add('sem-animacoes');
    expect(movimentoReduzido()).toBe(true);
    const alvo = tocar();
    expect(alvo.querySelector('span.nx-ripple')).toBeNull();
  });
});
