export interface EstadoIncremental<T> {
  visiveis: readonly T[];
  temMais: boolean;
}

export const TAMANHO_LOTE = 20;

/** Devolve os primeiros `lotesExibidos` lotes da lista e se ainda há itens a mostrar. */
export function fatiar<T>(
  itens: readonly T[],
  lotesExibidos: number,
  tamanhoLote = TAMANHO_LOTE,
): EstadoIncremental<T> {
  const limite = Math.max(1, Math.floor(lotesExibidos)) * tamanhoLote;
  return { visiveis: itens.slice(0, limite), temMais: itens.length > limite };
}
