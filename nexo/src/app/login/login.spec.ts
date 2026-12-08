import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, throwError, timer, switchMap } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ApiErro } from '../core/api.models';
import { Login } from './login';

/**
 * A aplicação roda sem zone.js: só signal (ou evento do template) faz a tela redesenhar.
 * Quando a resposta de erro do login mexia apenas em campos comuns, o botão ficava preso
 * em "Entrando…" e "Credenciais inválidas" nunca aparecia. Estes testes pegam essa regressão.
 */
describe('Login — resposta de erro chega à tela', () => {
  /** Resposta assíncrona, como a de verdade: o erro chega num tick posterior ao clique. */
  function erroAssincrono(status: number, message: string, retryAfterSegundos?: number): Observable<never> {
    const erro: ApiErro = { timestamp: '', status, error: 'X', message, retryAfterSegundos };
    return timer(0).pipe(switchMap(() => throwError(() => erro)));
  }

  async function montar(resposta: () => Observable<never>) {
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: resposta, usuarioLogado: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(Login);
    fixture.autoDetectChanges();
    await fixture.whenStable();

    const el: HTMLElement = fixture.nativeElement;
    const entrada = (id: string, valor: string) => {
      const campo = el.querySelector<HTMLInputElement>('#' + id)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    };
    entrada('username', 'professor');
    entrada('password', 'senha-errada');
    await fixture.whenStable();

    const botao = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    botao.click();
    // Só tempo real, sem fixture.whenStable(): ele força um redesenho por conta própria e
    // esconderia justamente a falha que este teste existe para pegar. Assim o teste vê o
    // que o navegador vê — a tela muda só se algum signal avisar o Angular.
    await new Promise((r) => setTimeout(r, 80));
    return { el, botao };
  }

  it('senha errada (401): mostra "Credenciais inválidas" e libera o botão', async () => {
    const { el, botao } = await montar(() => erroAssincrono(401, 'Credenciais inválidas.'));

    expect(el.textContent).toContain('Credenciais inválidas');
    expect(botao.disabled).toBe(false);
    expect(botao.textContent?.trim()).toBe('Entrar');
  });

  it('bloqueio por tentativas (429): mostra a mensagem com o tempo de espera', async () => {
    const { el, botao } = await montar(() => erroAssincrono(429, 'Muitas tentativas de login nesta conta.', 120));

    expect(el.textContent).toContain('Muitas tentativas de login nesta conta.');
    expect(el.textContent).toContain('2 minutos');
    expect(botao.disabled).toBe(false);
  });
});
