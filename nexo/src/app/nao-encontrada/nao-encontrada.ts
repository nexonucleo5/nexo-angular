import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { destinoInicial } from '../core/destino-inicial';
import { AuthService } from '../services/auth.service';

/** Substitui o redirecionamento da rota `**`. O noindex vem de ROTAS_SEO['nao-encontrada']. */
@Component({
  selector: 'app-nao-encontrada',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="nao-encontrada">
      <h1>Página não encontrada</h1>
      <p>O endereço que você abriu não existe ou foi movido.</p>
      <a class="nao-encontrada__link" [routerLink]="destino()">{{ rotulo() }}</a>
    </main>
  `,
  styles: `
    .nao-encontrada { box-sizing: border-box; max-width: 100%; min-height: 60vh; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 12px; padding: 24px 16px; text-align: center;
      color: var(--text-main); }
    h1 { font-size: 1.6rem; margin: 0; overflow-wrap: anywhere; }
    p { margin: 0; color: var(--text-muted); }
    .nao-encontrada__link { display: inline-flex; align-items: center; min-height: 44px; padding: 0 8px;
      font-weight: 600; color: var(--nx-brand, #6D28D9); text-decoration: underline; }
    .nao-encontrada__link:focus-visible { outline: 3px solid var(--nx-brand, #6D28D9); outline-offset: 2px; }
  `,
})
export class NaoEncontrada {
  private readonly auth = inject(AuthService);
  private readonly usuario = computed(() => this.auth.usuarioLogado());
  protected readonly destino = computed(() => {
    const u = this.usuario();
    return u ? destinoInicial(u) : '/login';
  });
  protected readonly rotulo = computed(() => (this.usuario() ? 'Ir para o meu painel' : 'Ir para o login'));
}
