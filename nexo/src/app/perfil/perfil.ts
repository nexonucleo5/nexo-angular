import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule, NgComponentOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UsuariosService } from '../api/usuarios.service';
import { BLOCOS_POR_PERFIL } from './perfil-blocos';
import { FotoPerfil } from '../foto-perfil/foto-perfil';
import { Icone } from '../icone/icone';

import { NxPulso } from '../core/nx-pulso';
import { NxRevela } from '../core/nx-revela';
import { carregandoComAtraso } from '../core/carregando-atraso';
@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [NxRevela, CommonModule, NgComponentOutlet, FormsModule, FotoPerfil, Icone, NxPulso],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  private authService = inject(AuthService);
  private usuarios = inject(UsuariosService);
  private router = inject(Router);

  public usuarioLogado = this.authService.usuarioLogado;
  /** Blocos do perfil logado, abaixo do cabeçalho. */
  readonly blocos = computed(() => BLOCOS_POR_PERFIL[this.usuarioLogado()?.role ?? 'aluno']);

  // ── Edição de perfil ───────────────────────────────────────────────
  readonly editando = signal(false);
  readonly salvando = signal(false);
  /** Indicador só depois de 150 ms e por ao menos 300 ms (D-5). */
  readonly salvandoVisivel = carregandoComAtraso(this.salvando);
  readonly mensagem = signal('');
  formNome = '';

  alunoConfig = { escola: 'Colégio Nexo' };

  gerarEmail(nome: string): string {
    const partes = nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(' ');
    return `${partes[0]}.${partes[partes.length - 1]}@nexo.escola.com`;
  }

  abrirEdicao(): void {
    const u = this.usuarioLogado();
    if (!u) return;
    this.formNome = u.nome;
    this.mensagem.set('');
    this.editando.set(true);
  }

  /** A foto já foi trocada no servidor e na sessão; aqui só confirmamos na tela. */
  aoTrocarFoto(): void {
    this.mensagem.set('✅ Foto de perfil atualizada!');
    setTimeout(() => this.mensagem.set(''), 3000);
  }

  cancelarEdicao(): void {
    this.editando.set(false);
  }

  salvarPerfil(): void {
    if (!this.formNome.trim() || this.salvando()) return;
    this.salvando.set(true);
    this.usuarios.atualizarPerfil({ nome: this.formNome.trim() }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.editando.set(false);
        this.mensagem.set('✅ Perfil atualizado!');
        setTimeout(() => this.mensagem.set(''), 3000);
      },
      error: () => {
        this.salvando.set(false);
        this.mensagem.set('❌ Falha ao atualizar o perfil.');
      },
    });
  }

  irParaSenha(): void {
    this.router.navigate(['/trocar-senha']);
  }
}
