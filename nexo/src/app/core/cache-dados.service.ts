import { Injectable } from '@angular/core';

/**
 * Apaga os caches de dados do service worker (grupos `dataGroups` do ngsw, cujos nomes
 * têm `:data:`), mantendo os de arquivos do app. O service worker não distingue usuários,
 * então este é o ponto único que impede dado de uma sessão aparecer em outra: logout,
 * falha de renovação e troca de usuário passam por aqui.
 */
@Injectable({ providedIn: 'root' })
export class CacheDadosService {
  /**
   * Esvazia os caches de dados. Nunca lança: erro vira log e retorno `false`.
   *
   * <p>Apaga as entradas, não o cache: o service worker mantém aberto o objeto de cada
   * cache de dados, e um `caches.delete` o deixaria gravando num cache solto, invisível e
   * perdido, até ele reiniciar (medido: depois do primeiro login nada mais entrava no cache).
   */
  async limparDados(): Promise<boolean> {
    // Sem a Cache API (navegador antigo, contexto inseguro, testes) não há nada a apagar.
    if (typeof caches === 'undefined') return true;
    try {
      const nomes = (await caches.keys()).filter((n) => n.includes(':data:'));
      await Promise.all(
        nomes.map(async (n) => {
          const cache = await caches.open(n);
          await Promise.all((await cache.keys()).map((req) => cache.delete(req)));
        }),
      );
      return true;
    } catch (erro) {
      console.error('Não foi possível limpar o cache de dados do service worker.', erro);
      return false;
    }
  }

  /** Recarga completa, para descartar cache e estado em memória quando a limpeza falha. */
  recarregarPagina(): void {
    location.reload();
  }
}
