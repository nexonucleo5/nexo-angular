import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RoleCliente } from '../services/auth.service';
import { Menu } from './menu';
import { ITENS_DO_MENU, MENU_AGRUPADO } from './menu-itens';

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
  async function montar(perfil: RoleCliente) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Menu);
    fixture.componentRef.setInput('perfil', perfil);
    await fixture.whenStable();
    return fixture;
  }
  const rotulos = (el: HTMLElement) =>
    [...el.querySelectorAll<HTMLAnchorElement>('a.sidebar-link')].map((a) => a.querySelector('span')?.textContent?.trim());
  it.each(['aluno', 'admin'] as RoleCliente[])('%s: um link por item, na ordem, sem "Mais", com data-perfil', async (perfil) => {
    const el: HTMLElement = (await montar(perfil)).nativeElement;
    expect(rotulos(el)).toEqual(ITENS_DO_MENU[perfil].map((i) => i.rotulo));
    expect(el.querySelector('.sidebar-mais')).toBeNull();
    expect(el.getAttribute('data-perfil')).toBe(perfil);
  });
  it.each(['professor', 'diretor'] as RoleCliente[])('%s: 6 principais e o resto só aparece em "Mais"', async (perfil) => {
    const fixture = await montar(perfil);
    const el: HTMLElement = fixture.nativeElement;
    const g = MENU_AGRUPADO[perfil];
    expect(rotulos(el)).toEqual(g.principais.map((i) => i.rotulo));
    const mais = el.querySelector<HTMLButtonElement>('button.sidebar-mais')!;
    expect(mais.tagName).toBe('BUTTON');
    expect(mais.getAttribute('aria-expanded')).toBe('false');
    expect(mais.getAttribute('aria-controls')).toBe('menu-mais');
    mais.click();
    await fixture.whenStable();
    expect(mais.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('#menu-mais')).not.toBeNull();
    const hrefs = [...el.querySelectorAll<HTMLAnchorElement>('a.sidebar-link')].map((a) => a.getAttribute('href')).sort();
    expect(hrefs).toEqual(ITENS_DO_MENU[perfil].map((i) => i.rota).sort());
    mais.click();
    await fixture.whenStable();
    expect(mais.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('#menu-mais')).toBeNull();
  });
  it('"Mais" é um botão nativo (alcançável e acionável pelo teclado)', async () => {
    const el: HTMLElement = (await montar('diretor')).nativeElement;
    const mais = el.querySelector<HTMLButtonElement>('button.sidebar-mais')!;
    expect(mais.type).toBe('button');
    expect(mais.tabIndex).toBe(0);
  });
  it('abre o "Mais" sozinho quando a tela atual é um item dele', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
    await TestBed.inject(Router).navigateByUrl('/relatorios');
    const fixture = TestBed.createComponent(Menu);
    fixture.componentRef.setInput('perfil', 'diretor');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('button.sidebar-mais').getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('a[aria-current="page"]')).not.toBeNull();
  });
});
