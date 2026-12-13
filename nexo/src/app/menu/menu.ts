import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { RoleCliente } from '../services/auth.service';
import { MENU_AGRUPADO } from './menu-itens';
/**
 * Barra lateral única: o Perfil escolhe a lista de itens em menu-itens.ts. Perfis com mais de
 * 7 itens mostram 6 e guardam o resto sob "Mais" (Lei de Hick), sem remover nenhum.
 */
@Component({
  selector: 'app-menu',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  host: { '[attr.data-perfil]': 'perfil()' },
})
export class Menu {
  private readonly router = inject(Router);
  readonly perfil = input.required<RoleCliente>();
  readonly grupos = computed(() => MENU_AGRUPADO[this.perfil()]);
  /** "Mais" aberto. Abre sozinho quando a tela atual é um dos itens dele. */
  readonly maisAberto = signal(false);
  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );
  private readonly maisAtivo = computed(() => {
    const caminho = this.url().split(/[?#]/)[0];
    return this.grupos().mais.some((i) => caminho === i.rota || caminho.startsWith(i.rota + '/'));
  });
  constructor() {
    effect(() => {
      if (this.maisAtivo()) this.maisAberto.set(true);
    });
  }
  alternarMais(): void {
    this.maisAberto.update((v) => !v);
  }
}
