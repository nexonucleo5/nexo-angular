import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NxExagero } from './nx-exagero';

@Component({ imports: [NxExagero], template: '<span class="alvo" [nxExagero]="valor()">x</span>' })
class Hospedeiro {
  readonly valor = signal(1);
}

/** jsdom não tem AnimationEvent: um Event comum com o nome da animação basta à diretiva. */
const fimDaAnimacao = () => Object.assign(new Event('animationend'), { animationName: 'nx-exagero' });

describe('diretiva nxExagero (SPEC 2)', () => {
  afterEach(() => document.documentElement.classList.remove('sem-animacoes'));
  async function montar() {
    const f = TestBed.createComponent(Hospedeiro);
    await f.whenStable();
    return { f, alvo: f.nativeElement.querySelector('.alvo') as HTMLElement };
  }

  it('não anima na primeira leitura do valor', async () => {
    const { alvo } = await montar();
    expect(alvo.classList.contains('nx-exagero')).toBe(false);
  });

  it('anima quando o valor muda e tira a classe no fim da animação', async () => {
    const { f, alvo } = await montar();
    f.componentInstance.valor.set(2);
    await f.whenStable();
    expect(alvo.classList.contains('nx-exagero')).toBe(true);
    alvo.dispatchEvent(fimDaAnimacao());
    expect(alvo.classList.contains('nx-exagero')).toBe(false);
  });

  it('três mudanças seguidas terminam com uma só animação ativa e sem classe presa', async () => {
    const { f, alvo } = await montar();
    for (const v of [2, 3, 4]) {
      f.componentInstance.valor.set(v);
      await f.whenStable();
      expect(alvo.classList.contains('nx-exagero')).toBe(true);
    }
    alvo.dispatchEvent(fimDaAnimacao());
    expect(alvo.classList.contains('nx-exagero')).toBe(false);
  });

  it('com .sem-animacoes muda sem exagero', async () => {
    document.documentElement.classList.add('sem-animacoes');
    const { f, alvo } = await montar();
    f.componentInstance.valor.set(2);
    await f.whenStable();
    expect(alvo.classList.contains('nx-exagero')).toBe(false);
  });
});

const css = readFileSync(join(process.cwd(), 'src', 'styles', 'movimento.scss'), 'utf8');

describe('movimento.scss: exagero, elástico e destaque (SPEC 2, 5 e 12)', () => {
  it('o exagero anima só transform, com escala e duração de token (até 300 ms) e easing de saída', () => {
    const quadros = css.slice(css.indexOf('@keyframes nx-exagero'), css.indexOf('.nx-exagero {'));
    expect(quadros).toContain('scale(var(--nx-escala-exagero))');
    expect(quadros).not.toMatch(/(width|height|margin|padding|top|left|box-shadow)/);
    expect(css).toContain('animation: nx-exagero var(--nx-dur-base) var(--nx-ease-out)');
    const tokens = readFileSync(join(process.cwd(), 'src', 'styles', 'nexo-tokens.scss'), 'utf8');
    expect(tokens).toMatch(/--nx-dur-base:\s*250ms/);
    expect(tokens).toMatch(/--nx-escala-exagero:\s*1\.25/);
  });

  it('o elástico usa o easing elástico e só transform', () => {
    expect(css).toMatch(/\.nx-elastico \{[^}]*transition: transform var\(--nx-dur-slow\) var\(--nx-ease-elastic\)/);
    const interruptor = readFileSync(join(process.cwd(), 'src', 'app', 'configuracoes', 'settings-base.scss'), 'utf8');
    expect(interruptor).toContain('transition: transform var(--nx-dur-slow) var(--nx-ease-elastic)');
  });

  it('o interruptor expõe role="switch" e aria-checked', () => {
    const fonte = readFileSync(join(process.cwd(), 'src', 'app', 'configuracoes', 'secoes', 'config-switch.ts'), 'utf8');
    expect(fonte).toContain('role="switch"');
    expect(fonte).toContain('[attr.aria-checked]="marcado()"');
  });

  it('o destaque tem marca não cromática (barra) e só vale com aria-current', () => {
    expect(css).toContain('.nx-destaque::before');
    expect(css).toMatch(/\.nx-destaque:not\(\.nx-destaque-fixo\)\[aria-current\]/);
    expect(css).toContain('scale: var(--nx-escala-destaque)');
  });
});
