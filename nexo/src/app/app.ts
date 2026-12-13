import { CommonModule } from '@angular/common';
import { Component, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Menu } from './menu/menu';
import { MenuUsuario } from './menu-usuario/menu-usuario';
import { LogoNexo } from './logo-nexo/logo-nexo';
import { AvisoVersao } from './aviso-versao/aviso-versao';
import { ServicoDeAtualizacaoService } from './core/atualizacao.service';
import { instalarFeedbackDeToque } from './core/feedback-toque';
import { movimentoReduzido } from './core/nx-ripple';
import { AuthService } from './services/auth.service';
import { PerfilSettings, aplicarTema, temaSalvoEscuro } from './configuracoes/settings-store';
import { ConfiguracaoAlunoService } from './configuracao-aluno/configuracao-aluno.service';
import { servicoDoPerfil } from './configuracoes/servico-perfil';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    Menu,
    MenuUsuario,
    LogoNexo,
    AvisoVersao,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    '(document:keydown.escape)': 'fecharSeCobreATela()',
  },
})
export class App {
  public authService = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly atualizacao = inject(ServicoDeAtualizacaoService);

  /** Tema antes do login (cache compartilhado gravado pelo SettingsStore). */
  private readonly temaLocal = signal(temaSalvoEscuro());
  private readonly settingsAtivo = signal<PerfilSettings | null>(null);

  readonly temaEscuro = computed(() => this.settingsAtivo()?.isDarkMode() ?? this.temaLocal());

  /** Rota atual — o modo foco depende dela (ver {@link emAtividade}). */
  private readonly rotaAtual = signal('');

  /**
   * Telas que são "atividade": ler o conteúdo de uma disciplina e responder um
   * quiz. É só nelas que o modo foco esconde o menu.
   *
   * <p>A lista de matérias e a de desafios ficam de fora de propósito: elas são o
   * caminho ATÉ a atividade. Escondendo o menu nelas, o aluno com modo foco
   * ligado não tinha como chegar às matérias — precisava desligar o modo foco
   * para estudar, que é o contrário do que a configuração promete.
   */
  private readonly emAtividade = computed(() => {
    const url = this.rotaAtual().split('?')[0];
    return /^\/disciplina\/[^/]+/.test(url) || /^\/desafios\/[^/]+\/quiz/.test(url);
  });

  /** A configuração está ligada (só o aluno a tem). */
  private readonly modoFocoConfigurado = computed(() => {
    if (this.authService.usuarioLogado()?.role !== 'aluno') return false;
    return this.injector.get(ConfiguracaoAlunoService).settings().estudos.modoFoco;
  });

  /** Modo foco valendo agora — é o que o header usa para oferecer a saída. */
  readonly modoFoco = computed(() => this.modoFocoConfigurado() && this.emAtividade());

  sairDoModoFoco(): void {
    this.injector.get(ConfiguracaoAlunoService).updateSection('estudos', { modoFoco: false });
  }

  /**
   * Sidebar aberta. O botão dos 3 riscos existe em qualquer largura, mas a barra
   * se comporta de dois jeitos — os mesmos dois do styles.scss:
   *
   * - de 768px para cima ela empurra o conteúdo, que reflui ao lado;
   * - abaixo disso ela cobre a tela e é a própria navegação, porque não sobraria
   *   largura útil para os dois (ver o @media da seção 3.2).
   *
   * Começa aberta só onde sobra largura para os dois. Depois disso quem manda é
   * o botão: não há listener de resize porque reagir a ele desfaria a escolha
   * que a pessoa acabou de fazer no clique.
   */
  readonly menuAberto = signal(App.cabeLadoALado());

  private static cabeLadoALado(): boolean {
    return window.matchMedia('(min-width: 992px)').matches;
  }

  /** Largura em que a barra cobre a tela inteira em vez de empurrar. */
  private static cobreATela(): boolean {
    return window.matchMedia('(max-width: 767.98px)').matches;
  }

  constructor() {
    aplicarTema(this.temaLocal());
    this.atualizacao.iniciar();
    // Estado "pressionado" de botões no primeiro quadro do toque (SPEC 6); vale enquanto o App existir.
    instalarFeedbackDeToque(document);

    // Instancia o service de configurações do perfil logado: sincroniza com a
    // API (GET /api/configuracoes) e aplica tema/animações sem precisar
    // visitar a tela de configurações.
    effect(() => {
      const role = this.authService.usuarioLogado()?.role ?? null;
      this.settingsAtivo.set(role ? untracked(() => servicoDoPerfil(this.injector, role)) : null);

      // O modo foco é uma configuração do aluno, mas a classe mora no <body> e
      // sobrevive à troca de sessão. Sem limpar aqui, um aluno com o modo ligado
      // deixava o próximo perfil sem barra lateral — e sem a tela de estudos do
      // aluno para desligar, ninguém conseguia mais trazê-la de volta.
      // A classe do modo foco é reavaliada pelo effect abaixo; sair da sessão de
      // aluno derruba modoFocoConfigurado() e ela cai junto.
    });

    // Entrou ou saiu, a barra volta ao padrão da largura atual.
    effect(() => {
      this.authService.usuarioLogado();
      untracked(() => this.menuAberto.set(App.cabeLadoALado()));
    });

    // No celular a barra cobre a tela, então tocar num link precisa fechá-la —
    // senão a tela recém-aberta fica atrás dela. Onde ela empurra, fica aberta
    // de propósito: não cobre nada e serve para ir direto à próxima tela.
    this.rotaAtual.set(this.router.url);
    this.router.events
      .pipe(filter((evento) => evento instanceof NavigationEnd))
      .subscribe((evento) => {
        this.rotaAtual.set((evento as NavigationEnd).urlAfterRedirects);
        if (App.cobreATela()) this.menuAberto.set(false);
      });

    // Modo foco: liga só quando a configuração está ativa E a tela é uma
    // atividade. Fica aqui, e não no service de configurações, porque depende da
    // rota — e o service não conhece o router.
    effect(() => {
      document.body.classList.toggle('modo-foco-ativo', this.modoFoco());
    });

    // Trava o scroll do fundo enquanto a barra cobre a tela: sem isso o dedo que
    // quer rolar a lista de links rola a página atrás dela. A classe só tem
    // efeito dentro do @media do celular (seção 3.2), então uma janela
    // redimensionada para o desktop nunca fica com o body preso.
    effect(() => {
      document.body.classList.toggle('menu-travado', this.menuAberto());
    });
  }

  /**
   * Antecipação (SPEC 7): ao abrir, o painel recua um pouco (`--nx-dist-1`, 100 ms) antes de
   * deslizar. É só a classe `.menu-abrindo`: `menuAberto` muda no mesmo toque e o deslize
   * não espera o recuo. Sai no `animationend` do recuo, ao fechar, ou nem entra com
   * movimento reduzido.
   */
  readonly menuAbrindo = signal(false);
  alternarMenu(): void {
    const abrir = !this.menuAberto();
    this.menuAberto.set(abrir);
    this.menuAbrindo.set(abrir && !movimentoReduzido());
  }
  fecharMenu(): void {
    this.menuAberto.set(false);
    this.menuAbrindo.set(false);
  }
  aoTerminarAnimacao(ev: AnimationEvent): void {
    if (ev.animationName === 'nx-antecipa') this.menuAbrindo.set(false);
  }

  /**
   * Esc só fecha onde a barra cobre a tela — ali ela prende quem está no
   * teclado. Onde ela empurra é um painel de navegação; fechá-la no Esc
   * derrubaria a navegação de quem só queria sair de um campo de busca.
   */
  fecharSeCobreATela(): void {
    if (App.cobreATela()) this.fecharMenu();
  }

  alternarTema(): void {
    const ativo = this.settingsAtivo();
    if (ativo) {
      // Persiste na seção Aparência do perfil (localStorage + PATCH na API)
      ativo.alternarTema();
      return;
    }
    this.temaLocal.update((escuro) => !escuro);
    aplicarTema(this.temaLocal());
  }
}
