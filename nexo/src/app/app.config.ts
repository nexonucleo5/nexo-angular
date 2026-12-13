import { ApplicationConfig, inject, isDevMode, provideAppInitializer } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { errorInterceptor } from './core/error.interceptor';
import { AuthService } from './services/auth.service';
import { movimentoReduzido } from './core/nx-ripple';
import { SeoService } from './core/seo/seo.service';

export const appConfig: ApplicationConfig = {
  providers: [
    // View Transitions (SPEC 10): navegador sem suporte ignora, em silêncio. Com movimento reduzido
    // a transição é pulada. A rolagem volta ao ponto de antes ao voltar de uma tela.
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withViewTransitions({
        onViewTransitionCreated: ({ transition }) => {
          if (movimentoReduzido()) transition.skipTransition();
        },
      }),
    ),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    // O access token mora só na memória, então um F5 o perde. A renovação silenciosa
    // roda aqui, antes da primeira rota: assim a tela inicial já sai com Authorization
    // em vez de tomar 401 e depender do retry do interceptor. O arranque espera esta
    // promise, e ela nunca rejeita — falha de renovação apenas começa deslogado.
    provideAppInitializer(() => inject(AuthService).restaurarSessao()),
    // Metas de SEO (title, robots, canonical) a cada navegacao; rota sem data.seo vira noindex.
    provideAppInitializer(() => inject(SeoService).iniciar()),
    // Guarda o shell (JS, CSS, ícones) e, em dataGroup com lista positiva de URLs, só o
    // conteúdo de matérias (igual para todo usuário autorizado). Autenticação, chat, fotos e
    // dados pessoais nunca entram no cache; o CacheDadosService apaga o cache de dados no
    // logout, na falha de renovação e na troca de usuário.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
