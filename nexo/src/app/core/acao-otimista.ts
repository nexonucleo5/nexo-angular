import { WritableSignal } from '@angular/core';
import { Observable } from 'rxjs';

/** Opções de {@link executarOtimista}. */
export interface OpcoesOtimista<T, R = unknown> {
  /** Estado que a tela lê (signal). */
  estado: WritableSignal<T>;
  /** Muda o estado já, antes da resposta. Recebe o estado de agora, então chamadas seguidas se compõem. */
  aplicar: (atual: T) => T;
  /** Desfaz só o que esta chamada mudou, sobre o estado de agora. Cada chamada tem o seu. */
  reverter: (atual: T) => T;
  chamada: () => Observable<R>;
  /** Texto em português para o usuário quando a chamada falha (ou função que o monta a partir do erro). */
  mensagemErro: string | ((erro: unknown) => string);
  /** Recebe a mensagem de erro (a tela mostra em `role="alert"`). */
  erro: WritableSignal<string | null>;
  aoSucesso?: (resposta: R) => void;
  aoFinalizar?: () => void;
}

/**
 * Ação reversível com resposta imediata (SPEC 6): o estado muda no mesmo quadro do toque,
 * e se o servidor recusar volta ao que era e o erro aparece. Só para ações sem efeito
 * destrutivo (publicar, despublicar, interruptores). Salvar e enviar não usam isto:
 * mostram carregando e só confirmam depois da resposta.
 *
 * O reverter de cada chamada é próprio, então duas chamadas seguidas não se atropelam:
 * a que falha desfaz só a sua parte e a outra segue valendo.
 */
export function executarOtimista<T, R = unknown>(o: OpcoesOtimista<T, R>): void {
  o.erro.set(null);
  o.estado.update(o.aplicar);
  o.chamada().subscribe({
    next: (resposta) => {
      o.aoSucesso?.(resposta);
      o.aoFinalizar?.();
    },
    error: (e: unknown) => {
      o.estado.update(o.reverter);
      o.erro.set(typeof o.mensagemErro === 'function' ? o.mensagemErro(e) : o.mensagemErro);
      o.aoFinalizar?.();
    },
  });
}
