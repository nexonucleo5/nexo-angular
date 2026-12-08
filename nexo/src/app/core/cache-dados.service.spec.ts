import { TestBed } from '@angular/core/testing';
import { CacheDadosService } from './cache-dados.service';

describe('CacheDadosService', () => {
  const original = (globalThis as { caches?: unknown }).caches;
  let existentes: string[];
  let apagados: string[];
  let cachesApagados: string[];

  function simular(sobre: Partial<{ keys: () => Promise<string[]> }> = {}) {
    (globalThis as { caches?: unknown }).caches = {
      keys: sobre.keys ?? (async () => existentes),
      delete: async (n: string) => (cachesApagados.push(n), true),
      open: async (n: string) => ({
        keys: async () => [n + '#1', n + '#2'],
        delete: async (req: string) => (apagados.push(req), true),
      }),
    };
  }

  beforeEach(() => {
    existentes = [
      'ngsw:/:db:control',
      'ngsw:/:abc:assets:app:cache',
      'ngsw:/:abc:data:api-conteudo-materia:cache',
      'ngsw:/:abc:data:api-conteudo-materia:lru',
      'ngsw:/:abc:data:api-conteudo-materia:age',
    ];
    apagados = [];
    cachesApagados = [];
  });
  afterEach(() => {
    (globalThis as { caches?: unknown }).caches = original;
    vi.restoreAllMocks();
  });

  it('esvazia só os caches com :data:, sem apagar o cache que o service worker mantém aberto', async () => {
    simular();
    expect(await TestBed.inject(CacheDadosService).limparDados()).toBe(true);
    const dados = existentes.filter((n) => n.includes(':data:'));
    expect(apagados.sort()).toEqual(dados.flatMap((n) => [n + '#1', n + '#2']).sort());
    expect(cachesApagados).toEqual([]);
  });

  it('não lança quando a Cache API falha: registra o erro e devolve false', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    simular({ keys: async () => { throw new Error('falhou'); } });
    expect(await TestBed.inject(CacheDadosService).limparDados()).toBe(false);
    expect(erro).toHaveBeenCalled();
  });

  it('tolera a ausência de caches', async () => {
    (globalThis as { caches?: unknown }).caches = undefined;
    expect(await TestBed.inject(CacheDadosService).limparDados()).toBe(true);
  });
});
