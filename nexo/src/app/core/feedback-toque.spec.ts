import { instalarFeedbackDeToque } from './feedback-toque';

describe('feedback de toque (SPEC 6)', () => {
  let remover: () => void;
  let botao: HTMLButtonElement;

  beforeEach(() => {
    document.body.innerHTML = '<button id="b"><span id="dentro">ok</span></button><button id="d" disabled>x</button><p id="p">texto</p>';
    botao = document.getElementById('b') as HTMLButtonElement;
    remover = instalarFeedbackDeToque(document);
  });
  afterEach(() => {
    remover();
    document.body.innerHTML = '';
  });

  const evento = (tipo: string, alvo: Element, pointerType = 'touch') => {
    const e = new Event(tipo, { bubbles: true });
    Object.defineProperty(e, 'pointerType', { value: pointerType });
    alvo.dispatchEvent(e);
  };

  it('liga data-pressionado no pointerdown de toque, também por um filho do botão', () => {
    evento('pointerdown', document.getElementById('dentro')!);
    expect(botao.hasAttribute('data-pressionado')).toBe(true);
  });

  it('mantém o atributo por pelo menos 90 ms e depois solta', async () => {
    evento('pointerdown', botao);
    evento('pointerup', botao);
    expect(botao.hasAttribute('data-pressionado')).toBe(true);
    await new Promise((r) => setTimeout(r, 140));
    expect(botao.hasAttribute('data-pressionado')).toBe(false);
  });

  it('solta ao cancelar, ignora mouse, botão desabilitado e texto', async () => {
    evento('pointerdown', botao, 'mouse');
    expect(botao.hasAttribute('data-pressionado')).toBe(false);
    evento('pointerdown', document.getElementById('d')!);
    evento('pointerdown', document.getElementById('p')!);
    expect(document.querySelector('[data-pressionado]')).toBeNull();
    evento('pointerdown', botao);
    evento('pointercancel', botao);
    await new Promise((r) => setTimeout(r, 140));
    expect(botao.hasAttribute('data-pressionado')).toBe(false);
  });
});
