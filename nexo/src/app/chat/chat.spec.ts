import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ChatContato, ChatService } from '../api/chat.service';
import { ChatSocketService } from '../api/chat-socket.service';
import { AuthService } from '../services/auth.service';
import { Chat, statusDaConexao } from './chat';

describe('statusDaConexao', () => {
  it('conectado vence', () => {
    expect(statusDaConexao(true, false)).toBe('Conectado');
    expect(statusDaConexao(true, true)).toBe('Conectado');
  });
  it('conectando quando ainda não abriu', () => {
    expect(statusDaConexao(false, true)).toBe('Conectando');
  });
  it('desconectado quando nada está em andamento', () => {
    expect(statusDaConexao(false, false)).toBe('Desconectado');
  });
});

describe('Chat em telas separadas', () => {
  const contatos = [
    { id: 2, nome: 'Ana', papel: 'PROFESSOR', foto: null },
    { id: 3, nome: 'Beto', papel: 'DIRETOR', foto: null },
  ] as unknown as ChatContato[];
  let ouvinte: ((e: { matches: boolean }) => void) | null;

  afterEach(() => delete (window as { matchMedia?: unknown }).matchMedia);

  function montar(estreito: boolean, com: string | null = null, lista: ChatContato[] = contatos) {
    ouvinte = null;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: () => ({
        matches: estreito,
        addEventListener: (_: string, f: (e: { matches: boolean }) => void) => (ouvinte = f),
        removeEventListener: () => (ouvinte = null),
      }),
    });
    TestBed.configureTestingModule({
      imports: [Chat],
      providers: [
        { provide: ChatService, useValue: { contatos: () => of(lista), historico: () => of([]) } },
        {
          provide: ChatSocketService,
          useValue: {
            conectar: () => undefined, conectado: signal(true), conectando: signal(false),
            mensagens$: new Subject(), apagadas$: new Subject(), anexosApagados$: new Subject(),
          },
        },
        { provide: AuthService, useValue: { usuarioLogado: () => ({ id: 1 }) } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(com ? { com } : {}) } } },
      ],
    });
    const f = TestBed.createComponent(Chat);
    f.detectChanges();
    return f;
  }

  const colunas = (f: { nativeElement: HTMLElement }) =>
    [...f.nativeElement.querySelectorAll<HTMLElement>('.row > div')].map((c) => !c.classList.contains('d-none'));

  it('estreito sem ?com= não seleciona e mostra só a lista', () => {
    const f = montar(true);
    expect(f.componentInstance.contatoSelecionado()).toBeNull();
    expect(colunas(f)).toEqual([true, false]);
  });

  it('selecionar mostra só a conversa, com "Voltar"; voltar() mostra a lista de novo', () => {
    const f = montar(true);
    f.componentInstance.selecionar(contatos[0]);
    f.detectChanges();
    expect(colunas(f)).toEqual([false, true]);
    expect(f.nativeElement.textContent).toContain('Voltar');
    f.componentInstance.voltar();
    f.detectChanges();
    expect(colunas(f)).toEqual([true, false]);
    expect(f.componentInstance.contatoSelecionado()?.id).toBe(2);
  });

  it('largo seleciona o primeiro, mostra as duas colunas e não tem "Voltar"', () => {
    const f = montar(false);
    expect(f.componentInstance.contatoSelecionado()?.id).toBe(2);
    expect(colunas(f)).toEqual([true, true]);
    expect(f.nativeElement.textContent).not.toContain('Voltar');
  });

  it('?com= abre a conversa em qualquer largura', () => {
    expect(montar(true, '3').componentInstance.contatoSelecionado()?.id).toBe(3);
    TestBed.resetTestingModule();
    expect(montar(false, '3').componentInstance.contatoSelecionado()?.id).toBe(3);
  });

  it('?com= inexistente na largura estreita mostra a lista', () => {
    const f = montar(true, '99');
    expect(f.componentInstance.contatoSelecionado()).toBeNull();
    expect(colunas(f)).toEqual([true, false]);
  });

  it('com 500 contatos mantém no máximo 40 linhas no DOM', async () => {
    const muitos = Array.from({ length: 500 }, (_, i) => ({ id: i + 10, nome: 'C' + i, papel: 'ALUNO', foto: null })) as unknown as ChatContato[];
    const f = montar(false, null, muitos);
    await f.whenStable();
    f.detectChanges();
    const linhas = f.nativeElement.querySelectorAll('.contato-item').length;
    expect(linhas).toBeGreaterThan(0);
    expect(linhas).toBeLessThanOrEqual(40);
  });

  it('linha de contato é operável pelo teclado', async () => {
    const f = montar(true);
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 50));
    f.detectChanges();
    const item = f.nativeElement.querySelector('.contato-item') as HTMLElement;
    expect(item.getAttribute('tabindex')).toBe('0');
    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    f.detectChanges();
    expect(f.componentInstance.contatoSelecionado()?.id).toBe(2);
  });

  it('acompanha a mudança de largura e remove o ouvinte ao destruir', () => {
    const f = montar(false);
    ouvinte?.({ matches: true });
    expect(f.componentInstance.estreito()).toBe(true);
    f.destroy();
    expect(ouvinte).toBeNull();
  });
});
