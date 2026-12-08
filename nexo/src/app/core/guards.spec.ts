import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { authGuard, perfilOuRedireciona, roleGuard, visitanteGuard } from './guards';
import { routes } from '../app.routes';
import { AuthService, RoleCliente, Usuario } from '../services/auth.service';

/** Os guards ignoram os dois argumentos; passar stubs vazios basta. */
const ROTA = {} as ActivatedRouteSnapshot;
const ESTADO = {} as RouterStateSnapshot;

function usuarioCom(role: RoleCliente): Usuario {
  return { id: 1, nome: 'Ana', cargo: 'Aluno', foto: '', role };
}

describe('guards de rota', () => {
  let sessao: ReturnType<typeof signal<Usuario | null>>;

  beforeEach(() => {
    sessao = signal<Usuario | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuarioLogado: sessao } },
      ],
    });
  });

  function rodar(guard: ReturnType<typeof roleGuard> | typeof authGuard | typeof visitanteGuard) {
    return TestBed.runInInjectionContext(() => guard(ROTA, ESTADO));
  }

  function destinoDe(resultado: unknown): string {
    expect(resultado).toBeInstanceOf(UrlTree);
    return (resultado as UrlTree).toString();
  }

  describe('authGuard', () => {
    it('manda para o login quando não há sessão', () => {
      expect(destinoDe(rodar(authGuard))).toBe('/login');
    });

    it('libera quando há sessão', () => {
      sessao.set(usuarioCom('aluno'));

      expect(rodar(authGuard)).toBe(true);
    });
  });

  describe('roleGuard', () => {
    it('manda para o login quando não há sessão', () => {
      expect(destinoDe(rodar(roleGuard('diretor')))).toBe('/login');
    });

    it('libera quando a role está entre as permitidas', () => {
      sessao.set(usuarioCom('professor'));

      expect(rodar(roleGuard('professor'))).toBe(true);
    });

    it('libera quando a rota aceita várias roles', () => {
      sessao.set(usuarioCom('aluno'));

      expect(rodar(roleGuard('diretor', 'professor', 'aluno'))).toBe(true);
    });

    it('manda para o dashboard quando a role não está entre as permitidas', () => {
      sessao.set(usuarioCom('aluno'));

      expect(destinoDe(rodar(roleGuard('diretor')))).toBe('/dashboards');
    });

    it('não libera nada quando a lista de roles é vazia', () => {
      // O guard morto que existia em services/ liberava qualquer autenticado
      // nesse caso. Este teste fixa o comportamento oposto: sem role na lista,
      // ninguém passa.
      sessao.set(usuarioCom('diretor'));

      expect(destinoDe(rodar(roleGuard()))).toBe('/diretor-dashboards');
    });
  });


  describe('authGuard com senha provisória', () => {
    function rodarEm(url: string) {
      return TestBed.runInInjectionContext(() =>
        authGuard(ROTA, { url } as RouterStateSnapshot),
      );
    }

    beforeEach(() => sessao.set({ ...usuarioCom('aluno'), precisaTrocarSenha: true }));

    it('prende o usuário na troca de senha', () => {
      expect(destinoDe(rodarEm('/dashboards'))).toBe('/trocar-senha');
      expect(destinoDe(rodarEm('/materias'))).toBe('/trocar-senha');
    });

    it('libera a própria tela de troca', () => {
      expect(rodarEm('/trocar-senha')).toBe(true);
    });

    it('solta o usuário depois da troca', () => {
      sessao.set({ ...usuarioCom('aluno'), precisaTrocarSenha: false });

      expect(rodarEm('/dashboards')).toBe(true);
    });

    it('o visitanteGuard manda para a troca, não para o painel', () => {
      expect(destinoDe(rodar(visitanteGuard))).toBe('/trocar-senha');
    });
  });

  describe('visitanteGuard', () => {
    it('libera a tela de login para quem não tem sessão', () => {
      expect(rodar(visitanteGuard)).toBe(true);
    });

    it('desvia para o painel quem já está logado', () => {
      // Trava o bug em que /login era desenhado dentro do sistema: a raiz
      // redireciona para /login, então recarregar em "/" com sessão ativa levava
      // ao formulário de login com barra lateral e nome do usuário na tela.
      sessao.set(usuarioCom('aluno'));

      expect(destinoDe(rodar(visitanteGuard))).toBe('/dashboards');
    });
  });

  it('o guard lê a sessão a cada chamada, não no momento em que é criado', () => {
    const guard = roleGuard('diretor');
    sessao.set(usuarioCom('aluno'));
    expect(destinoDe(rodar(guard))).toBe('/dashboards');

    sessao.set(usuarioCom('diretor'));
    expect(rodar(guard)).toBe(true);
  });

  describe('perfilOuRedireciona', () => {
    const materias = () => perfilOuRedireciona(['aluno'], { diretor: '/inscricoes', admin: '/inscricoes', professor: '/professor-dashboard' });
    const inscricoes = () => perfilOuRedireciona(['diretor', 'admin'], { aluno: '/materias', professor: '/professor-dashboard' });

    it('sem sessão vai para o login', () => {
      expect(destinoDe(rodar(materias()))).toBe('/login');
      expect(destinoDe(rodar(inscricoes()))).toBe('/login');
    });

    it('/materias: aluno passa; os demais vão para a tela do perfil', () => {
      sessao.set(usuarioCom('aluno'));
      expect(rodar(materias())).toBe(true);
      sessao.set(usuarioCom('diretor'));
      expect(destinoDe(rodar(materias()))).toBe('/inscricoes');
      sessao.set(usuarioCom('admin'));
      expect(destinoDe(rodar(materias()))).toBe('/inscricoes');
      sessao.set(usuarioCom('professor'));
      expect(destinoDe(rodar(materias()))).toBe('/professor-dashboard');
    });

    it('/inscricoes: diretor e admin passam; aluno e professor vão para a tela do perfil', () => {
      sessao.set(usuarioCom('diretor'));
      expect(rodar(inscricoes())).toBe(true);
      sessao.set(usuarioCom('admin'));
      expect(rodar(inscricoes())).toBe(true);
      sessao.set(usuarioCom('aluno'));
      expect(destinoDe(rodar(inscricoes()))).toBe('/materias');
      sessao.set(usuarioCom('professor'));
      expect(destinoDe(rodar(inscricoes()))).toBe('/professor-dashboard');
    });

    it('perfil sem destino mapeado cai no painel dele', () => {
      sessao.set(usuarioCom('admin'));
      expect(destinoDe(rodar(perfilOuRedireciona(['aluno'], {})))).toBe('/admin-dashboard');
    });
  });

  describe('rotas da divisão de telas', () => {
    const TODOS: RoleCliente[] = ['aluno', 'professor', 'diretor', 'admin'];
    const esperadas: Record<string, RoleCliente[]> = {
      'catalogo/desafios': ['admin', 'diretor'],
      alertas: ['diretor'],
      'correcoes-pendentes': ['professor'],
      'diario-classe/frequencia': ['professor'],
      'diario-classe/conteudo': ['professor'],
      'meu-progresso': ['aluno'],
      materias: ['aluno'],
      inscricoes: ['diretor', 'admin'],
    };

    for (const [caminho, perfis] of Object.entries(esperadas)) {
      it(`/${caminho} só abre para ${perfis.join(' e ')}`, () => {
        const rota = routes.find((r) => r.path === caminho)!;
        for (const role of TODOS) {
          sessao.set(usuarioCom(role));
          const liberou = (rota.canActivate ?? []).every(
            (g) => TestBed.runInInjectionContext(() => (g as typeof authGuard)(ROTA, ESTADO)) === true,
          );
          expect(liberou, `${role} em /${caminho}`).toBe(perfis.includes(role));
        }
      });
    }

    it('rotas antigas continuam respondendo por redirect', () => {
      const alvo = (p: string) => routes.find((r) => r.path === p)?.redirectTo;
      expect(alvo('matriculas')).toBe('/inscricoes');
      expect(alvo('diario-classe-professor')).toBe('/diario-classe/frequencia');
      expect(alvo('auditoria')).toBe('/logs');
    });
  });
  it('o Router de verdade resolve os destinos usados pelos guards', () => {
    const router = TestBed.inject(Router);

    expect(router.createUrlTree(['/login']).toString()).toBe('/login');
    expect(router.createUrlTree(['/dashboards']).toString()).toBe('/dashboards');
  });
});
