import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { EXCECOES_DE_ANIMACAO } from './animacao-excecoes';

const raiz = join(process.cwd(), 'src');

function arquivos(dir: string, fim: string[]): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) return arquivos(p, fim);
    return fim.some((f) => nome.endsWith(f)) && !nome.endsWith('.spec.ts') ? [p] : [];
  });
}

const estilos = arquivos(raiz, ['.scss', '.css']).map((p) => ({
  caminho: relative(raiz, p).replace(/\\/g, '/'),
  texto: readFileSync(p, 'utf8'),
}));
const tokens = readFileSync(join(raiz, 'styles', 'nexo-tokens.scss'), 'utf8');
const globais = readFileSync(join(raiz, 'styles.scss'), 'utf8');
const nomesExcecao = EXCECOES_DE_ANIMACAO.map((e) => e.nome);

const DECLARACAO = /(?<![\w-])(transition|animation)(-delay|-duration|-timing-function)?\s*:\s*([^;{}]+)/g;
const LAYOUT = /(?<![\w-])(width|height|top|left|right|bottom|margin[\w-]*|padding[\w-]*|max-width|max-height|min-width|min-height|box-shadow|gap|flex[\w-]*)(?![\w-])/;

/** Remove var(...) e calc(...) para sobrar só o que é literal. */
function semVar(v: string): string {
  let s = v;
  for (let i = 0; i < 4; i++) s = s.replace(/(var|calc|min|max)\([^()]*\)/g, ' ');
  return s;
}

/**
 * Declarações de recuo do conteúdo da barra lateral ainda animam margin-left e
 * width. O grupo 4 (menu por transform e opacity) as remove e esta lista some.
 */
const PENDENTE_GRUPO_4 = ['styles.scss', 'app/app.scss'];

describe('tokens de animação (SPEC 19 e 13)', () => {
  it('não há duração, atraso nem easing literal em transition e animation', () => {
    const achados: string[] = [];
    for (const { caminho, texto } of estilos) {
      for (const m of texto.matchAll(DECLARACAO)) {
        const valor = m[3];
        if (nomesExcecao.some((n) => valor.includes(n))) continue;
        const resto = semVar(valor);
        const tempo = [...resto.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)].filter((t) => !['0', '0.01'].includes(t[1]));
        const easing = /(?<![\w-])(ease|ease-in|ease-out|ease-in-out|linear|cubic-bezier|steps)(?![\w-])/.test(resto);
        if (tempo.length > 0 || easing) achados.push(`${caminho}: ${m[0].trim()}`);
      }
    }
    expect(achados).toEqual([]);
  });

  it('nenhum transition anima layout ou box-shadow', () => {
    const achados: string[] = [];
    for (const { caminho, texto } of estilos) {
      for (const m of texto.matchAll(DECLARACAO)) {
        if (m[1] !== 'transition' || m[2]) continue;
        const props = semVar(m[3]).split(',').map((s) => s.trim().split(/\s+/)[0]);
        const proibidas = props.filter((p) => LAYOUT.test(p) || p === 'all');
        if (proibidas.length === 0) continue;
        const pendente = PENDENTE_GRUPO_4.includes(caminho) && proibidas.every((p) => ['margin-left', 'width', 'max-width'].includes(p));
        if (!pendente) achados.push(`${caminho}: ${m[0].trim()}`);
      }
    }
    expect(achados).toEqual([]);
  });

  it('os @keyframes só animam transform, opacity, filter e, no esqueleto, background-position', () => {
    const achados: string[] = [];
    const permitidas = ['transform', 'opacity', 'filter', 'background-position', 'visibility', 'translate', 'scale', 'rotate'];
    for (const { caminho, texto } of estilos) {
      for (const m of texto.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
        let nivel = 1;
        let i = (m.index ?? 0) + m[0].length;
        const ini = i;
        while (i < texto.length && nivel > 0) {
          if (texto[i] === '{') nivel++;
          if (texto[i] === '}') nivel--;
          i++;
        }
        const corpo = texto.slice(ini, i - 1);
        for (const d of corpo.matchAll(/([\w-]+)\s*:/g)) {
          if (!permitidas.includes(d[1])) achados.push(`${caminho}: @keyframes ${m[1]} anima ${d[1]}`);
        }
      }
    }
    expect(achados).toEqual([]);
  });

  it('a escala de durações é 150, 250 e 350 ms e nada passa de 500 ms fora do loading', () => {
    const valor = (nome: string): number => {
      const m = tokens.match(new RegExp(`--nx-${nome}:\\s*(\\d+)ms`));
      expect(m).not.toBeNull();
      return Number(m?.[1]);
    };
    expect(valor('dur-fast')).toBe(150);
    expect(valor('dur-base')).toBe(250);
    expect(valor('dur-slow')).toBe(350);
    expect(valor('dur-feedback')).toBe(40);
    expect(valor('dur-antecipacao')).toBe(100);
    expect(valor('dur-loading')).toBe(1200);
    for (const m of tokens.matchAll(/--nx-(dur|atraso)-([\w-]+):\s*(\d+)ms/g)) {
      if (m[2] === 'loading') continue;
      expect(Number(m[3])).toBeLessThanOrEqual(500);
    }
  });

  it('define easings, distâncias e escalas no :root', () => {
    for (const t of ['--nx-ease:', '--nx-ease-elastic:', '--nx-ease-out:', '--nx-dist-1: 4px', '--nx-dist-2: 8px', '--nx-dist-3: 16px', '--nx-escala-pressionado:', '--nx-atraso-item:']) {
      expect(tokens).toContain(t);
    }
  });

  it('cada exceção tem motivo escrito', () => {
    for (const e of EXCECOES_DE_ANIMACAO) expect(e.motivo.length).toBeGreaterThan(10);
  });
});

describe('movimento reduzido (SPEC 19)', () => {
  it('a regra global zera duração, atraso e repetição', () => {
    const bloco = globais.slice(globais.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(bloco).toMatch(/\*, \*::before, \*::after/);
    expect(bloco).toContain('transition-duration: 0.01ms !important');
    expect(bloco).toContain('animation-duration: 0.01ms !important');
    expect(bloco).toContain('animation-delay: 0s !important');
    expect(bloco).toContain('animation-iteration-count: 1 !important');
  });

  it('.sem-animacoes é equivalente à regra global e cobre as transições de tela', () => {
    const i = globais.indexOf('.sem-animacoes {');
    const bloco = globais.slice(i, i + 400);
    expect(bloco).toContain('transition-duration: 0.01ms !important');
    expect(bloco).toContain('animation-duration: 0.01ms !important');
    expect(globais).toContain('::view-transition-group(*)');
    expect(globais).toContain('html.sem-animacoes::view-transition-old(*)');
  });

  it('o esqueleto fica estático nos dois casos', () => {
    expect(globais).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.esqueleto \{ animation: none; \}/);
    expect(globais).toContain('.sem-animacoes .esqueleto { animation: none; }');
  });

  it('movimento.scss existe e é carregado por styles.scss', () => {
    expect(globais).toContain("@use './styles/movimento'");
    expect(readFileSync(join(raiz, 'styles', 'movimento.scss'), 'utf8')).toContain('Movimento');
  });
});
