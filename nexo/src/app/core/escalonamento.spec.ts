import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const raiz = join(process.cwd(), 'src');
const ler = (...p: string[]) => readFileSync(join(raiz, ...p), 'utf8');
const movimento = ler('styles', 'movimento.scss');
const tokens = ler('styles', 'nexo-tokens.scss');

/** Corpo do primeiro bloco `seletor {` ou `@keyframes nome {`. */
function bloco(texto: string, inicio: string): string {
  const i = texto.indexOf(inicio);
  if (i < 0) throw new Error('bloco não encontrado: ' + inicio);
  let nivel = 0;
  for (let j = texto.indexOf('{', i); j < texto.length; j++) {
    if (texto[j] === '{') nivel++;
    if (texto[j] === '}' && --nivel === 0) return texto.slice(i, j + 1);
  }
  throw new Error('bloco sem fim: ' + inicio);
}

describe('escalonamento de listas (SPEC 4)', () => {
  it('o atraso vem de --i e do token, e o limite é de 250 ms', () => {
    expect(tokens).toMatch(/--nx-atraso-limite:\s*250ms/);
    const regra = bloco(movimento, '.nx-entrada {');
    expect(regra).toContain('min(calc(var(--i, 0) * var(--nx-atraso-item)), var(--nx-atraso-limite))');
    expect(regra).toContain('var(--nx-dur-base)');
    expect(regra).toContain('backwards');
  });

  it('os keyframes de entrada usam só opacity e translate', () => {
    const k = bloco(movimento, '@keyframes nx-entrada');
    expect(k).toContain('opacity');
    expect(k).toContain('translate');
    expect(k).not.toMatch(/margin|width|height|top|left|box-shadow/);
  });

  it('as colunas da grade usam --i com o mesmo limite (sem 70 ms literais)', () => {
    const col = bloco(tokens, `.main-content .row > [class*='col'] {`);
    expect(col).toContain('animation-delay: min(calc(var(--i, 0) * var(--nx-atraso-item)), var(--nx-atraso-limite))');
    expect(tokens).toContain('--i: #{$i - 1};');
  });

  it('as listas passam o índice por [style.--i] e usam a classe de entrada', () => {
    for (const [arq, trecho] of [
      [['app', 'catalogo', 'catalogo.html'], 'conteudo-row nx-entrada'],
      [['app', 'meus-conteudos', 'meus-conteudos.html'], 'student-row-card nx-entrada'],
      [['app', 'alertas', 'alertas.html'], 'alert-card nx-entrada'],
      [['app', 'inscricoes', 'inscricoes.html'], 'student-row-card nx-entrada'],
      [['app', 'chat', 'chat.html'], 'bolha-wrap nx-entrada'],
    ] as [string[], string][]) {
      expect(ler(...arq)).toContain(trecho);
    }
    for (const arq of [['app', 'catalogo', 'catalogo.html'], ['app', 'meus-conteudos', 'meus-conteudos.html'], ['app', 'alertas', 'alertas.html'], ['app', 'materias', 'materias.html'], ['app', 'disciplina-detalhe', 'disciplina-detalhe.html'], ['app', 'menu', 'menu.html']]) {
      expect(ler(...arq)).toContain('[style.--i]');
    }
  });

  it('as mensagens do chat não recebem --i (a nova não espera atraso) e os contatos virtualizados não animam', () => {
    const chat = ler('app', 'chat', 'chat.html');
    expect(chat).not.toContain('[style.--i]');
    expect(chat).not.toMatch(/contato-linha[^>]*nx-entrada/);
  });
});

describe('movimento em curva (SPEC 11) e ação secundária (SPEC 15)', () => {
  it('nx-curva move em dois eixos com escala pequena, sem propriedade de layout', () => {
    const k = bloco(movimento, '@keyframes nx-curva');
    expect(k).toMatch(/translate:\s*calc\(var\(--nx-dist-3\) \* -1\) var\(--nx-dist-2\)/);
    expect(k).toContain('scale: 0.96');
    expect(k).not.toMatch(/margin|width|height|top|left|box-shadow/);
  });

  it('o painel de detalhe entra em curva por token', () => {
    expect(bloco(movimento, '.nx-detalhe-entra {')).toContain('nx-curva var(--nx-dur-slow) var(--nx-ease-out)');
  });

  it('o atraso secundário (50 a 80 ms) segue no token; no menu a sequência foi retirada pela D-6', () => {
    const regra = bloco(movimento, '.app-layout.menu-aberto .sidebar-list > li {');
    expect(regra).toContain('animation: none');
    expect(Number(/--nx-atraso-secundario:\s*(\d+)ms/.exec(tokens)?.[1])).toBeGreaterThanOrEqual(50);
    expect(Number(/--nx-atraso-secundario:\s*(\d+)ms/.exec(tokens)?.[1])).toBeLessThanOrEqual(80);
  });

  it('o ícone do selo segue a escala do selo depois dela, só com scale', () => {
    const regra = bloco(movimento, '.nx-exagero > .nx-elastico {');
    expect(regra).toContain('var(--nx-atraso-secundario)');
    const k = bloco(movimento, '@keyframes nx-segue');
    expect(k).toContain('scale');
    expect(k).not.toContain('transform');
  });
});
