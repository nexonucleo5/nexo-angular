import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { routes } from './app.routes';
import { AuthService, RoleCliente, Usuario } from './services/auth.service';

describe('rotas de logs', () => {
  const rota = routes.find((r) => r.path === 'logs');

  function passa(role: RoleCliente): boolean {
    const sessao = signal<Usuario | null>({ id: 1, nome: 'X', cargo: 'Cargo', foto: '', role });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { usuarioLogado: sessao } }],
    });
    return (rota?.canActivate as CanActivateFn[]).every((guard) => {
      const r = TestBed.runInInjectionContext(() =>
        guard({} as ActivatedRouteSnapshot, { url: '/logs' } as RouterStateSnapshot),
      );
      return !(r instanceof UrlTree) && r === true;
    });
  }

  it('/logs existe e só o admin passa pelos guards', () => {
    expect(rota).toBeDefined();
    expect(passa('admin')).toBe(true);
  });

  it.each(['aluno', 'professor', 'diretor'] as RoleCliente[])('%s é barrado em /logs', (role) => {
    expect(passa(role)).toBe(false);
  });

  it('/auditoria redireciona para /logs', () => {
    const antiga = routes.find((r) => r.path === 'auditoria');
    expect(antiga?.redirectTo).toBe('/logs');
    expect(antiga?.pathMatch).toBe('full');
  });
});
