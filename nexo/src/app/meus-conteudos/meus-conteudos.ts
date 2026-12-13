import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConteudosProfessorService } from '../api/conteudos-professor.service';
import {
  ApiErro,
  ConteudoProfessorDTO,
  ConteudoProfessorRequest,
  MateriaDoProfessorDTO,
} from '../core/api.models';
import { fatiar } from '../core/paginacao-incremental';
import { NxRipple } from '../core/nx-ripple';

interface FormularioConteudo {
  titulo: string;
  resumo: string;
  texto: string;
  exemplo: string;
  minutos: number | null;
}

const LIMITES = { titulo: 255, resumo: 500, texto: 4000, exemplo: 1000 } as const;

/**
 * O professor publica e mantém o conteúdo das matérias que leciona. Vai ao ar na hora:
 * não há fila de aprovação. A tela só oferece as matérias dele, e o servidor confere de novo.
 */
@Component({
  selector: 'app-meus-conteudos',
  standalone: true,
  imports: [CommonModule, FormsModule, NxRipple],
  templateUrl: './meus-conteudos.html',
  styleUrl: './meus-conteudos.scss',
})
export class MeusConteudos {
  private readonly api = inject(ConteudosProfessorService);

  readonly limites = LIMITES;

  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly materias = signal<MateriaDoProfessorDTO[]>([]);
  readonly materiaId = signal<number | null>(null);
  readonly conteudos = signal<ConteudoProfessorDTO[]>([]);
  /** Cards de altura variável: paginação incremental (lote de 20) em vez de rolagem virtual. */
  readonly lotes = signal(1);
  readonly pagina = computed(() => fatiar(this.conteudos(), this.lotes()));
  readonly carregandoLista = signal(false);

  /** Id em edição; {@code null} com o formulário aberto significa conteúdo novo. */
  readonly editandoId = signal<number | null>(null);
  readonly formularioAberto = signal(false);
  readonly salvando = signal(false);
  readonly agindoEm = signal<number | null>(null);
  readonly mensagemErro = signal<string | null>(null);
  readonly mensagemSucesso = signal<string | null>(null);
  readonly errosCampo = signal<Record<string, string>>({});
  /** "Mais opções" do formulário (Resumo, Na prática e Tempo de leitura); abre sozinho se algum já tem valor ou erro. */
  readonly maisOpcoes = signal(false);

  form: FormularioConteudo = this.formularioVazio();

  readonly materiaAtual = computed(() => this.materias().find((m) => m.id === this.materiaId()) ?? null);
  readonly totalNoAr = computed(() => this.conteudos().filter((c) => c.publicado).length);

  constructor() {
    this.carregarMaterias();
  }

  carregarMaterias(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.api.materias().subscribe({
      next: (lista) => {
        this.materias.set(lista);
        this.carregando.set(false);
        if (lista.length > 0) this.escolherMateria(lista[0].id);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  escolherMateria(id: number | string): void {
    if (this.materiaId() !== Number(id)) this.lotes.set(1);
    this.materiaId.set(Number(id));
    this.fecharFormulario();
    this.limparMensagens();
    this.carregarLista();
  }

  private carregarLista(): void {
    const id = this.materiaId();
    if (id === null) return;
    this.carregandoLista.set(true);
    this.api.listar(id).subscribe({
      next: (lista) => {
        this.conteudos.set(lista);
        this.carregandoLista.set(false);
      },
      error: () => {
        this.carregandoLista.set(false);
        this.mensagemErro.set('Não foi possível carregar os conteúdos desta matéria. Confira a conexão e escolha a matéria de novo.');
      },
    });
  }

  carregarMais(): void {
    this.lotes.update((n) => n + 1);
  }

  novo(): void {
    this.limparMensagens();
    this.editandoId.set(null);
    this.form = this.formularioVazio();
    this.maisOpcoes.set(false);
    this.formularioAberto.set(true);
  }

  editar(c: ConteudoProfessorDTO): void {
    this.limparMensagens();
    this.editandoId.set(c.id);
    this.form = {
      titulo: c.titulo,
      resumo: c.resumo ?? '',
      texto: c.texto,
      exemplo: c.exemplo ?? '',
      minutos: c.minutos || null,
    };
    this.maisOpcoes.set(!!(c.resumo || c.exemplo || c.minutos));
    this.formularioAberto.set(true);
  }

  alternarMaisOpcoes(): void {
    this.maisOpcoes.update((v) => !v);
  }
  fecharFormulario(): void {
    this.formularioAberto.set(false);
    this.editandoId.set(null);
    this.errosCampo.set({});
  }

  salvar(): void {
    const materiaId = this.materiaId();
    if (materiaId === null || this.salvando()) return;

    const erros = this.validar();
    this.errosCampo.set(erros);
    if (erros['resumo'] || erros['exemplo'] || erros['minutos']) this.maisOpcoes.set(true);
    if (Object.keys(erros).length > 0) return;

    const dados: ConteudoProfessorRequest = { materiaId, ...this.form };
    const id = this.editandoId();
    this.salvando.set(true);
    this.limparMensagens();

    const chamada = id === null ? this.api.criar(dados) : this.api.editar(id, dados);
    chamada.subscribe({
      next: (salvo) => {
        this.salvando.set(false);
        this.fecharFormulario();
        this.mensagemSucesso.set(
          id === null ? `“${salvo.titulo}” já está no ar para os alunos.` : `“${salvo.titulo}” foi atualizado.`,
        );
        this.carregarLista();
      },
      error: (erro: ApiErro) => {
        this.salvando.set(false);
        this.errosCampo.set(erro.fields ?? {});
        if (erro.fields?.['resumo'] || erro.fields?.['exemplo'] || erro.fields?.['minutos']) this.maisOpcoes.set(true);
        this.mensagemErro.set(erro.message || 'Não foi possível salvar o conteúdo. Confira a conexão e toque em salvar de novo.');
      },
    });
  }

  alternarPublicacao(c: ConteudoProfessorDTO): void {
    if (this.agindoEm() !== null) return;
    this.agindoEm.set(c.id);
    this.limparMensagens();
    this.api.publicar(c.id, !c.publicado).subscribe({
      next: (atualizado) => {
        this.conteudos.update((lista) => lista.map((x) => (x.id === atualizado.id ? atualizado : x)));
        this.agindoEm.set(null);
        this.mensagemSucesso.set(
          atualizado.publicado ? `“${atualizado.titulo}” voltou ao ar.` : `“${atualizado.titulo}” saiu do ar.`,
        );
      },
      error: (erro: ApiErro) => {
        this.agindoEm.set(null);
        this.mensagemErro.set(erro.message || 'Não foi possível alterar a publicação. Confira a conexão e tente de novo.');
      },
    });
  }

  private validar(): Record<string, string> {
    const erros: Record<string, string> = {};
    if (!this.form.titulo.trim()) erros['titulo'] = 'Informe o título.';
    else if (this.form.titulo.trim().length > LIMITES.titulo) erros['titulo'] = `Até ${LIMITES.titulo} caracteres.`;
    if (!this.form.texto.trim()) erros['texto'] = 'Escreva o conteúdo.';
    else if (this.form.texto.trim().length > LIMITES.texto) erros['texto'] = `Até ${LIMITES.texto} caracteres.`;
    if (this.form.resumo.trim().length > LIMITES.resumo) erros['resumo'] = `Até ${LIMITES.resumo} caracteres.`;
    if (this.form.exemplo.trim().length > LIMITES.exemplo) erros['exemplo'] = `Até ${LIMITES.exemplo} caracteres.`;
    if (this.form.minutos !== null && (this.form.minutos < 1 || this.form.minutos > 180)) {
      erros['minutos'] = 'Entre 1 e 180 minutos.';
    }
    return erros;
  }

  private formularioVazio(): FormularioConteudo {
    return { titulo: '', resumo: '', texto: '', exemplo: '', minutos: null };
  }

  private limparMensagens(): void {
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);
  }
}
