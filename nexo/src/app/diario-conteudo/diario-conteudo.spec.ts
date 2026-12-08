import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DiarioConteudo } from './diario-conteudo';

describe('DiarioConteudo', () => {
  let http: HttpTestingController;

  function montar() {
    TestBed.configureTestingModule({
      imports: [DiarioConteudo],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DiarioConteudo);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/turmas')).flush([{ id: 5, nome: '9º A' }]);
    http.expectOne((r) => r.url.endsWith('/turmas/5/conteudos') && r.method === 'GET').flush([
      { id: 1, titulo: 'Antiga', descricao: 'd', data: '2026-11-01' },
    ]);
    return fixture;
  }

  it('título ou descrição vazios não chamam o Backend', () => {
    const c = montar().componentInstance;
    c.registrarConteudo();
    expect(c.mensagemErro()).toBe('O título da aula é obrigatório.');
    c.titulo.set('Frações');
    c.registrarConteudo();
    expect(c.mensagemErro()).toBe('Descreva o conteúdo ministrado.');
    http.expectNone((r) => r.method === 'POST');
  });

  it('sucesso adiciona ao topo do histórico e limpa o formulário', () => {
    const c = montar().componentInstance;
    c.titulo.set('Frações');
    c.descricao.set('Soma de frações');
    c.registrarConteudo();
    const r = http.expectOne((x) => x.url.endsWith('/turmas/5/conteudos') && x.method === 'POST');
    expect(r.request.body.titulo).toBe('Frações');
    r.flush({ id: 2, titulo: 'Frações', descricao: 'Soma de frações', data: '2026-12-01' });
    expect(c.historico().map((h) => h.titulo)).toEqual(['Frações', 'Antiga']);
    expect(c.titulo()).toBe('');
    expect(c.mensagemSucesso()).toContain('registrado');
  });
});
