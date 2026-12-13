import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { App } from '../app';
import { Confirmacao } from './confirmacao/confirmacao';
import { TransicaoVisual } from './transicao-visual';

const raiz = join(process.cwd(), 'src');
const ler = (...p: string[]) => readFileSync(join(raiz, ...p), 'utf8');
const movimento = ler('styles', 'movimento.scss').replace(/\r/g, '');

/** matchMedia mínimo: largura de desktop e, opcionalmente, movimento reduzido. */
function simularMedia(reduzido: boolean): void {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('min-width') || (reduzido && q.includes('prefers-reduced-motion')),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

describe('menu: antecipação (SPEC 7)', () => {
  function criar(reduzido: boolean): App {
    simularMedia(reduzido);
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    return TestBed.runInInjectionContext(() => new App());
  }
  const fim = (nome: string) => Object.assign(new Event('animationend'), { animationName: nome }) as AnimationEvent;

  it('abre no mesmo toque (a ação não espera o recuo) e a classe sai no fim do recuo', () => {
    const app = criar(false);
    app.fecharMenu();
    app.alternarMenu();
    expect(app.menuAberto()).toBe(true);
    expect(app.menuAbrindo()).toBe(true);
    app.aoTerminarAnimacao(fim('nx-rise'));
    expect(app.menuAbrindo()).toBe(true);
    app.aoTerminarAnimacao(fim('nx-antecipa'));
    expect(app.menuAbrindo()).toBe(false);
    expect(app.menuAberto()).toBe(true);
  });

  it('fechar tira a classe e três toques seguidos terminam abertos', () => {
    const app = criar(false);
    app.fecharMenu();
    app.alternarMenu();
    app.alternarMenu();
    expect(app.menuAbrindo()).toBe(false);
    app.alternarMenu();
    expect(app.menuAberto()).toBe(true);
    expect(app.menuAbrindo()).toBe(true);
  });

  it('com movimento reduzido abre sem a classe de recuo', () => {
    const app = criar(true);
    app.fecharMenu();
    app.alternarMenu();
    expect(app.menuAberto()).toBe(true);
    expect(app.menuAbrindo()).toBe(false);
  });

  it('o recuo usa só translate, tokens e a duração de antecipação', () => {
    const i = movimento.indexOf('@keyframes nx-antecipa {');
    const k = movimento.slice(i, movimento.indexOf('}\n}', i) + 3).replace(/\r/g, '');
    expect(k).toContain('translate: calc(var(--nx-dist-1) * -1) 0');
    expect(k).not.toMatch(/margin|width|height|left|top|box-shadow/);
    expect(movimento).toContain('animation: nx-antecipa var(--nx-dur-antecipacao) var(--nx-ease-out)');
    expect(ler('app', 'app.html')).toContain('[class.menu-abrindo]="menuAbrindo()"');
  });
});

describe('continuidade com View Transitions (SPEC 10)', () => {
  it('app.config liga withViewTransitions e a restauração de rolagem, e pula a transição com movimento reduzido', () => {
    const cfg = ler('app', 'app.config.ts');
    expect(cfg).toContain('withViewTransitions(');
    expect(cfg).toContain("scrollPositionRestoration: 'enabled'");
    expect(cfg).toContain('transition.skipTransition()');
  });

  it('o nome da transição é único: só o item marcado leva view-transition-name', () => {
    const materias = ler('app', 'materias', 'materias.html');
    expect(materias).toContain("transicao.materia() === subject.id ? 'materia-' + subject.id : null");
    const detalhe = ler('app', 'disciplina-detalhe', 'disciplina-detalhe.html');
    expect(detalhe).toContain("transicao.conteudo() === c.id ? 'conteudo-' + c.id : null");
    expect(detalhe).toContain("'conteudo-' + topico.id");
    expect(detalhe).toContain("'materia-' + id()");
  });

  it('o CSS das transições usa tokens, só vale sem movimento reduzido e a ação frequente usa --nx-dur-fast', () => {
    const i = movimento.indexOf('@media (prefers-reduced-motion: no-preference)', movimento.indexOf('SPEC 10: View Transitions'));
    const bloco = movimento.slice(i);
    expect(bloco).toContain('animation-duration: var(--nx-dur-slow)');
    expect(bloco).toContain('html.vt-rapida:not(.sem-animacoes)::view-transition-group(*)');
    expect(bloco).toContain('animation-duration: var(--nx-dur-fast)');
    expect(bloco).not.toMatch(/\d+m?s\b/);
    // a raiz não anima width e height (grupo) nem usa mix-blend-mode: a tela nova entra por opacity
    expect(bloco).toContain('::view-transition-group(root) { animation: none; }');
    expect(bloco).toContain('::view-transition-new(root) { animation-name: nx-vt-entra; mix-blend-mode: normal; }');
    expect(movimento).toMatch(/@keyframes nx-vt-entra \{ from \{ opacity: 0; \} to \{ opacity: 1; \} \}/);
  });

  describe('TransicaoVisual.executar', () => {
    const doc = document as unknown as { startViewTransition?: unknown };
    afterEach(() => {
      delete doc.startViewTransition;
      document.documentElement.classList.remove('vt-rapida', 'sem-animacoes');
    });

    it('sem suporte do navegador só troca o estado, em silêncio', () => {
      simularMedia(false);
      const t = TestBed.inject(TransicaoVisual);
      let n = 0;
      t.executar(() => n++);
      expect(n).toBe(1);
    });

    it('com movimento reduzido não abre transição', () => {
      simularMedia(true);
      let abriu = false;
      doc.startViewTransition = () => { abriu = true; return { finished: Promise.resolve() }; };
      const t = TestBed.inject(TransicaoVisual);
      let n = 0;
      t.executar(() => n++);
      expect(abriu).toBe(false);
      expect(n).toBe(1);
    });

    it('com suporte troca o estado dentro da transição e a ação frequente liga vt-rapida até o fim', async () => {
      simularMedia(false);
      let encerrar!: () => void;
      const finished = new Promise<void>((ok) => (encerrar = ok));
      doc.startViewTransition = (cb: () => void) => { cb(); return { finished }; };
      const tick = vi.spyOn(TestBed.inject(ApplicationRef), 'tick').mockImplementation(() => undefined);
      const t = TestBed.inject(TransicaoVisual);
      let n = 0;
      t.executar(() => n++, true);
      expect(n).toBe(1);
      expect(tick).toHaveBeenCalled();
      expect(document.documentElement.classList.contains('vt-rapida')).toBe(true);
      encerrar();
      await finished;
      await Promise.resolve();
      await Promise.resolve();
      expect(document.documentElement.classList.contains('vt-rapida')).toBe(false);
    });
  });
});

describe('confirmação de ação rara (SPEC 17)', () => {
  function abrir() {
    simularMedia(false);
    const botao = document.createElement('button');
    document.body.appendChild(botao);
    botao.focus();
    const f = TestBed.createComponent(Confirmacao);
    f.componentRef.setInput('titulo', 'Despublicar?');
    f.componentRef.setInput('texto', 'Sai da tela do aluno.');
    f.componentRef.setInput('rotuloConfirmar', 'Despublicar');
    f.componentRef.setInput('retornoFoco', botao);
    f.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    const el = f.nativeElement as HTMLElement;
    const confirmar = el.querySelector('.confirmar') as HTMLButtonElement;
    const cancelar = el.querySelector('.cancelar') as HTMLButtonElement;
    return { f, el, botao, confirmar, cancelar };
  }
  const tecla = (key: string, shift = false) => new KeyboardEvent('keydown', { key, shiftKey: shift, bubbles: true, cancelable: true });

  it('é um alertdialog nomeado e descrito, com o foco inicial em Cancelar', () => {
    const { el, cancelar } = abrir();
    const d = el.querySelector('[role="alertdialog"]')!;
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(el.querySelector('#' + d.getAttribute('aria-labelledby'))?.textContent).toContain('Despublicar?');
    expect(el.querySelector('#' + d.getAttribute('aria-describedby'))?.textContent).toContain('Sai da tela do aluno');
    expect(document.activeElement).toBe(cancelar);
  });

  it('cancelar, Esc e o fundo cancelam; confirmar só confirma', () => {
    const { f, el, confirmar, cancelar } = abrir();
    const cancelou = vi.fn();
    const confirmou = vi.fn();
    f.componentInstance.cancelado.subscribe(cancelou);
    f.componentInstance.confirmado.subscribe(confirmou);
    cancelar.click();
    document.dispatchEvent(tecla('Escape'));
    (el.querySelector('.confirmacao-fundo') as HTMLElement).click();
    expect(cancelou).toHaveBeenCalledTimes(3);
    expect(confirmou).not.toHaveBeenCalled();
    confirmar.click();
    expect(confirmou).toHaveBeenCalledTimes(1);
  });

  it('o foco fica preso: Tab no último volta ao primeiro e Shift+Tab no primeiro vai ao último', () => {
    const { confirmar, cancelar } = abrir();
    expect(confirmar.compareDocumentPosition(cancelar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cancelar.focus();
    const t = tecla('Tab');
    document.dispatchEvent(t);
    expect(t.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(confirmar);
    const s = tecla('Tab', true);
    document.dispatchEvent(s);
    expect(s.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(cancelar);
  });

  it('ao fechar devolve o foco ao botão que abriu', () => {
    const { f, botao } = abrir();
    expect(document.activeElement).not.toBe(botao);
    f.destroy();
    expect(document.activeElement).toBe(botao);
  });

  it('a entrada usa --nx-dur-slow e é só opacity, translate e scale', () => {
    expect(movimento).toContain('.nx-confirmacao-entra { animation: nx-entra var(--nx-dur-slow) var(--nx-ease-out) both; }');
    expect(ler('app', 'core', 'confirmacao', 'confirmacao.html')).toContain('animate.enter="nx-confirmacao-entra"');
  });
});
