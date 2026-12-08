import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RoleCliente } from '../services/auth.service';
import { Menu } from './menu';
import { ITENS_DO_MENU } from './menu-itens';

describe('Menu', () => {
  it.each(['aluno', 'professor', 'diretor', 'admin'] as RoleCliente[])(
    '%s: um link por item, na ordem, com data-perfil',
    async (perfil) => {
      TestBed.configureTestingModule({ providers: [provideRouter([])] });
      const fixture = TestBed.createComponent(Menu);
      fixture.componentRef.setInput('perfil', perfil);
      await fixture.whenStable();
      const el: HTMLElement = fixture.nativeElement;
      const links = [...el.querySelectorAll<HTMLAnchorElement>('a.sidebar-link')];
      expect(links.map((a) => a.querySelector('span')?.textContent?.trim())).toEqual(
        ITENS_DO_MENU[perfil].map((i) => i.rotulo),
      );
      expect(links.map((a) => a.getAttribute('href'))).toEqual(ITENS_DO_MENU[perfil].map((i) => i.rota));
      expect(el.getAttribute('data-perfil')).toBe(perfil);
    },
  );
});