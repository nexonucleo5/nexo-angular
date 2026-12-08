import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ChatService } from './chat.service';
import { ChatSocketService } from './chat-socket.service';

/** WebSocket falso: guarda as instâncias e deixa o teste abrir e fechar à mão. */
class WebSocketFalso {
  static instancias: WebSocketFalso[] = [];
  static readonly OPEN = 1;
  readyState = 0;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    WebSocketFalso.instancias.push(this);
  }
  send(): void {}
  close(): void {
    this.readyState = 3;
    this.onclose?.();
  }
  abrir(): void {
    this.readyState = 1;
    this.onopen?.();
  }
}

describe('ChatSocketService', () => {
  let servico: ChatSocketService;

  beforeEach(() => {
    vi.useFakeTimers();
    WebSocketFalso.instancias = [];
    vi.stubGlobal('WebSocket', WebSocketFalso);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { usuarioLogado: () => ({ id: 7 }) } },
        { provide: ChatService, useValue: { wsTicket: () => of({ ticket: 't1' }) } },
      ],
    });
    servico = TestBed.inject(ChatSocketService);
  });

  afterEach(() => {
    servico.desconectar();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('conectar() liga "conectando" antes de abrir', () => {
    servico.conectar();
    expect(servico.conectando()).toBe(true);
    expect(servico.conectado()).toBe(false);
  });

  it('ao abrir, fica conectado e deixa de conectar', () => {
    servico.conectar();
    WebSocketFalso.instancias[0].abrir();
    expect(servico.conectado()).toBe(true);
    expect(servico.conectando()).toBe(false);
  });

  it('ao cair sem pedido manual, volta a "conectando" e agenda nova conexão', () => {
    servico.conectar();
    WebSocketFalso.instancias[0].abrir();
    WebSocketFalso.instancias[0].onclose?.();
    expect(servico.conectado()).toBe(false);
    expect(servico.conectando()).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(WebSocketFalso.instancias.length).toBe(2);
  });

  it('duas chamadas de conectar() do mesmo usuário abrem uma conexão só', () => {
    servico.conectar();
    servico.conectar();
    expect(WebSocketFalso.instancias.length).toBe(1);
  });
});