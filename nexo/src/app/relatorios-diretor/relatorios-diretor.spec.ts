import { corMarcaComOpacidade } from './relatorios-diretor';

describe('corMarcaComOpacidade', () => {
  afterEach(() => document.documentElement.style.removeProperty('--nx-brand'));

  it('usa --nx-brand com a opacidade pedida', () => {
    document.documentElement.style.setProperty('--nx-brand', '#A78BFA');
    expect(corMarcaComOpacidade(0.55)).toBe('rgba(167,139,250,0.55)');
  });

  it('usa a reserva #6D28D9 quando a variável não existe', () => {
    expect(corMarcaComOpacidade(0.55)).toBe('rgba(109,40,217,0.55)');
  });
});