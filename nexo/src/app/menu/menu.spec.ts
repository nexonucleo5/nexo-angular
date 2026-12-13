import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RoleCliente } from '../services/auth.service';
import { Menu } from './menu';
import { ITENS_DO_MENU } from './menu-itens';

describe('Menu: item atual (SPEC 12)', () => {
  it('só o link da rota ativa recebe aria-current="page"', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(ITENS_DO_MENU['aluno'][1].rota);
    const fixture = TestBed.createComponent(Menu);
    fixture.componentRef.setInput('perfil', 'aluno');
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const atuais = el.querySelectorAll('a[aria-current]');
    expect(atuais.length).toBe(1);
    expect(atuais[0].getAttribute('aria-current')).toBe('page');
    expect(atuais[0].classList.contains('nx-destaque')).toBe(true);
  });
});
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