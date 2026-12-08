import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlunoDashboardService } from '../api/aluno-dashboard.service';
import { MateriasService } from '../api/materias.service';
import { DisciplinaDetalhe, NOME_SEM_LISTA } from './disciplina-detalhe';

describe('DisciplinaDetalhe sem a lista de matérias', () => {
  function montar(materias: () => unknown) {
    TestBed.configureTestingModule({
      imports: [DisciplinaDetalhe],
      providers: [
        provideRouter([]),
        { provide: AlunoDashboardService, useValue: { materias, conteudosConcluidos: () => throwError(() => ({ status: 504 })) } },
        {
          provide: MateriasService,
          useValue: { listarConteudos: () => of([{ id: 1, titulo: 'Tópico A', resumo: '', texto: 't', exemplo: '', minutos: 3, ordem: 1 }]) },
        },
      ],
    });
    const f = TestBed.createComponent(DisciplinaDetalhe);
    f.componentRef.setInput('id', '1');
    f.detectChanges();
    return f;
  }

  it('falha da lista (offline) mostra o conteúdo com título genérico, não "não encontrada"', () => {
    const f = montar(() => throwError(() => ({ status: 504 })));
    const texto = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).not.toContain('Disciplina não encontrada');
    expect(texto).toContain(NOME_SEM_LISTA);
    expect(texto).toContain('Tópico A');
  });

  it('matéria fora da lista continua "não encontrada"', () => {
    const f = montar(() => of([{ id: 9, nome: 'Outra' }]));
    expect((f.nativeElement as HTMLElement).textContent).toContain('Disciplina não encontrada');
  });
});
