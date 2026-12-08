import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ler = (...p: string[]) => readFileSync(join(process.cwd(), ...p), 'utf8');
const fontes = ler('src', 'styles', 'fontes.css');
const indexHtml = ler('src', 'index.html');
const angularJson = JSON.parse(ler('angular.json'));

describe('fontes e imagens (SPEC-18)', () => {
  const blocos = fontes.split('@font-face').slice(1);

  it('todo @font-face usa font-display: swap', () => {
    expect(blocos.length).toBeGreaterThan(0);
    for (const b of blocos) expect(b).toContain('font-display: swap');
  });

  it('os pesos usados (500 a 800) cabem na faixa declarada de cada família', () => {
    for (const b of blocos) {
      const [, min, max] = /font-weight:\s*(\d+)\s+(\d+)/.exec(b) ?? [];
      expect(Number(min)).toBeLessThanOrEqual(500);
      expect(Number(max)).toBeGreaterThanOrEqual(800);
    }
  });

  it('cada fonte referenciada existe em public/fonts e a de texto é a única com preload', () => {
    const arquivos = [...fontes.matchAll(/url\('\/fonts\/([^']+)'\)/g)].map((m) => m[1]);
    expect(arquivos.length).toBe(blocos.length);
    for (const a of arquivos) expect(ler('public', 'fonts', a).length).toBeGreaterThan(1000);
    const preloads = [...indexHtml.matchAll(/rel="preload"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(preloads).toEqual(['/fonts/figtree-latin-wght-normal.woff2']);
  });

  it('angular.json usa fontes.css e não importa mais o index.css dos pacotes de fonte', () => {
    const estilos = JSON.stringify(angularJson.projects.nexo.architect.build.options.styles);
    expect(estilos).toContain('src/styles/fontes.css');
    expect(estilos).not.toContain('@fontsource-variable');
  });

  it('o PNG substituído por WebP fica fora do build (a tela usa o .webp)', () => {
    expect(JSON.stringify(angularJson)).toContain('imagensProjeto/medalhinha.png');
  });
});
