import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Subject, of } from 'rxjs';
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
  it('"Carregar mais" mantém os nós já exibidos (não reanimam) e anima só os novos, com --i e a classe de entrada', () => {
    const f = montar();
    const el = f.nativeElement as HTMLElement;
    const linhas = () => [...el.querySelectorAll<HTMLElement>('.conteudo-row')];
    const antes = linhas();
    expect(antes.length).toBe(20);
    expect(antes.every((l) => l.classList.contains('nx-entrada'))).toBe(true);
    expect(antes[3].style.getPropertyValue('--i')).toBe('3');
    botao(el)!.click();
    f.detectChanges();
    const depois = linhas();
    expect(depois.length).toBe(40);
    antes.forEach((l, i) => expect(depois[i]).toBe(l));
    expect(depois.slice(20).every((l) => l.classList.contains('nx-entrada'))).toBe(true);
  });
});

describe('Catálogo: publicar e despublicar com estado otimista (SPEC 6)', () => {
  const um = { id: 7, titulo: 'Frações', resumo: '', minutos: 5, publicado: true };

  function montar(resposta: Subject<unknown>) {
    TestBed.configureTestingModule({
      imports: [Catalogo],
      providers: [
        {
          provide: AdminService,
          useValue: {
            catalogo: () => of([{ id: 1, nome: 'Mat', conteudosPublicados: 1 }]),
            conteudosDaMateria: () => of([um]),
            publicarConteudo: () => resposta,
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    });
    const f = TestBed.createComponent(Catalogo);
    f.detectChanges();
    return f;
  }
  const botaoPublicar = (el: HTMLElement) => el.querySelector('.conteudo-row button.btn-sm') as HTMLButtonElement;
  const selo = (el: HTMLElement) => el.querySelector('.conteudo-row .badge-compliance')?.textContent?.trim();
  const dialogo = (el: HTMLElement) => el.querySelector('app-confirmacao [role="alertdialog"]');
  /** Despublicar pede confirmação (SPEC 17): clica no botão e confirma. */
  function despublicar(f: { detectChanges(): void }, el: HTMLElement) {
    botaoPublicar(el).click();
    f.detectChanges();
    (el.querySelector('app-confirmacao .confirmar') as HTMLButtonElement).click();
    f.detectChanges();
  }

  it('o selo e o botão mudam no toque, antes da resposta, e o botão fica ocupado', () => {
    const resposta = new Subject<unknown>();
    const f = montar(resposta);
    const el = f.nativeElement as HTMLElement;
    expect(selo(el)).toBe('No ar');
    despublicar(f, el);
    expect(selo(el)).toBe('Fora do ar');
    expect(botaoPublicar(el).textContent).toContain('Publicar');
    expect(botaoPublicar(el).getAttribute('aria-busy')).toBe('true');
  });

  it('se o servidor recusar, volta ao estado de antes e mostra o erro em role="alert"', () => {
    const resposta = new Subject<unknown>();
    const f = montar(resposta);
    const el = f.nativeElement as HTMLElement;
    despublicar(f, el);
    resposta.error({ status: 500 });
    f.detectChanges();
    expect(selo(el)).toBe('No ar');
    expect(botaoPublicar(el).textContent).toContain('Despublicar');
    expect(botaoPublicar(el).disabled).toBe(false);
    const alerta = el.querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('Não foi possível alterar o conteúdo');
  });

  it('com sucesso, mantém o novo estado e confirma em role="status"', () => {
    const resposta = new Subject<unknown>();
    const f = montar(resposta);
    const el = f.nativeElement as HTMLElement;
    despublicar(f, el);
    resposta.next({ ...um, publicado: false });
    resposta.complete();
    f.detectChanges();
    expect(selo(el)).toBe('Fora do ar');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('saiu da tela do aluno');
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });
  it('despublicar abre a confirmação sem mudar o estado; cancelar mantém o conteúdo no ar', () => {
    const resposta = new Subject<unknown>();
    const f = montar(resposta);
    const el = f.nativeElement as HTMLElement;
    const botao = botaoPublicar(el);
    botao.focus();
    botao.click();
    f.detectChanges();
    expect(dialogo(el)).not.toBeNull();
    expect(selo(el)).toBe('No ar');
    expect(botaoPublicar(el).getAttribute('aria-busy')).toBe('false');
    (el.querySelector('app-confirmacao .cancelar') as HTMLButtonElement).click();
    f.detectChanges();
    expect(selo(el)).toBe('No ar');
    expect(botaoPublicar(el).textContent).toContain('Despublicar');
    expect(document.activeElement).toBe(botao);
  });
  it('publicar um conteúdo fora do ar é direto, sem confirmação', () => {
    const resposta = new Subject<unknown>();
    const f = montar(resposta);
    const el = f.nativeElement as HTMLElement;
    despublicar(f, el);
    resposta.next({ ...um, publicado: false });
    resposta.complete();
    f.detectChanges();
    expect(selo(el)).toBe('Fora do ar');
    botaoPublicar(el).click();
    f.detectChanges();
    expect(dialogo(el)).toBeNull();
    expect(selo(el)).toBe('No ar');
  });
});

describe('Catálogo: antecipação das setas (SPEC 7)', () => {
  const tres = [1, 2, 3].map((id) => ({ id, titulo: 'C' + id, resumo: '', minutos: 1, publicado: true }));
  it('a ordem muda no mesmo toque e o item movido recebe a classe de recuo, que sai no animationend', () => {
    const resposta = new Subject<unknown>();
    TestBed.configureTestingModule({
      imports: [Catalogo],
      providers: [
        {
          provide: AdminService,
          useValue: {
            catalogo: () => of([{ id: 1, nome: 'Mat', conteudosPublicados: 3 }]),
            conteudosDaMateria: () => of(tres),
            reordenar: () => resposta,
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    });
    const f = TestBed.createComponent(Catalogo);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const titulos = () => [...el.querySelectorAll('.conteudo-row h6')].map((h) => h.textContent?.trim());
    expect(titulos()).toEqual(['C1', 'C2', 'C3']);
    (el.querySelectorAll('.conteudo-row')[0].querySelectorAll('.seta')[1] as HTMLButtonElement).click();
    f.detectChanges();
    expect(titulos()).toEqual(['C2', 'C1', 'C3']);
    const movido = el.querySelectorAll('.conteudo-row')[1] as HTMLElement;
    expect(movido.classList.contains('nx-antecipa-item')).toBe(true);
    expect(movido.style.getPropertyValue('--dir')).toBe('-1');
    expect(el.querySelectorAll('.nx-antecipa-item').length).toBe(1);
    const fim = new Event('animationend', { bubbles: true }) as Event & { animationName: string };
    Object.defineProperty(fim, 'animationName', { value: 'nx-antecipa-item' });
    movido.dispatchEvent(fim);
    f.detectChanges();
    expect(el.querySelectorAll('.nx-antecipa-item').length).toBe(0);
  });
});
describe('Catálogo: destaque da matéria selecionada (SPEC 12)', () => {
  it('só uma matéria tem aria-current, a selecionada, e a troca move o destaque', () => {
    TestBed.configureTestingModule({
      imports: [Catalogo],
      providers: [
        {
          provide: AdminService,
          useValue: {
            catalogo: () => of([
              { id: 1, nome: 'A', conteudos: 1, conteudosPublicados: 1 },
              { id: 2, nome: 'B', conteudos: 1, conteudosPublicados: 1 },
            ]),
            conteudosDaMateria: () => of([]),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    });
    const f = TestBed.createComponent(Catalogo);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.selecionada[aria-current]').length).toBe(1);
    expect(el.querySelectorAll('[aria-current]').length).toBe(1);
    (el.querySelectorAll('.materia-item')[1] as HTMLButtonElement).click();
    f.detectChanges();
    const atual = el.querySelectorAll('[aria-current]');
    expect(atual.length).toBe(1);
    expect(atual[0].textContent).toContain('B');
  });
});
