import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CatalogoDesafios } from './catalogo-desafios';

const desafio = { id: 7, titulo: 'Fração', materia: 'Matemática', nivel: 'Fácil', xp: 50, tempoMin: 10, publicado: true };

describe('CatalogoDesafios', () => {
  let http: HttpTestingController;

  function montar() {
    TestBed.configureTestingModule({
      imports: [CatalogoDesafios],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CatalogoDesafios);
    fixture.detectChanges();
    return fixture;
  }
  const pedido = () => http.expectOne((r) => r.url.endsWith('/admin/catalogo/desafios'));

  it('lista os desafios', async () => {
    const f = montar();
    pedido().flush([desafio]);
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Fração');
    expect(f.componentInstance.carregando()).toBe(false);
  });

  it('mostra o estado vazio', async () => {
    const f = montar();
    pedido().flush([]);
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Nenhum desafio cadastrado');
  });

  it('mostra erro com "Tentar novamente"', async () => {
    const f = montar();
    pedido().flush('x', { status: 500, statusText: 'erro' });
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Tentar novamente');
    expect(f.componentInstance.erro()).toBe(true);
  });

  it('despublica e atualiza a linha', async () => {
    const f = montar();
    pedido().flush([desafio]);
    f.componentInstance.alternarPublicado(f.componentInstance.desafios()[0]);
    const r = http.expectOne((x) => x.url.endsWith('/admin/catalogo/desafios/7/publicado'));
    expect(r.request.method).toBe('PATCH');
    r.flush({ ...desafio, publicado: false });
    expect(f.componentInstance.desafios()[0].publicado).toBe(false);
    expect(f.componentInstance.acaoSucesso()).toContain('saiu do catálogo');
  });
});
