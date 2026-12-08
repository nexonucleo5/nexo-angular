import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MeuProgresso } from './meu-progresso';

const materia = (id: number, concluidos: number, total: number, percentual: number) => ({
  id, nome: `Matéria ${id}`, segmento: 'AMBOS' as const,
  totalConteudos: total, conteudosConcluidos: concluidos, percentual,
});

describe('MeuProgresso', () => {
  let http: HttpTestingController;

  function montar() {
    TestBed.configureTestingModule({
      imports: [MeuProgresso],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MeuProgresso);
    fixture.detectChanges();
    return fixture;
  }

  const pedido = () => http.expectOne((r) => r.url.endsWith('/aluno/materias'));

  it('lista as matérias e calcula a média geral', async () => {
    const f = montar();
    pedido().flush([materia(1, 2, 4, 50), materia(2, 3, 3, 100)]);
    await f.whenStable();
    f.detectChanges();
    const texto: string = f.nativeElement.textContent;
    expect(texto).toContain('Matéria 1');
    expect(texto).toContain('2 de 4 conteúdos');
    expect(f.componentInstance.progressoGeral()).toBe(75);
    expect(f.nativeElement.querySelector('a[href="/disciplina/1"]')).not.toBeNull();
  });

  it('mostra 0 e o estado vazio sem matérias', async () => {
    const f = montar();
    pedido().flush([]);
    await f.whenStable();
    f.detectChanges();
    expect(f.componentInstance.progressoGeral()).toBe(0);
    expect(f.nativeElement.textContent).toContain('Nenhuma matéria disponível');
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
