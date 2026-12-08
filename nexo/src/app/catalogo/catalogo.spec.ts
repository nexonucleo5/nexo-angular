import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { AdminService } from '../api/admin.service';
import { Catalogo } from './catalogo';

describe('Catálogo: paginação incremental', () => {
  const conteudos = Array.from({ length: 45 }, (_, i) => ({
    id: i + 1, titulo: 'Conteúdo ' + (i + 1), resumo: '', minutos: 5, publicado: true,
  }));
  function montar() {
    TestBed.configureTestingModule({
      imports: [Catalogo],
      providers: [
        {
          provide: AdminService,
          useValue: {
            catalogo: () => of([{ id: 1, nome: 'Mat', conteudosPublicados: 45 }]),
            conteudosDaMateria: () => of(conteudos),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    });
    const f = TestBed.createComponent(Catalogo);
    f.detectChanges();
    return f;
  }
  const titulos = (el: HTMLElement) => [...el.querySelectorAll('h6')].map((h) => h.textContent?.trim());
  const botao = (el: HTMLElement) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Carregar mais'));

  it('mostra 20, acrescenta o lote seguinte sem repetir e oculta o botão ao final', () => {
    const f = montar();
    const el = f.nativeElement as HTMLElement;
    expect(titulos(el).length).toBe(20);
    botao(el)!.click();
    f.detectChanges();
    expect(titulos(el).length).toBe(40);
    botao(el)!.click();
    f.detectChanges();
    const t = titulos(el);
    expect(t.length).toBe(45);
    expect(new Set(t).size).toBe(45);
    expect(botao(el)).toBeUndefined();
  });
});
