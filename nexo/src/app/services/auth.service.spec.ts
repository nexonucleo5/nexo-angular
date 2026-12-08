import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CacheDadosService } from '../core/cache-dados.service';
import { AuthService } from './auth.service';

describe('AuthService.logout', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('avisa o servidor mesmo sem access token em memória, para revogar o cookie de refresh', async () => {
    // Sessão restaurada do localStorage, mas sem token: o cenário do reload com refresh
    // que falhou, ou da aba parada além dos 15 minutos.
    expect(auth.token).toBeNull();

    const saiu = auth.logout();

    const req = http.expectOne((r) => r.url.endsWith('/auth/logout'));
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await saiu;
  });

  it('limpa a sessão local mesmo que o servidor não responda', async () => {
    auth.usuarioLogado.set({ id: 1, nome: 'Ana', cargo: 'Aluno', foto: '', role: 'aluno' });
    expect(auth.usuarioLogado()).not.toBeNull();

    await auth.logout();

    expect(auth.usuarioLogado()).toBeNull();
    expect(localStorage.getItem('usuario_nexo')).toBeNull();
    http
      .expectOne((r) => r.url.endsWith('/auth/logout'))
      .error(new ProgressEvent('error'), { status: 0 });
  });

  it('apaga o cache de dados ANTES de limpar a sessão e o id do último usuário', async () => {
    localStorage.setItem('nexo.ultimoUsuarioId', '1');
    auth.usuarioLogado.set({ id: 1, nome: 'Ana', cargo: 'Aluno', foto: '', role: 'aluno' });
    const cache = TestBed.inject(CacheDadosService);
    let sessaoNaLimpeza: unknown = 'nao-chamou';
    vi.spyOn(cache, 'limparDados').mockImplementation(async () => {
      sessaoNaLimpeza = auth.usuarioLogado();
      return true;
    });

    await auth.logout();

    expect(sessaoNaLimpeza).not.toBeNull();
    expect(auth.usuarioLogado()).toBeNull();
    expect(localStorage.getItem('nexo.ultimoUsuarioId')).toBeNull();
    http.expectOne((r) => r.url.endsWith('/auth/logout')).flush(null);
  });

  it('se a limpeza falhar conclui o logout e recarrega a página', async () => {
    auth.usuarioLogado.set({ id: 1, nome: 'Ana', cargo: 'Aluno', foto: '', role: 'aluno' });
    const cache = TestBed.inject(CacheDadosService);
    vi.spyOn(cache, 'limparDados').mockResolvedValue(false);
    const recarga = vi.spyOn(cache, 'recarregarPagina').mockImplementation(() => undefined);

    await auth.logout();

    expect(auth.usuarioLogado()).toBeNull();
    expect(recarga).toHaveBeenCalledTimes(1);
    http.expectOne((r) => r.url.endsWith('/auth/logout')).flush(null);
  });
});

describe('AuthService: troca de usuário', () => {
  const resposta = (id: number) => ({
    token: 't' + id,
    usuario: { id, nome: 'U' + id, cargo: 'c', foto: '', role: 'ALUNO' as const, precisaTrocarSenha: false },
  });
  let auth: AuthService;
  let http: HttpTestingController;
  let limpar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    limpar = vi.spyOn(TestBed.inject(CacheDadosService), 'limparDados').mockResolvedValue(true);
  });

  afterEach(() => localStorage.clear());

  async function entrar(id: number) {
    const fim = new Promise<void>((ok) => auth.login('x', 'y').subscribe(() => ok()));
    http.expectOne((r) => r.url.endsWith('/auth/login')).flush(resposta(id));
    await fim;
  }

  it('usuário diferente do último apaga o cache antes de abrir a sessão', async () => {
    localStorage.setItem('nexo.ultimoUsuarioId', '1');
    await entrar(2);
    expect(limpar).toHaveBeenCalledTimes(1);
    expect(auth.usuarioLogado()?.id).toBe(2);
    expect(localStorage.getItem('nexo.ultimoUsuarioId')).toBe('2');
  });

  it('o mesmo usuário não apaga o cache', async () => {
    localStorage.setItem('nexo.ultimoUsuarioId', '2');
    await entrar(2);
    expect(limpar).not.toHaveBeenCalled();
  });
});

describe('AuthService.restaurarSessao', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let limpar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('usuario_nexo', JSON.stringify({ id: 3, nome: 'A', cargo: 'c', foto: '', role: 'aluno' }));
    localStorage.setItem('nexo.ultimoUsuarioId', '3');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    limpar = vi.spyOn(TestBed.inject(CacheDadosService), 'limparDados').mockResolvedValue(true);
  });
  afterEach(() => localStorage.clear());

  async function restaurarCom(status: number) {
    const fim = auth.restaurarSessao();
    await new Promise((r) => setTimeout(r));
    http.expectOne((r) => r.url.endsWith('/auth/refresh')).flush(null, { status, statusText: 'x' });
    await fim;
  }

  it('sem rede (504 do service worker) mantém o perfil e o cache da última visita', async () => {
    await restaurarCom(504);
    expect(auth.usuarioLogado()?.id).toBe(3);
    expect(limpar).not.toHaveBeenCalled();
  });

  it('refresh recusado (401) apaga o cache de dados e encerra a sessão', async () => {
    await restaurarCom(401);
    expect(limpar).toHaveBeenCalledTimes(1);
    expect(auth.usuarioLogado()).toBeNull();
    expect(localStorage.getItem('nexo.ultimoUsuarioId')).toBeNull();
  });
});
