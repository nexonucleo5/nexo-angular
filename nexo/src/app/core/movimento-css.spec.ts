import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(process.cwd(), 'src', 'styles', 'movimento.scss'), 'utf8');

describe('movimento.scss: feedback imediato, achatar e ripple (SPEC 6, 20 e 3)', () => {
  it(':active de botões usa a escala e a duração de token', () => {
    expect(css).toMatch(/:is\(:active, \[data-pressionado\]\) \{\s*scale: var\(--nx-escala-pressionado\)/);
    expect(css).toContain('transition: scale var(--nx-dur-feedback)');
    for (const alvo of ['button', '.btn', '.gradient-btn', "[role='button']"]) expect(css).toContain(alvo);
  });

  it('a escala de pressionar só vale sem movimento reduzido nem .sem-animacoes', () => {
    expect(css).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(css).toContain('html:not(.sem-animacoes)');
  });

  it('achatar usa os tokens x e y, não muda layout e não anima propriedade proibida', () => {
    expect(css).toContain('scale: var(--nx-escala-achatar-x) var(--nx-escala-achatar-y)');
    const transicoes = [...css.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1]);
    expect(transicoes.length).toBeGreaterThan(0);
    for (const t of transicoes) expect(t).not.toMatch(/(width|height|margin|padding|top|left|box-shadow)/);
  });

  it('a onda anima só transform e opacity com duração de token', () => {
    const corpo = css.slice(css.indexOf('@keyframes nx-ripple'));
    expect(corpo.slice(0, 400)).toContain('transform: scale(1); opacity: 0');
    expect(css).toContain('animation: nx-ripple var(--nx-dur-base) var(--nx-ease-out) both');
  });

  it('sem movimento, o item escurece em vez de ondular', () => {
    expect(css).toContain('[nxRipple]:is(:active, [data-pressionado]) { filter: brightness(0.94); }');
  });
});
