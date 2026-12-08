import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, defer, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const ROTAS_PUBLICAS = ['/auth/login', '/auth/refresh', '/auth/esqueci-senha', '/auth/redefinir-senha'];

/**
 * Anexa o Bearer token a toda chamada da API e, em caso de 401,
 * tenta uma única renovação via refresh token antes de derrubar a sessão.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (ROTAS_PUBLICAS.some((rota) => req.url.includes(rota))) {
    return next(req);
  }

  const requisicao = comToken(req, auth.token);

  return next(requisicao).pipe(
    catchError((erro: HttpErrorResponse) => {
      // O refresh token está num cookie HttpOnly — o cliente não tem como conferir se
      // existe. O que dá para saber é se havia uma sessão: se havia, vale tentar
      // renovar e deixar o servidor decidir pelo cookie.
      const podeRenovar = erro.status === 401 && !!auth.usuarioLogado();
      if (!podeRenovar) {
        return throwError(() => erro);
      }
      return auth.refresh().pipe(
        switchMap((tokens) => next(comToken(req, tokens.token))),
        // Refresh falho: o mesmo logout do botão Sair, que apaga o cache de dados antes
        // de limpar a sessão.
        catchError((erroRefresh) =>
          defer(async () => {
            await auth.logout();
            router.navigate(['/login']);
            throw erroRefresh;
          }),
        ),
      );
    }),
  );
};

function comToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}
