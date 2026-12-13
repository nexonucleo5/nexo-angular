import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { App } from '../app';

const raiz = join(process.cwd(), 'src');
const ler = (...p: string[]) => readFileSync(join(raiz, ...p), 'utf8');
const globais = ler('styles.scss');
const movimento = ler('styles', 'movimento.scss');

/** Corpo da primeira regra cujo seletor começa por `seletor`. */
function regra(texto: string, seletor: string, contem = 'transition'): string {
  let i = -1;
  while ((i = texto.indexOf(seletor + ' {', i + 1)) >= 0) {
    const corpo = texto.slice(i, texto.indexOf('}', i));
    if (corpo.includes(contem)) return corpo;
  }
  throw new Error('regra não encontrada: ' + seletor);
}

describe('menu lateral por transform e opacity (SPEC 9)', () => {
  it('o conteúdo não anima margin-left, width nem max-width', () => {
    const transicao = regra(globais, '.main-content').match(/transition:[^;]+;/)?.[0] ?? '';
    expect(transicao).toContain('background-color');
    expect(transicao).not.toMatch(/margin|width/);
    expect(ler('app', 'app.scss')).not.toMatch(/transition:[^;]*(margin|width)/);
  });

  it('a barra anima transform e opacity com token de duração, nos dois sentidos', () => {
    const fechada = regra(globais, 'app-menu');
    expect(fechada).toMatch(/transition:[^;]*transform var\(--nx-dur-fast\)[^;]*opacity var\(--nx-dur-antecipacao\)/);
    expect(fechada).toContain('opacity: 0');
    expect(regra(globais, '.app-layout.menu-aberto app-menu', 'opacity')).toContain('opacity: 1');
  });

  it('nenhum transition de estilo global ou de componente anima box-shadow', () => {
    expect(movimento).not.toMatch(/transition:[^;]*box-shadow/);
    expect(globais).not.toMatch(/transition:[^;]*box-shadow/);
  });
});

describe('entradas e saídas (SPEC 9, Requirement 11)', () => {
  const casos: [string, string][] = [
    ['chat/chat.html', 'apagar-janela'],
    ['avaliacoes/avaliacoes.html', 'detalhe-overlay'],
    ['inscricoes/inscricoes.html', 'detalhe-overlay'],
    ['gestao-evasao/gestao-evasao.html', 'detalhe-overlay'],
    ['aviso-versao/aviso-versao.html', 'aviso-versao'],
    ['menu-usuario/menu-usuario.html', 'dropdown-panel'],
    ['catalogo/catalogo.html', 'text-success'],
  ];
  it.each(casos)('%s: o elemento %s entra e sai por animate.enter e animate.leave', (arquivo, classe) => {
    const html = ler('app', ...arquivo.split('/'));
    const alvo = html.split('\n').find((l) => l.includes(classe) && l.includes('animate.leave'));
    expect(alvo).toBeDefined();
    expect(alvo).toContain('animate.enter');
  });

  it('as animações de entrada e saída usam só opacity, translate e scale, com token', () => {
    const corpo = movimento.slice(movimento.indexOf('@keyframes nx-entra'), movimento.indexOf('.nx-detalhe-entra'));
    expect(corpo).not.toMatch(/(width|height|margin|padding|top|left|box-shadow)\s*:/);
    expect(corpo).toContain('animation: nx-sai var(--nx-dur-base)');
    expect(movimento).toContain('animation: nx-curva var(--nx-dur-slow)');
  });
});

describe('camada de sombra (SPEC 16)', () => {
  it('a sombra da camada só muda de opacity; o box-shadow fica estático no pseudo-elemento', () => {
    const i = movimento.indexOf("SPEC 16: profundidade");
    const camada = movimento.slice(i);
    expect(camada).toMatch(/::after \{[^}]*opacity: 0;[^}]*transition: opacity var\(--nx-dur-base\)/);
    expect(camada).toMatch(/translate: 0 calc\(var\(--nx-dist-1\) \* -1\)/);
    expect(camada).not.toMatch(/transition:[^;]*box-shadow/);
  });

  it('o token de sombra do mobile continua estático em nexo-tokens.scss', () => {
    expect(ler('styles', 'nexo-tokens.scss')).toContain('box-shadow: var(--nx-shadow-mobile) !important');
  });
});

describe('menu: alternar três vezes termina no estado do último toque', () => {
  it('abre, fecha e abre sem estado preso', () => {
    // jsdom não tem matchMedia: a largura de desktop (barra ao lado do conteúdo) basta ao teste.
    window.matchMedia = ((q: string) => ({ matches: q.includes('min-width'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const app = TestBed.runInInjectionContext(() => new App());
    const inicial = app.menuAberto();
    app.alternarMenu();
    app.alternarMenu();
    app.alternarMenu();
    expect(app.menuAberto()).toBe(!inicial);
  });
});
