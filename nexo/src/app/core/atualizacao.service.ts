import { Injectable, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/** Intervalo mínimo entre duas verificações de versão. */
export const INTERVALO_VERIFICACAO_MS = 10 * 60 * 1000;

/**
 * Avisa quando há versão nova do app e a aplica. Sem service worker (desenvolvimento,
 * navegador sem suporte) não faz nada.
 */
@Injectable({ providedIn: 'root' })
export class ServicoDeAtualizacaoService {
  private readonly sw = inject(SwUpdate, { optional: true });
  private readonly _novaVersao = signal(false);
  private readonly _falha = signal(false);
  private iniciado = false;
  private ultimaVerificacao = 0;

  readonly novaVersao = this._novaVersao.asReadonly();
  readonly falha = this._falha.asReadonly();

  /** Assina os eventos de versão e agenda a verificação (início e volta ao primeiro plano). */
  iniciar(): void {
    const sw = this.sw;
    if (this.iniciado || !sw?.isEnabled) return;
    this.iniciado = true;
    sw.versionUpdates.subscribe((evento) => {
      if (evento.type === 'VERSION_READY') this._novaVersao.set(true);
      else if (evento.type === 'VERSION_INSTALLATION_FAILED') this._falha.set(true);
    });
    sw.unrecoverable.subscribe(() => this._falha.set(true));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.verificar();
    });
    this.verificar();
  }

  /** `checkForUpdate()` no máximo uma vez a cada 10 minutos. */
  verificar(agora = Date.now()): void {
    if (!this.sw?.isEnabled || agora - this.ultimaVerificacao < INTERVALO_VERIFICACAO_MS) return;
    this.ultimaVerificacao = agora;
    this.sw.checkForUpdate().then(
      (achou) => {
        if (achou) this._novaVersao.set(true);
      },
      () => undefined, // sem rede: tenta de novo na próxima janela
    );
  }

  async atualizarAgora(): Promise<void> {
    try {
      await this.sw?.activateUpdate();
      document.location.reload();
    } catch (erro) {
      console.error('Não foi possível ativar a nova versão.', erro);
      this._falha.set(true);
    }
  }

  recarregar(): void {
    document.location.reload();
  }
}
