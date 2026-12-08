import { WritableSignal } from '@angular/core';
import { TurmasService } from '../api/turmas.service';
import { TurmaDTO } from '../core/api.models';

/**
 * Carrega as turmas do professor e escolhe a primeira, como as duas telas do Diário de
 * Classe (Frequência e Conteúdo) fazem ao abrir. `aoEscolher` roda com o id escolhido.
 */
export function carregarTurmasDoDiario(
  api: TurmasService,
  turmas: WritableSignal<TurmaDTO[]>,
  turmaId: WritableSignal<number | null>,
  erro: WritableSignal<string>,
  aoEscolher: () => void,
): void {
  api.listar().subscribe({
    next: (lista) => {
      turmas.set(lista);
      if (lista.length) {
        turmaId.set(lista[0].id);
        aoEscolher();
      }
    },
    error: () => erro.set('Não foi possível carregar as turmas.'),
  });
}

/** Data do registro (aaaa-mm-dd) no formato curto das telas do Diário. */
export function formatarDataDiario(iso: string): string {
  if (!iso) return '';
  return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Data de hoje (aaaa-mm-dd), valor inicial dos campos de data. */
export const hojeIso = (): string => new Date().toISOString().substring(0, 10);
