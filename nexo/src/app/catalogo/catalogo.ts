import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminService } from '../api/admin.service';
import { ConteudoAdminDTO, MateriaCatalogoDTO } from '../core/api.models';
import { executarOtimista } from '../core/acao-otimista';
import { TAMANHO_LOTE, fatiar } from '../core/paginacao-incremental';
import { NxRipple, movimentoReduzido } from '../core/nx-ripple';
import { Confirmacao } from '../core/confirmacao/confirmacao';
import { NxExagero } from '../core/nx-exagero';

/**
 * Catálogo de conteúdo: o que está no ar para o aluno, e em que ordem.
 *
 * <p>É a tela que dá sentido ao "sistema focado em aprendizado e retenção" — o
 * administrador tira do ar o que está errado, devolve o corrigido e ordena a
 * sequência em que o assunto é estudado.
 *
 * <p>Não há apagar de propósito: excluir um conteúdo levaria junto o registro de
 * quem já o concluiu, e é justamente esse registro que mede a retenção.
 */
import { NxPulso } from '../core/nx-pulso';
import { TrocaIcone } from '../icone/troca-icone';
import { carregandoComAtraso } from '../core/carregando-atraso';
@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NxRipple, NxExagero, NxPulso, TrocaIcone, Confirmacao],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.scss',
})
export class Catalogo {
  private readonly admin = inject(AdminService);
  private readonly route = inject(ActivatedRoute);


  readonly carregando = signal(true);
  /** Indicador só depois de 150 ms e por ao menos 300 ms (D-5). */
  readonly carregandoVisivel = carregandoComAtraso(this.carregando);
  readonly erro = signal(false);
  readonly materias = signal<MateriaCatalogoDTO[]>([]);
  readonly materiaSelecionadaId = signal<number | null>(null);

  readonly materiaSelecionada = computed(() =>
    this.materias().find((m) => m.id === this.materiaSelecionadaId()) ?? null,
  );

  readonly conteudos = signal<ConteudoAdminDTO[]>([]);
  /** Cards de altura variável: paginação incremental (lote de 20) em vez de rolagem virtual. */
  readonly lotes = signal(1);
  readonly pagina = computed(() => fatiar(this.conteudos(), this.lotes()));
  readonly carregandoConteudos = signal(false);


  readonly acaoEmCurso = signal<number | null>(null);
  readonly acaoErro = signal<string | null>(null);
  readonly acaoSucesso = signal<string | null>(null);
  /** Uma reordenação por vez: dois cliques rápidos mandariam duas listas e a segunda
   *  chegaria calculada sobre uma ordem que o servidor ainda não tinha. */
  readonly reordenando = signal(false);

  /** Vindo do painel (?materia=ID) a tela já abre na matéria que motivou o clique. */
  private readonly materiaPedida = Number(this.route.snapshot.queryParamMap.get('materia')) || null;

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.admin.catalogo().subscribe({
      next: (lista) => {
        this.materias.set(lista);
        this.carregando.set(false);
        const alvo = lista.find((m) => m.id === this.materiaPedida) ?? lista[0];
        if (alvo) this.selecionarMateria(alvo.id, true);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  /**
   * Abre a matéria e carrega os conteúdos dela.
   *
   * <p>Clicar de novo na matéria que já está aberta não vai ao servidor: a lista na tela
   * é a mesma que voltaria. Sem a guarda, cada clique repetido na barra lateral era um
   * GET e uma consulta ao banco para redesenhar conteúdo idêntico.
   *
   * @param forcar recarrega mesmo já estando selecionada — usado depois de reordenar e
   *   ao recarregar o catálogo, quando o que está na tela pode estar desatualizado.
   */
  selecionarMateria(id: number, forcar = false): void {
    if (!forcar && this.materiaSelecionadaId() === id && !this.carregandoConteudos()) {
      this.limparFeedback();
      return;
    }
    if (this.materiaSelecionadaId() !== id) this.lotes.set(1);
    this.materiaSelecionadaId.set(id);
    this.limparFeedback();
    this.carregandoConteudos.set(true);
    this.admin.conteudosDaMateria(id).subscribe({
      next: (lista) => {
        this.conteudos.set(lista);
        this.carregandoConteudos.set(false);
      },
      error: () => {
        this.carregandoConteudos.set(false);
        this.acaoErro.set('Não foi possível carregar os conteúdos desta matéria.');
      },
    });
  }

  // ── Publicação ────────────────────────────────────────────────────────────

  /**
   * Publicar e despublicar são reversíveis, então o selo e o botão mudam no mesmo
   * toque (SPEC 6). Se o servidor recusar, o conteúdo volta ao estado de antes e o
   * erro aparece em `role="alert"`.
   */
  /** Conteúdo cuja despublicação espera confirmação, e o botão que a pediu (volta o foco). */
  readonly confirmando = signal<{ c: ConteudoAdminDTO; botao: HTMLElement | null } | null>(null);

  /** Publicar é direto (e reversível no mesmo toque); despublicar tira da tela do aluno e pede confirmação. */
  aoClicarPublicar(c: ConteudoAdminDTO, ev: Event): void {
    if (c.publicado) this.confirmando.set({ c, botao: ev.currentTarget as HTMLElement | null });
    else this.alternarPublicadoConteudo(c);
  }

  confirmarDespublicar(): void {
    const alvo = this.confirmando();
    this.confirmando.set(null);
    const atual = alvo && this.conteudos().find((x) => x.id === alvo.c.id);
    if (atual?.publicado) this.alternarPublicadoConteudo(atual);
  }

  textoDaConfirmacao(c: ConteudoAdminDTO): string {
    return `"${c.titulo}" sai da tela do aluno. O progresso de quem já leu fica.`;
  }

  alternarPublicadoConteudo(c: ConteudoAdminDTO): void {
    const publicado = !c.publicado;
    this.limparFeedback();
    this.acaoEmCurso.set(c.id);
    executarOtimista<ConteudoAdminDTO[], ConteudoAdminDTO>({
      estado: this.conteudos,
      aplicar: (lista) => lista.map((x) => (x.id === c.id ? { ...x, publicado } : x)),
      reverter: (lista) => lista.map((x) => (x.id === c.id ? { ...x, publicado: c.publicado } : x)),
      chamada: () => this.admin.publicarConteudo(c.id, publicado),
      mensagemErro: (erro) =>
        (erro as { error?: { message?: string } } | null)?.error?.message ?? 'Não foi possível alterar o conteúdo. Ele voltou ao estado de antes.',
      erro: this.acaoErro,
      aoSucesso: (atualizado) => {
        this.conteudos.update((lista) => lista.map((x) => (x.id === atualizado.id ? atualizado : x)));
        this.acaoSucesso.set(atualizado.publicado
          ? `"${atualizado.titulo}" voltou para a tela do aluno.`
          : `"${atualizado.titulo}" saiu da tela do aluno — o progresso de quem já leu ficou.`);
      },
      aoFinalizar: () => {
        this.acaoEmCurso.set(null);
        this.atualizarContagemDaMateria();
      },
    });
    this.atualizarContagemDaMateria();
  }

  /** Mantém o contador da lista de matérias em dia sem recarregar o catálogo inteiro. */
  private atualizarContagemDaMateria(): void {
    const id = this.materiaSelecionadaId();
    if (id == null) return;
    const publicados = this.conteudos().filter((c) => c.publicado).length;
    this.materias.update((lista) =>
      lista.map((m) => (m.id === id ? { ...m, conteudosPublicados: publicados } : m)),
    );
  }

  // ── Ordem ─────────────────────────────────────────────────────────────────

  /**
   * Move um conteúdo uma posição e manda a lista inteira. O servidor recusa lista
   * parcial de propósito: a ordem é do conjunto, e mover um item desloca os outros.
   */
  readonly itemMovido = signal<{ id: number; recuo: 1 | -1 } | null>(null);

  aoTerminarAntecipacao(ev: AnimationEvent): void {
    if (ev.animationName === 'nx-antecipa-item') this.itemMovido.set(null);
  }

  mover(indice: number, direcao: -1 | 1): void {
    const materiaId = this.materiaSelecionadaId();
    const lista = [...this.conteudos()];
    const destino = indice + direcao;
    if (materiaId == null || destino < 0 || destino >= lista.length) return;

    [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
    // Aplica na tela antes da resposta: a seta precisa parecer instantânea, e um
    // erro devolve a ordem do servidor logo abaixo.
    const movido = lista[destino];
    // Antecipação (SPEC 7): o item movido recua um pouco no sentido contrário; a troca de ordem não espera.
    this.itemMovido.set(movimentoReduzido() ? null : { id: movido.id, recuo: direcao === -1 ? 1 : -1 });
    // Mantém o item movido visível mesmo que ele tenha descido para além do lote exibido.
    this.lotes.update((n) => Math.max(n, Math.floor(destino / TAMANHO_LOTE) + 1));
    this.conteudos.set(lista);
    this.limparFeedback();
    this.reordenando.set(true);

    this.admin.reordenar(materiaId, lista.map((c) => c.id)).subscribe({
      next: (ordenados) => {
        this.conteudos.set(ordenados);
        this.reordenando.set(false);
        // Antes a reordenação era silenciosa: sem confirmação, não dava para saber se salvou.
        this.acaoSucesso.set(`“${movido.titulo}” agora é o ${destino + 1}º na ordem do aluno.`);
      },
      error: (erro) => {
        this.reordenando.set(false);
        this.acaoErro.set(erro?.error?.message ?? 'Não foi possível salvar a nova ordem.');
        this.selecionarMateria(materiaId, true); // recarrega a ordem que o servidor tem
      },
    });
  }

  carregarMais(): void {
    this.lotes.update((n) => n + 1);
  }

  private limparFeedback(): void {
    this.acaoErro.set(null);
    this.acaoSucesso.set(null);
  }
}
