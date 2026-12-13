import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NxPulso } from './nx-pulso';

@Component({
  imports: [NxPulso],
  template: `<p class="alvo" [nxPulso]="valor()" [nxPulsoAoCriar]="aoCriar()">x</p>`,
})
class Hospedeiro {
  readonly valor = signal<unknown>('');
  readonly aoCriar = signal(false);
}

const fim = () => Object.assign(new Event('animationend'), { animationName: 'nx-pulso' });

describe('diretiva nxPulso (D-1)', () => {
  afterEach(() => document.documentElement.classList.remove('sem-animacoes'));

  async function montar(valor: unknown = '', aoCriar = false) {
    const f = TestBed.createComponent(Hospedeiro);
    f.componentInstance.valor.set(valor);
    f.componentInstance.aoCriar.set(aoCriar);
    await f.whenStable();
    return { f, alvo: f.nativeElement.querySelector('.alvo') as HTMLElement };
  }

  it('não pulsa na primeira leitura de um selo de lista', async () => {
    const { alvo } = await montar('on');
    expect(alvo.classList.contains('nx-pulso')).toBe(false);
  });

  it('pulsa na criação quando é mensagem de sucesso (nxPulsoAoCriar)', async () => {
    const { alvo } = await montar('Salvo!', true);
    expect(alvo.classList.contains('nx-pulso')).toBe(true);
    alvo.dispatchEvent(fim());
    expect(alvo.classList.contains('nx-pulso')).toBe(false);
  });

  it('pulsa quando o valor muda para verdadeiro e não pulsa ao limpar (erro ou mensagem apagada)', async () => {
    const { f, alvo } = await montar('on');
    f.componentInstance.valor.set('off');
    await f.whenStable();
    expect(alvo.classList.contains('nx-pulso')).toBe(true);
    alvo.dispatchEvent(fim());
    f.componentInstance.valor.set('');
    await f.whenStable();
    expect(alvo.classList.contains('nx-pulso')).toBe(false);
  });

  it('mudanças seguidas reiniciam sem empilhar: uma classe, removida no fim', async () => {
    const { f, alvo } = await montar('a');
    for (const v of ['b', 'c', 'd']) {
      f.componentInstance.valor.set(v);
      await f.whenStable();
      expect(alvo.classList.contains('nx-pulso')).toBe(true);
    }
    alvo.dispatchEvent(fim());
    expect(alvo.classList.contains('nx-pulso')).toBe(false);
  });

  it('com .sem-animacoes não pulsa', async () => {
    document.documentElement.classList.add('sem-animacoes');
    const { alvo } = await montar('Salvo!', true);
    expect(alvo.classList.contains('nx-pulso')).toBe(false);
  });
});
