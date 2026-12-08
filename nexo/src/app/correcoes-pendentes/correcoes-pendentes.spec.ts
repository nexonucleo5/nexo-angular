import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CorrecoesPendentes } from './correcoes-pendentes';

const item = (id: number, pendentes: number) => ({
  id, titulo: `Prova ${id}`, disciplina: 'Matemática', turma: '9º A', tipo: 'Prova',
  status: 'EM_CORRECAO', data: '2026-12-01', entregas: 10, pendentesCorrecao: pendentes,
});

describe('CorrecoesPendentes', () => {
  let http: HttpTestingController;

  function montar() {
    TestBed.configureTestingModule({
      imports: [CorrecoesPendentes],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CorrecoesPendentes);
    fixture.detectChanges();
    return fixture;
  }
  const pedido = () => http.expectOne((r) => r.url.endsWith('/avaliacoes/fila-correcao'));

  it('lista a fila, soma o total e não tem botão Corrigir', async () => {
    const f = montar();
    pedido().flush([item(1, 3), item(2, 4)]);
    await f.whenStable();
    f.detectChanges();
    const texto: string = f.nativeElement.textContent;
    expect(texto).toContain('Prova 1');
    expect(texto).toContain('Prova 2');
    expect(f.componentInstance.total()).toBe(7);
    expect(texto).not.toContain('Corrigir');
    expect(f.nativeElement.querySelectorAll('tbody button').length).toBe(0);
  });

  it('mostra o estado vazio', async () => {
    const f = montar();
    pedido().flush([]);
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Nenhuma avaliação aguardando correção');
    expect(f.componentInstance.total()).toBe(0);
  });

  it('mostra erro com "Tentar novamente"', async () => {
    const f = montar();
    pedido().flush('x', { status: 500, statusText: 'erro' });
    await f.whenStable();
    f.detectChanges();
    expect(f.componentInstance.erro()).toBe(true);
    expect(f.nativeElement.textContent).toContain('Tentar novamente');
  });
});
