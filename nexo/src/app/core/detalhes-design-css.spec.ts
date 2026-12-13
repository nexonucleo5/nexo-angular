import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(process.cwd(), 'src', 'styles', 'detalhes-design.scss'), 'utf8');
const globais = readFileSync(join(process.cwd(), 'src', 'styles.scss'), 'utf8');
const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('detalhes-design.scss (Bloco D)', () => {
  it('é carregado por styles.scss', () => {
    expect(globais).toContain("@use './styles/detalhes-design'");
  });

  it('duração e easing vêm só de tokens (sem ms, s ou cubic-bezier soltos)', () => {
    for (const m of semComentarios.matchAll(/(transition|animation)\s*:\s*([^;]+);/g)) {
      const valor = m[2].replace(/var\([^)]*\)/g, ' ');
      expect(valor).not.toMatch(/(?<![\w.-])\d*\.?\d+m?s\b/);
      expect(valor).not.toContain('cubic-bezier');
    }
  });

  it('só transform e opacity, mais filter (D-2) e clip-path (D-4); nada de layout', () => {
    const permitidas = ['transform', 'opacity', 'filter', 'clip-path'];
    for (const m of semComentarios.matchAll(/transition\s*:\s*([^;]+);/g)) {
      const props = m[1].split(/,(?![^(]*\))/).map((s) => s.trim().split(/\s+/)[0]);
      for (const p of props) expect(permitidas).toContain(p);
    }
    const kf = semComentarios.match(/@keyframes nx-pulso \{([\s\S]*?)\n\}/)?.[1] ?? '';
    for (const d of kf.matchAll(/([\w-]+)\s*:/g)) expect(d[1]).toBe('transform');
  });

  it('o pulso vai a 1,08 e volta, uma vez', () => {
    expect(css).toContain('50% { transform: scale(1.08); }');
    expect(css).toContain('animation: nx-pulso var(--nx-dur-slow) var(--nx-ease-out) 1');
  });

  it('a troca de ícone usa blur de no máximo 4 px e escala de 0,9 a 1', () => {
    expect(css).toContain('filter: blur(4px)');
    expect(css).toContain('scale(0.9)');
    for (const m of css.matchAll(/blur\((\d+)px\)/g)) expect(Number(m[1])).toBeLessThanOrEqual(4);
  });

  it('movimento reduzido e .sem-animacoes zeram a duração (regra global)', () => {
    expect(globais).toContain('@media (prefers-reduced-motion: reduce)');
    expect(globais).toContain('.sem-animacoes {');
    expect(globais).toContain('animation-duration: 0.01ms !important');
  });

  it('uso frequente: sem animação de entrada e fade de até 100 ms', () => {
    const bloco = css.slice(css.indexOf('.nx-sem-entrada'));
    expect(bloco).toContain('animation: none !important');
    expect(bloco).toContain('transition: opacity var(--nx-dur-antecipacao)');
  });
});

describe('D-3: fim de lista com overscroll nativo contido', () => {
  const lerScss = (rel: string) => readFileSync(join(process.cwd(), 'src', 'app', rel), 'utf8');
  it('listas com rolagem própria seguram o overscroll sem vazar para a página', () => {
    for (const rel of ['chat/chat.scss', 'comunicacao/comunicacao.scss', 'diario-conteudo/diario-conteudo.scss', 'diario-frequencia/diario-frequencia.scss']) {
      expect(lerScss(rel)).toContain('overscroll-behavior-y: contain');
    }
  });
  it('não há efeito próprio: sem transform no viewport virtual nem listeners de gesto', () => {
    expect(lerScss('chat/chat.scss')).not.toMatch(/cdk-virtual-scroll-viewport[^{]*\{[^}]*transform/);
  });
});

describe('D-6: uso frequente abre na hora (prevalece sobre as SPEC 4, 9, 11 e 15)', () => {
  const movimento = readFileSync(join(process.cwd(), 'src', 'styles', 'movimento.scss'), 'utf8').replace(/\r/g, '');
  const chatHtml = readFileSync(join(process.cwd(), 'src', 'app', 'chat', 'chat.html'), 'utf8');
  it('o menu desliza em até 150 ms e faz fade de até 100 ms', () => {
    const m = /app-menu \{[^}]*?transition:\s*([^;]+);/.exec(globais.replace(/\r/g, ''))?.[1] ?? '';
    expect(m).toContain('transform var(--nx-dur-fast)');
    expect(m).toContain('opacity var(--nx-dur-antecipacao)');
  });
  it('os itens do menu e o painel não têm animação de entrada nem recuo', () => {
    expect(movimento).toContain('.app-layout.menu-aberto .sidebar-list > li {\n  animation: none;');
    expect(movimento).toContain('.app-layout.menu-abrindo .sidebar {\n  animation: none;');
  });
  it('a lista "Mais" abre só por fade de até 100 ms', () => {
    expect(movimento).toContain('.nx-mais-entra { animation: nx-fundo-entra var(--nx-dur-antecipacao)');
  });
  it('a bolha enviada no chat entra sem animação', () => {
    expect(chatHtml).toContain('bolha-wrap nx-entrada nx-sem-entrada');
  });
  it('nenhuma classe de uso frequente passa de 100 ms nem tem transform de entrada', () => {
    const regra = css.slice(css.indexOf('.nx-sem-entrada'));
    expect(regra).not.toMatch(/translate|scale|transform:\s*(?!none)\S/);
    expect(regra).toContain('var(--nx-dur-antecipacao)');
  });
});
