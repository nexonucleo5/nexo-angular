import { fatiar, TAMANHO_LOTE } from './paginacao-incremental';

const lista = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('fatiar', () => {
  it('lista vazia não tem itens nem "mais"', () => {
    expect(fatiar([], 1)).toEqual({ visiveis: [], temMais: false });
  });
  it('lista menor que o lote mostra tudo', () => {
    const r = fatiar(lista(5), 1);
    expect(r.visiveis.length).toBe(5);
    expect(r.temMais).toBe(false);
  });
  it('um lote exato oculta o "Carregar mais"', () => {
    const r = fatiar(lista(TAMANHO_LOTE), 1);
    expect(r.visiveis.length).toBe(TAMANHO_LOTE);
    expect(r.temMais).toBe(false);
  });
  it('vários lotes acrescentam sem repetir', () => {
    const itens = lista(45);
    const a = fatiar(itens, 1);
    const b = fatiar(itens, 2);
    const c = fatiar(itens, 3);
    expect([a.visiveis.length, b.visiveis.length, c.visiveis.length]).toEqual([20, 40, 45]);
    expect([a.temMais, b.temMais, c.temMais]).toEqual([true, true, false]);
    expect(new Set(c.visiveis).size).toBe(45);
    expect(b.visiveis.slice(0, 20)).toEqual(a.visiveis);
  });
  it('lotes inválidos caem para o primeiro', () => {
    expect(fatiar(lista(30), 0).visiveis.length).toBe(20);
  });
});
