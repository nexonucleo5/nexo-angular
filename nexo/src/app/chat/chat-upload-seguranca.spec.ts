import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ChatContato, ChatMensagem, ChatService } from '../api/chat.service';
import { ChatSocketService } from '../api/chat-socket.service';
import { UsuariosService } from '../api/usuarios.service';
import { errorInterceptor } from '../core/error.interceptor';
import { FotoPerfil } from '../foto-perfil/foto-perfil';
import { AuthService } from '../services/auth.service';
import { Chat } from './chat';

const contato = { id: 2, nome: 'Ana', papel: 'PROFESSOR', foto: null } as unknown as ChatContato;

const socketFalso = {
  conectar: () => undefined,
  conectado: signal(true),
  conectando: signal(false),
  mensagens$: new Subject(),
  apagadas$: new Subject(),
  anexosApagados$: new Subject(),
};

function configurarComum() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
  });
  return [
    { provide: ChatSocketService, useValue: socketFalso },
    { provide: AuthService, useValue: { usuarioLogado: () => ({ id: 1 }) } },
    { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
  ];
}

describe('Chat: formatos de imagem (SEG-1)', () => {
  afterEach(() => delete (window as { matchMedia?: unknown }).matchMedia);

  function chat(): Chat {
    TestBed.configureTestingModule({
      imports: [Chat],
      providers: [
        ...configurarComum(),
        { provide: ChatService, useValue: { contatos: () => of([contato]), historico: () => of([]) } },
      ],
    });
    return TestBed.createComponent(Chat).componentInstance;
  }

  it('JPEG, PNG e WebP são imagem; GIF e SVG não são', () => {
    const c = chat();
    expect(c.ehImagem({ tipo: 'image/jpeg' })).toBe(true);
    expect(c.ehImagem({ tipo: 'image/png' })).toBe(true);
    expect(c.ehImagem({ tipo: 'image/webp' })).toBe(true);
    expect(c.ehImagem({ tipo: 'image/gif' })).toBe(false);
    expect(c.ehImagem({ tipo: 'image/svg+xml' })).toBe(false);
  });

  it('o seletor de arquivos só oferece os formatos aceitos e a ajuda cita o limite de 5 MB', () => {
    chat();
    const f = TestBed.createComponent(Chat);
    f.detectChanges();
    const entrada = f.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    expect(entrada.getAttribute('accept')).toBe('.jpg,.jpeg,.png,.webp,.pdf,audio/*');
    expect(f.nativeElement.textContent).toContain('5 MB');
  });
});

describe('Chat: PDF vira cartão de download (SEG-7)', () => {
  afterEach(() => delete (window as { matchMedia?: unknown }).matchMedia);

  it('anexo PDF renderiza o cartão e não <img>, <iframe> nem <object>', () => {
    const msg: ChatMensagem = {
      id: 10, de: 2, deNome: 'Ana', para: 1, texto: '', criadaEm: new Date().toISOString(),
      anexos: [{ id: 'a'.repeat(32), nome: 'laudo.pdf', tipo: 'application/pdf', tamanho: 1234 }],
    };
    TestBed.configureTestingModule({
      imports: [Chat],
      providers: [
        ...configurarComum(),
        { provide: ChatService, useValue: { contatos: () => of([contato]), historico: () => of([msg]),
          baixarAnexo: () => { throw new Error('PDF não deve ser baixado para exibição'); } } },
      ],
    });
    const f = TestBed.createComponent(Chat);
    f.detectChanges();
    f.detectChanges();
    const bolha = f.nativeElement.querySelector('.bolha') as HTMLElement;
    expect(bolha.querySelector('button.anexo-arquivo')).not.toBeNull();
    expect(bolha.querySelector('img, iframe, object, embed')).toBeNull();
  });
});

describe('Chat: mensagem do servidor em 400, 413 e 429 (SEG-6)', () => {
  let http: HttpTestingController;
  afterEach(() => delete (window as { matchMedia?: unknown }).matchMedia);

  function montar() {
    TestBed.configureTestingModule({
      imports: [Chat],
      providers: [
        ...configurarComum(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(Chat);
    f.detectChanges();
    http.expectOne((r) => r.url.endsWith('/chat/contatos')).flush([contato]);
    http.expectOne((r) => r.url.endsWith('/chat/2')).flush([]);
    f.componentInstance.pendentes.set([{ blob: new Blob(['x']), nome: 'a.pdf', tamanho: 1 }] as never);
    return f;
  }

  function falhar(status: number, message: string, headers: Record<string, string> = {}) {
    const f = montar();
    f.componentInstance.enviar();
    http.expectOne((r) => r.url.endsWith('/chat/2/mensagens') && r.method === 'POST')
      .flush({ status, message }, { status, statusText: 'x', headers });
    return f.componentInstance;
  }

  it('400: mostra o motivo da recusa', () => {
    expect(falhar(400, 'Formato inválido. Envie JPEG, PNG, WebP, PDF ou áudio.').erro())
      .toBe('Formato inválido. Envie JPEG, PNG, WebP, PDF ou áudio.');
  });

  it('413: mostra a mensagem da cota', () => {
    const msg = 'Cota de arquivos esgotada. Apague mensagens com anexos para liberar espaço.';
    expect(falhar(413, msg).erro()).toBe(msg);
  });

  it('429: mostra a mensagem de excesso de envios', () => {
    const msg = 'Muitos envios com anexos. Aguarde antes de tentar novamente.';
    expect(falhar(429, msg, { 'Retry-After': '30' }).erro()).toBe(msg);
  });
});

describe('ChatService.apagarAnexo (SEG-6)', () => {
  it('chama DELETE /chat/anexos/{id}', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(ChatService).apagarAnexo('abc123').subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/chat/anexos/abc123'));
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});

describe('Foto de perfil: recusa do servidor (SEG-6)', () => {
  it('400 mostra a mensagem devolvida pelo servidor, não um texto genérico', async () => {
    const mensagem = 'Formato inválido. Envie uma imagem JPEG, PNG ou WebP.';
    TestBed.configureTestingModule({
      imports: [FotoPerfil],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(FotoPerfil);
    f.detectChanges();
    // O recorte usa canvas, que o jsdom não implementa: troca por um stub mínimo.
    const contexto = { drawImage: () => undefined } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(contexto as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AA==');
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['x'], { type: 'image/jpeg' })));
    const pronto = (f.componentInstance as unknown as {
      enviarDoBitmap(b: { width: number; height: number; close(): void }): Promise<void>;
    }).enviarDoBitmap({ width: 10, height: 10, close: () => undefined });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    http.expectOne((r) => r.method === 'POST' && r.url.includes('/usuarios/me/foto'))
      .flush({ status: 400, message: mensagem }, { status: 400, statusText: 'Bad Request' });
    await pronto;
    expect(f.componentInstance.erro()).toBe(mensagem);
    vi.restoreAllMocks();
    expect(TestBed.inject(UsuariosService)).toBeTruthy();
  });
});
