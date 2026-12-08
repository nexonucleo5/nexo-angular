import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, firstValueFrom, from, shareReplay, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { resolverFoto } from '../core/avatar';
import { CacheDadosService } from '../core/cache-dados.service';

/** Role no cliente em minúsculo (compatível com os templates/guards existentes). */
export type RoleCliente = 'aluno' | 'professor' | 'diretor' | 'admin';

export interface Usuario {
  id: number;
  nome: string;
  cargo: string;
  foto: string;
  role: RoleCliente;
  /**
   * Senha provisória (sorteada no cadastro ou redefinida pelo administrador) ainda em
   * uso: os guards prendem o usuário na troca de senha até ele definir uma própria.
   */
  precisaTrocarSenha?: boolean;
}

interface UsuarioApi {
  id: number;
  nome: string;
  cargo: string;
  foto: string;
  role: 'ALUNO' | 'PROFESSOR' | 'DIRETOR' | 'ADMIN';
  precisaTrocarSenha: boolean;
}

/** O refresh token não está aqui de propósito: ele vem em cookie HttpOnly. */
export interface TokenResponse {
  token: string;
  usuario: UsuarioApi;
}

const USUARIO_KEY = 'usuario_nexo';
/** Só o id do último usuário autenticado (nenhum dado pessoal): detecta troca de usuário no mesmo aparelho. */
const ULTIMO_USUARIO_KEY = 'nexo.ultimoUsuarioId';

/** Nome da trava do Web Locks que serializa a renovação entre abas — ver {@link AuthService.refresh}. */
const TRAVA_RENOVACAO = 'nexo-refresh';

/**
 * Autenticação real contra o backend Spring (POST /api/auth/login).
 *
 * <p>Onde cada coisa vive, e por quê:
 * <ul>
 *   <li><b>access token</b> — só em memória, neste serviço. Fora de
 *     localStorage/sessionStorage, que qualquer script da página consegue ler. O preço é
 *     que ele se perde no recarregamento; quem cobre isso é {@link restaurarSessao}.</li>
 *   <li><b>refresh token</b> — cookie HttpOnly emitido pelo servidor. O cliente nunca
 *     vê nem manipula o valor: só envia {@code withCredentials} e o navegador anexa o
 *     cookie na rota de refresh. É a credencial de vida longa (7 dias), então é a que
 *     mais importa manter fora do alcance de um XSS.</li>
 *   <li><b>perfil</b> (nome, cargo, foto, role) — localStorage. Não é credencial, é
 *     cache para a UI não piscar no arranque. A role guia só a navegação; o que o
 *     usuário pode de fato fazer é decidido em cada endpoint do servidor.</li>
 * </ul>
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private cacheDados = inject(CacheDadosService);
  private api = `${environment.apiUrl}/auth`;

  public usuarioLogado = signal<Usuario | null>(this.lerUsuarioSalvo());

  /** Ver o comentário da classe: em memória, nunca persistido. */
  private accessToken: string | null = null;

  /** Renovação já em andamento, compartilhada pelos chamadores — ver {@link refresh}. */
  private refreshEmVoo: Observable<TokenResponse> | null = null;

  public login(username: string, password: string): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(
        `${this.api}/login`,
        { login: username, senha: password },
        { withCredentials: true }, // necessário para o navegador aceitar o cookie
      )
      .pipe(switchMap((resposta) => from(this.abrirSessao(resposta))));
  }

  /** Pede o link de redefinição. A resposta é a mesma exista a conta ou não. */
  public esqueciSenha(login: string): Observable<void> {
    return this.http.post<void>(`${this.api}/esqueci-senha`, { login });
  }

  /** Conclui a redefinição com o valor recebido por e-mail. Não abre sessão. */
  public redefinirSenha(token: string, novaSenha: string): Observable<void> {
    return this.http.post<void>(`${this.api}/redefinir-senha`, { token, novaSenha });
  }

  /**
   * Retoma a sessão no arranque da aplicação.
   *
   * <p>Como o access token vive em memória, recarregar a página o perde — e o perfil
   * salvo faria os guards liberarem a rota com toda requisição saindo sem
   * {@code Authorization}. O cookie de refresh é o que sobrevive ao reload, então aqui
   * a sessão é reconstruída a partir dele antes de a primeira rota abrir.
   */
  public restaurarSessao(): Promise<void> {
    // Sem perfil salvo não há sessão a retomar; evita um 401 inútil em quem só abriu
    // a tela de login.
    if (!this.usuarioLogado()) return Promise.resolve();

    return firstValueFrom(this.refresh()).then(
      () => undefined,
      async (erro) => {
        // Sem rede a sessão não foi recusada: o navegador dá status 0 e o service worker,
        // 504. Mantém o perfil salvo para a tela abrir com os dados da última visita;
        // voltando a rede, o 401 sem token faz o interceptor renovar pelo cookie. O erro
        // chega como HttpErrorResponse ou já normalizado (ApiErro) pelo errorInterceptor.
        const status = (erro as { status?: number } | null)?.status;
        if (status === 0 || status === 504) return;
        // Cookie ausente, vencido ou revogado: encerra e apaga o cache de dados.
        await this.cacheDados.limparDados();
        this.limparSessao();
      },
    );
  }

  /**
   * Rotaciona o refresh token — usado pelo interceptor quando o access token expira.
   *
   * <p>Uma só renovação existe por vez e os chamadores concorrentes esperam por ela.
   * Sem isso, os vários GETs que uma tela dispara de uma vez tomavam 401 juntos e cada
   * um chamava /refresh: o primeiro rotacionava o token e os seguintes chegavam ao
   * servidor com o valor antigo. O backend trata reapresentação como vazamento e revoga
   * <b>todas</b> as sessões do usuário, então o que era proteção contra roubo de token
   * virava logout do usuário legítimo a cada expiração.
   */
  public refresh(): Observable<TokenResponse> {
    this.refreshEmVoo ??= from(this.renovarSerializado()).pipe(
      switchMap((resposta) => from(this.abrirSessao(resposta))),
      // Libera o slot no fim (sucesso ou erro) para que a próxima expiração do
      // access token rode uma renovação nova em vez de repetir esta.
      finalize(() => (this.refreshEmVoo = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshEmVoo;
  }

  /**
   * Garante que só uma renovação ocorra por vez em <b>todo o navegador</b>, e não apenas
   * nesta aba.
   *
   * <p>O campo {@code refreshEmVoo} vive na instância do serviço, ou seja, uma por aba.
   * Duas abas paradas além da expiração e reativadas juntas mandavam dois {@code /refresh}
   * em paralelo: o primeiro rotacionava o cookie e o segundo chegava com o valor antigo,
   * que o servidor — corretamente — lê como cópia vazada e responde revogando todas as
   * sessões. As duas abas caíam.
   *
   * <p>A trava do Web Locks é compartilhada por todas as abas da mesma origem, então a
   * segunda espera. Serializar basta: quando ela finalmente roda, o cookie já é o novo
   * (o navegador aplica o {@code Set-Cookie} antes de a promessa da primeira resolver),
   * então o que sai é uma rotação legítima e não uma reapresentação.
   *
   * <p>O Web Locks exige contexto seguro — HTTPS ou localhost, que cobre produção e o
   * dev-server. Onde não existir, sobra a dedup por aba, que já resolve o caso comum.
   */
  private async renovarSerializado(): Promise<TokenResponse> {
    const chamar = () =>
      firstValueFrom(
        this.http.post<TokenResponse>(`${this.api}/refresh`, {}, { withCredentials: true }),
      );

    const travas: LockManager | undefined = navigator.locks;
    if (!travas) return chamar();

    // O await desaninha: a tipagem de request() não desembrulha a promessa do callback.
    return await travas.request(TRAVA_RENOVACAO, chamar);
  }

  public async logout(): Promise<void> {
    // Sempre avisa o servidor, mesmo sem access token em memória. O que precisa ser
    // revogado é o refresh token, que vive no cookie HttpOnly e que o cliente não vê —
    // e é justamente quando o access token falta (expirou com a aba parada, ou a página
    // foi recarregada e a sessão ainda não voltou) que o cookie segue válido por até 7
    // dias. O backend aceita o logout só com o cookie. Melhor esforço: falha de rede não
    // impede de limpar o estado local.
    this.http
      .post(`${this.api}/logout`, {}, { withCredentials: true })
      .subscribe({ error: () => {} });
    // O cache de dados é apagado ANTES de limpar a sessão. Se a limpeza falhar, o logout
    // termina mesmo assim e a recarga completa descarta o que ficou.
    const limpo = await this.cacheDados.limparDados();
    this.limparSessao();
    if (!limpo) this.cacheDados.recarregarPagina();
  }

  public get token(): string | null {
    return this.accessToken;
  }

  /** Atualiza os dados do usuário na sessão local após edição de perfil. */
  public atualizarUsuarioLocal(
    patch: Partial<Pick<Usuario, 'nome' | 'foto' | 'cargo' | 'precisaTrocarSenha'>>,
  ): void {
    const atual = this.usuarioLogado();
    if (!atual) return;
    const atualizado: Usuario = { ...atual, ...patch };
    localStorage.setItem(USUARIO_KEY, JSON.stringify(atualizado));
    this.usuarioLogado.set(atualizado);
  }

  /**
   * Grava a sessão. Se quem entra não é o último usuário deste aparelho, o cache de dados
   * do service worker é apagado antes de qualquer tela autenticada aparecer.
   */
  private async abrirSessao(resposta: TokenResponse): Promise<TokenResponse> {
    if (localStorage.getItem(ULTIMO_USUARIO_KEY) !== String(resposta.usuario.id)) {
      await this.cacheDados.limparDados();
    }
    this.guardarSessao(resposta);
    return resposta;
  }

  private guardarSessao(resposta: TokenResponse): void {
    const usuario: Usuario = {
      id: resposta.usuario.id,
      nome: resposta.usuario.nome,
      cargo: resposta.usuario.cargo,
      foto: resolverFoto(resposta.usuario.foto),
      role: resposta.usuario.role.toLowerCase() as RoleCliente,
      precisaTrocarSenha: resposta.usuario.precisaTrocarSenha,
    };
    this.accessToken = resposta.token;
    localStorage.setItem(USUARIO_KEY, JSON.stringify(usuario));
    localStorage.setItem(ULTIMO_USUARIO_KEY, String(usuario.id));
    this.usuarioLogado.set(usuario);
  }

  private limparSessao(): void {
    this.accessToken = null;
    localStorage.removeItem(USUARIO_KEY);
    localStorage.removeItem(ULTIMO_USUARIO_KEY);
    this.usuarioLogado.set(null);
  }

  private lerUsuarioSalvo(): Usuario | null {
    try {
      const salvo = localStorage.getItem(USUARIO_KEY);
      return salvo ? (JSON.parse(salvo) as Usuario) : null;
    } catch {
      return null;
    }
  }
}
