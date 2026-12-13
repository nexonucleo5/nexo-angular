import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ConteudosProfessorService } from '../api/conteudos-professor.service';
import { ConteudoProfessorDTO } from '../core/api.models';
import { MeusConteudos } from './meus-conteudos';
const conteudo = (extra: Partial<ConteudoProfessorDTO> = {}): ConteudoProfessorDTO => ({
  id: 1, materiaId: 7, materia: 'História', titulo: 'Revolução', resumo: null, texto: 'Texto', exemplo: null,
  minutos: 0, ordem: 1, publicado: true, ...extra,
});
describe('MeusConteudos: formulário e fim de fluxo (SPEC 18 e 21)', () => {
  async function montar(api: Partial<Record<keyof ConteudosProfessorService, unknown>>) {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ConteudosProfessorService,
          useValue: {
            materias: () => of([{ id: 7, nome: 'História', segmento: 'MEDIO' }]),
            listar: () => of([]),
            ...api,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(MeusConteudos);
    await fixture.whenStable();
    return fixture;
  }
  const clicar = (el: HTMLElement, seletor: string) => el.querySelector<HTMLElement>(seletor)!.click();
  it('mostra título e conteúdo; Resumo, Na prática e Tempo de leitura ficam em "Mais opções"', async () => {
    const fixture = await montar({});
    const el: HTMLElement = fixture.nativeElement;
    fixture.componentInstance.novo();
    await fixture.whenStable();
    expect(el.querySelector('#titulo')).not.toBeNull();
    expect(el.querySelector('#texto')).not.toBeNull();
    for (const id of ['resumo', 'exemplo', 'minutos']) expect(el.querySelector('#' + id), id).toBeNull();
    const botao = el.querySelector<HTMLButtonElement>('.btn-mais-opcoes')!;
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(botao.getAttribute('aria-controls')).toBe('mais-opcoes');
    botao.click();
    await fixture.whenStable();
    expect(botao.getAttribute('aria-expanded')).toBe('true');
    for (const id of ['resumo', 'exemplo', 'minutos']) expect(el.querySelector('#' + id), id).not.toBeNull();
  });
  it('editar um conteúdo que já tem resumo abre "Mais opções"', async () => {
    const fixture = await montar({});
    fixture.componentInstance.editar(conteudo({ resumo: 'Uma frase' }));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#resumo')).not.toBeNull();
  });
  it('publicar com sucesso anuncia a confirmação em role="status", com ícone e animação de entrada', async () => {
    const fixture = await montar({ criar: () => of(conteudo({ titulo: 'Novo tema' })) });
    const el: HTMLElement = fixture.nativeElement;
    const c = fixture.componentInstance;
    c.novo();
    c.form.titulo = 'Novo tema';
    c.form.texto = 'Corpo';
    c.salvar();
    await fixture.whenStable();
    const status = el.querySelector('[role="status"] p.nx-pico')!;
    expect(status.textContent).toContain('“Novo tema” já está no ar para os alunos.');
    expect(status.querySelector('svg use')?.getAttribute('href')).toContain('#ic-check');
    expect(el.querySelector('[role="alert"] p')).toBeNull();
  });
  it('erro ao salvar aparece em role="alert", em português e com a ação possível', async () => {
    const fixture = await montar({ criar: () => throwError(() => ({ message: '' })) });
    const el: HTMLElement = fixture.nativeElement;
    const c = fixture.componentInstance;
    c.novo();
    c.form.titulo = 'Tema';
    c.form.texto = 'Corpo';
    c.salvar();
    await fixture.whenStable();
    const alerta = el.querySelector('[role="alert"] p')!;
    expect(alerta.textContent).toContain('Não foi possível salvar o conteúdo');
    expect(alerta.textContent).toContain('salvar de novo');
    expect(el.querySelector('[role="status"] p')).toBeNull();
  });
  it('salvar mostra "Salvando…" sem fingir sucesso enquanto a resposta não chega', async () => {
    const fixture = await montar({ criar: () => new (class { subscribe() {} })() });
    const c = fixture.componentInstance;
    c.novo();
    c.form.titulo = 'Tema';
    c.form.texto = 'Corpo';
    c.salvar();
    await fixture.whenStable();
    expect(c.salvando()).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="status"] p')).toBeNull();
  });
});
