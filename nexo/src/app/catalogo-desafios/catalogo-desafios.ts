import { Component, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminService } from '../api/admin.service';
import { DesafioAdminDTO } from '../core/api.models';

/**
 * Desafios do catálogo: lista e publicação. Não há ordem a ajustar nem exclusão,
 * pelo mesmo motivo do catálogo de conteúdos (o registro de quem já fez mede a retenção).
 */
import { NxExagero } from '../core/nx-exagero';
import { NxPulso } from '../core/nx-pulso';
import { TrocaIcone } from '../icone/troca-icone';
import { carregandoComAtraso } from '../core/carregando-atraso';
@Component({
  selector: 'app-catalogo-desafios',
  standalone: true,
  imports: [NgClass, RouterLink, NxExagero, NxPulso, TrocaIcone],
  templateUrl: './catalogo-desafios.html',
  styleUrl: './catalogo-desafios.scss',
})
export class CatalogoDesafios {
  private readonly admin = inject(AdminService);

  readonly desafios = signal<DesafioAdminDTO[]>([]);
  readonly carregando = signal(true);
  /** Indicador só depois de 150 ms e por ao menos 300 ms (D-5). */
  readonly carregandoVisivel = carregandoComAtraso(this.carregando);
  readonly erro = signal(false);
  readonly acaoEmCurso = signal<number | null>(null);
  readonly acaoErro = signal<string | null>(null);
  readonly acaoSucesso = signal<string | null>(null);

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.admin.desafios().subscribe({
      next: (lista) => {
        this.desafios.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  alternarPublicado(d: DesafioAdminDTO): void {
    this.acaoEmCurso.set(d.id);
    this.acaoErro.set(null);
    this.acaoSucesso.set(null);
    this.admin.publicarDesafio(d.id, !d.publicado).subscribe({
      next: (atualizado) => {
        this.desafios.update((lista) => lista.map((x) => (x.id === atualizado.id ? atualizado : x)));
        this.acaoEmCurso.set(null);
        this.acaoSucesso.set(atualizado.publicado
          ? `"${atualizado.titulo}" voltou ao catálogo do aluno.`
          : `"${atualizado.titulo}" saiu do catálogo do aluno.`);
      },
      error: (erro) => {
        this.acaoEmCurso.set(null);
        this.acaoErro.set(erro?.error?.message ?? 'Não foi possível alterar o desafio.');
      },
    });
  }
}
