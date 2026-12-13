import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../app.routes';
import { ROTAS_INDEXAVEIS } from '../core/seo/seo.config';
import { SeoService } from '../core/seo/seo.service';
import { Login } from '../login/login';
import { AuthService } from '../services/auth.service';

function montar(usuario: unknown) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: AuthService, useValue: { usuarioLogado: signal(usuario), login: () => null, restaurarSessao: () => Promise.resolve() } },
    ],
  });
  TestBed.inject(SeoService).iniciar();
  return TestBed.inject(Router);
}

const metas = (nome: string) => document.head.querySelectorAll(`meta[name="${nome}"]`);

describe('SEO: navegação aplica metas e Pagina_404', () => {
  afterEach(() => {
    document.head.querySelectorAll('link[rel="canonical"]').forEach((l) => l.remove());
  });

  it('rota desconhecida sem sessão: 404 noindex, título próprio e link para /login', async () => {
    const router = montar(null);
    await router.navigateByUrl('/rota-que-nao-existe');
    expect(TestBed.inject(Location).path()).toBe('/rota-que-nao-existe');
    expect(document.title).toBe('Página não encontrada | Nexo');
    expect(document.head.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex, nofollow');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('Pagina_404 sem sessão tem h1 e leva a /login; com sessão leva ao painel do perfil', async () => {
    for (const [usuario, destino] of [
      [null, '/login'],
      [{ role: 'professor', precisaTrocarSenha: false }, '/professor-dashboard'],
    ] as const) {
      TestBed.resetTestingModule();
      const router = montar(usuario);
      const { NaoEncontrada } = await import('./nao-encontrada');
      const f = TestBed.createComponent(NaoEncontrada);
      await router.navigateByUrl('/x');
      f.detectChanges();
      const el: HTMLElement = f.nativeElement;
      expect(el.querySelectorAll('h1').length).toBe(1);
      expect(el.querySelector('h1')!.textContent).toBe('Página não encontrada');
      expect(el.querySelector('a')!.getAttribute('href')).toBe(destino);
    }
  });

  // Feature: nexo-seo-publico, Property 3: Navegação não duplica tags
  it('Property 3: sequência de navegações não duplica title, robots, description nem canonical', async () => {
    const router = montar(null);
    const caminhos = ['/login', '/esqueci-senha', '/abc', '/login', '/redefinir-senha', '/esqueci-senha', '/login?x=1', '/zzz'];
    const esperadoIndexavel: Record<string, boolean> = { '/login': true, '/esqueci-senha': true, '/login?x=1': true };
    for (const c of caminhos) {
      await router.navigateByUrl(c);
      expect(document.head.querySelectorAll('title').length).toBe(1);
      expect(metas('robots').length).toBe(1);
      expect(metas('description').length).toBe(1);
      const canon = document.head.querySelectorAll('link[rel="canonical"]');
      const indexavel = esperadoIndexavel[c] ?? false;
      expect(canon.length).toBe(indexavel ? 1 : 0);
      expect(metas('robots')[0].getAttribute('content')).toBe(indexavel ? 'index, follow' : 'noindex, nofollow');
      if (indexavel) {
        expect(canon[0].getAttribute('href')).toBe('https://www.nexo-gestao-escolar.com.br' + c.split('?')[0]);
      }
    }
  });

  it('as rotas indexáveis existem em app.routes e nenhuma cai na 404', async () => {
    const router = montar(null);
    for (const caminho of ROTAS_INDEXAVEIS) {
      await router.navigateByUrl(caminho);
      expect(document.title).not.toBe('Página não encontrada | Nexo');
      expect(router.url).toBe(caminho);
    }
  });
});

describe('Login: um h1 por modo e links entre as páginas públicas', () => {
  for (const [modo, h1, link] of [
    [undefined, 'Entrar', '/esqueci-senha'],
    ['esqueci', 'Esqueci minha senha', '/login'],
    ['redefinir', 'Nova senha', '/esqueci-senha'],
  ] as const) {
    it(`modo ${modo ?? 'login'}: exatamente um h1 e link para ${link}`, async () => {
      TestBed.configureTestingModule({
        imports: [Login],
        providers: [
          provideRouter([]),
          { provide: AuthService, useValue: { login: () => null, usuarioLogado: () => null } },
          { provide: (await import('@angular/router')).ActivatedRoute, useValue: { snapshot: { data: { modo }, queryParamMap: { get: () => null } } } },
        ],
      });
      const f = TestBed.createComponent(Login);
      f.detectChanges();
      const el: HTMLElement = f.nativeElement;
      const h1s = el.querySelectorAll('h1');
      expect(h1s.length).toBe(1);
      expect(h1s[0].textContent!.trim()).toBe(h1);
      expect(el.querySelectorAll('h3,h4,h5,h6').length).toBe(0);
      expect(el.querySelector(`a[href="${link}"]`)).not.toBeNull();
      const img = el.querySelector('img')!;
      expect(img.getAttribute('alt')).toBeTruthy();
      expect(img.getAttribute('width')).toBeTruthy();
      expect(img.getAttribute('height')).toBeTruthy();
    });
  }
});
