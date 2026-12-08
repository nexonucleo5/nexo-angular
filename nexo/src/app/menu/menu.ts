import { Component, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { RoleCliente } from '../services/auth.service';
import { ITENS_DO_MENU } from './menu-itens';

/** Barra lateral única: o Perfil escolhe a lista de itens em menu-itens.ts. */
@Component({
  selector: 'app-menu',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  host: { '[attr.data-perfil]': 'perfil()' },
})
export class Menu {
  readonly perfil = input.required<RoleCliente>();
  readonly itens = computed(() => ITENS_DO_MENU[this.perfil()]);
}