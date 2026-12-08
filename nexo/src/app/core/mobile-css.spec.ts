import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(process.cwd(), 'src', 'styles', 'nexo-tokens.scss'), 'utf8');
const estilos = readFileSync(join(process.cwd(), 'src', 'styles.scss'), 'utf8');

/** Corpo do primeiro `@media (max-width: 767.98px)` que contém o texto procurado. */
function blocoMobile(contem: string): string {
  const partes = css.split('@media (max-width: 767.98px) {').slice(1);
  const bloco = partes.find((p) => p.includes(contem));
  expect(bloco).toBeDefined();
  return bloco as string;
}

describe('mobile até 768 px (SPEC-19)', () => {
  it('desliga as animações de entrada com a regra de 767.98px', () => {
    const b = blocoMobile('animation: none !important');
    expect(b).toContain('.login-form');
    expect(b).toContain('.progress-bar');
    expect(b).not.toContain('.girando');
  });

  it('troca as sombras de blur alto por um token único de 6 px', () => {
    expect(css).toMatch(/--nx-shadow-mobile:\s*0 2px 6px/);
    expect(blocoMobile('--nx-shadow-mobile')).toContain('box-shadow: var(--nx-shadow-mobile) !important');
  });

  it('garante 44 px de altura em botões, selects e campos, inclusive no diretor (sem o escopo do redesign)', () => {
    const b = blocoMobile('min-height: 44px');
    expect(b).toContain('button');
    expect(b).toContain('select');
    expect(b).not.toContain('app-menu[data-perfil');
  });

  it('o esqueleto e o `.sem-animacoes` seguem desligando as animações', () => {
    expect(estilos).toContain('.sem-animacoes .esqueleto { animation: none; }');
    expect(estilos).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain(':is(html, body).sem-animacoes');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
