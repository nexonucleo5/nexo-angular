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
describe('mobile até 768 px (SPEC 19, revisada pela spec de animações)', () => {
  it('as animações de entrada existem em 390 px, com duração de token', () => {
    const entrada = css.slice(css.indexOf('Entrada dos cards'));
    expect(entrada).toContain('animation: nx-rise var(--nx-dur-slow)');
    for (const b of css.split('@media (max-width: 767.98px) {').slice(1)) {
      expect(b.split('/* ====')[0]).not.toContain('animation: none');
    }
  });
  it('não zera o hover dos cards no mobile', () => {
    expect(css).not.toMatch(/\.borda\):hover \{ transform: none !important/);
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
  it('o esqueleto, o `.sem-animacoes` e o movimento reduzido seguem desligando as animações', () => {
    expect(estilos).toContain('.sem-animacoes .esqueleto { animation: none; }');
    expect(estilos).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain(':is(html, body).sem-animacoes');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
  it('o "Mostrar senha" tem área de toque de 44 px que cobre o checkbox e o rótulo', () => {
    const m = estilos.match(/\.form-check:has\(> \.form-check-input\[type="checkbox"\]\) \{([^}]*)\}/)?.[1] ?? '';
    expect(m).toContain('min-height: 44px');
    expect(m).toContain('position: relative');
    expect(estilos).toMatch(/\.form-check-label::after \{[^}]*position: absolute;[^}]*inset: 0;/);
    expect(m).not.toContain('transition');
  });
});
