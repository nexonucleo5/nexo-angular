import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DiarioFrequencia } from './diario-frequencia';

describe('DiarioFrequencia', () => {
  let http: HttpTestingController;

  function montar() {
    TestBed.configureTestingModule({
      imports: [DiarioFrequencia],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DiarioFrequencia);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/turmas')).flush([{ id: 5, nome: '9º A' }]);
    http.expectOne((r) => r.url.endsWith('/turmas/5/frequencia')).flush([
      { alunoId: 1, nome: 'Ana', presente: true },
      { alunoId: 2, nome: 'Bia', presente: false },
      { alunoId: 3, nome: 'Caio', presente: null },
    ]);
    return fixture;
  }

  it('escolhe a primeira turma e calcula as estatísticas (sem registro conta como presente)', () => {
    const c = montar().componentInstance;
    expect(c.turmaId()).toBe(5);
    const valores = c.stats().map((s) => s.value);
    expect(valores).toEqual(['3', '2', '1', '67%']);
  });

  it('marcar todos presentes zera as ausências', () => {
    const c = montar().componentInstance;
    c.marcarTodosPresentes();
    expect(c.stats().map((s) => s.value)).toEqual(['3', '3', '0', '100%']);
  });

  it('salvar chama o serviço com a chamada atual', () => {
    const c = montar().componentInstance;
    c.salvarFrequencia();
    const r = http.expectOne((x) => x.url.endsWith('/turmas/5/frequencia') && x.method === 'POST');
    expect(r.request.body.presencas).toEqual([
      { alunoId: 1, presente: true }, { alunoId: 2, presente: false }, { alunoId: 3, presente: true },
    ]);
    r.flush({ total: 3, presentes: 2, ausentes: 1, percentualPresenca: 66.7 });
    expect(c.salvando()).toBe(false);
    expect(c.mensagemSucesso()).toContain('2 presentes, 1 ausentes');
  });
});
