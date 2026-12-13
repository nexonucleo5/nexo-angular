import { signal } from '@angular/core';
import { Observable, Subject, throwError, of } from 'rxjs';
import { executarOtimista } from './acao-otimista';

interface Item { id: number; ligado: boolean }

function montar(itens: Item[]) {
  const estado = signal<Item[]>(itens);
  const erro = signal<string | null>(null);
  const trocar = (id: number, ligado: boolean, anterior: boolean, chamada: () => Observable<unknown>) =>
    executarOtimista<Item[]>({
      estado,
      aplicar: (l) => l.map((i) => (i.id === id ? { ...i, ligado } : i)),
      reverter: (l) => l.map((i) => (i.id === id ? { ...i, ligado: anterior } : i)),
      chamada,
      mensagemErro: 'Não foi possível salvar.',
      erro,
    });
  return { estado, erro, trocar };
}

describe('executarOtimista (SPEC 6)', () => {
  it('muda o estado antes da resposta e o mantém no sucesso', () => {
    const resposta = new Subject<unknown>();
    const { estado, erro, trocar } = montar([{ id: 1, ligado: false }]);
    trocar(1, true, false, () => resposta);
    expect(estado()[0].ligado).toBe(true);
    resposta.next({});
    resposta.complete();
    expect(estado()[0].ligado).toBe(true);
    expect(erro()).toBeNull();
  });

  it('na falha volta ao valor de antes e mostra o erro em português', () => {
    const { estado, erro, trocar } = montar([{ id: 1, ligado: false }]);
    trocar(1, true, false, () => throwError(() => new Error('500')));
    expect(estado()[0].ligado).toBe(false);
    expect(erro()).toBe('Não foi possível salvar.');
  });

  it('duas chamadas seguidas: a que falha desfaz só a sua parte', () => {
    const a = new Subject<unknown>();
    const b = new Subject<unknown>();
    const { estado, trocar } = montar([{ id: 1, ligado: false }, { id: 2, ligado: false }]);
    trocar(1, true, false, () => a);
    trocar(2, true, false, () => b);
    expect(estado().map((i) => i.ligado)).toEqual([true, true]);
    a.error(new Error('falhou'));
    expect(estado().map((i) => i.ligado)).toEqual([false, true]);
    b.next({});
    expect(estado().map((i) => i.ligado)).toEqual([false, true]);
  });

  it('chama aoSucesso com a resposta e aoFinalizar nos dois caminhos', () => {
    const estado = signal(0);
    const erro = signal<string | null>(null);
    const vistos: string[] = [];
    executarOtimista<number, string>({
      estado, aplicar: (n) => n + 1, reverter: (n) => n - 1, chamada: () => of('ok'),
      mensagemErro: 'x', erro, aoSucesso: (r) => vistos.push(r), aoFinalizar: () => vistos.push('fim'),
    });
    executarOtimista<number, string>({
      estado, aplicar: (n) => n + 1, reverter: (n) => n - 1, chamada: () => throwError(() => new Error('e')),
      mensagemErro: (e) => (e as Error).message, erro, aoFinalizar: () => vistos.push('fim2'),
    });
    expect(vistos).toEqual(['ok', 'fim', 'fim2']);
    expect(estado()).toBe(1);
    expect(erro()).toBe('e');
  });
});
