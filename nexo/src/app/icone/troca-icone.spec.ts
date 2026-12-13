import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TrocaIcone } from './troca-icone';

@Component({
  imports: [TrocaIcone],
  template: `<app-troca-icone a="eye" b="x" [estado]="fora()" />`,
})
class Hospedeiro {
  readonly fora = signal(false);
}

describe('app-troca-icone (D-2)', () => {
  async function montar() {
    const f = TestBed.createComponent(Hospedeiro);
    await f.whenStable();
    const caixa = () => f.nativeElement.querySelector('.nx-troca-icone') as HTMLElement;
    return { f, caixa };
  }

  it('tem sempre as duas camadas na mesma caixa e alterna o estado pela classe b', async () => {
    const { f, caixa } = await montar();
    expect(caixa().querySelectorAll('svg').length).toBe(2);
    expect(caixa().classList.contains('b')).toBe(false);
    f.componentInstance.fora.set(true);
    await f.whenStable();
    expect(caixa().classList.contains('b')).toBe(true);
    expect(caixa().querySelectorAll('svg').length).toBe(2);
  });

  it('as camadas apontam para os ícones a e b do Sprite', async () => {
    const { caixa } = await montar();
    const hrefs = [...caixa().querySelectorAll('use')].map((u) => u.getAttribute('href'));
    expect(hrefs).toEqual(['assets/icones/nexo-icons.svg#ic-eye', 'assets/icones/nexo-icons.svg#ic-x']);
  });

  it('três trocas rápidas terminam no estado certo', async () => {
    const { f, caixa } = await montar();
    for (const v of [true, false, true]) {
      f.componentInstance.fora.set(v);
      await f.whenStable();
    }
    expect(caixa().classList.contains('b')).toBe(true);
  });
});
