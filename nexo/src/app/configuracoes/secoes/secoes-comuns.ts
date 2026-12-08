import { Component, Injector, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AparenciaConfig, PerfilSettings } from '../settings-store';
import { servicoDoPerfil } from '../servico-perfil';
import { ConfigSwitch } from './config-switch';
import { SecaoCard } from './secao-card';

/** Aparência: idêntica nos quatro perfis. É a única seção que mexe no tema, via settings-store. */
@Component({
  selector: 'app-secao-aparencia',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Aparência" icone="palette" cor="blue-text">
      <app-config-switch titulo="Modo Escuro" descricao="Alternar entre tema claro e escuro"
        [marcado]="aparencia().temaEscuro" (alterou)="mudar('temaEscuro', $event)" />
      <app-config-switch titulo="Animações da interface" descricao="Ativar transições e efeitos visuais"
        [marcado]="aparencia().animacoesInterface" (alterou)="mudar('animacoesInterface', $event)" />
    </app-secao-card>
  `,
})
export class SecaoAparencia {
  private readonly config: PerfilSettings = servicoDoPerfil(
    inject(Injector),
    inject(AuthService).usuarioLogado()?.role ?? 'aluno',
  );
  readonly aparencia = computed(() => this.config.settings().aparencia);

  mudar(chave: keyof AparenciaConfig, valor: boolean): void {
    this.config.updateSection('aparencia', { [chave]: valor });
  }
}

/** Conta: atalhos de edição de perfil, troca de senha e saída; idêntica nos quatro perfis. */
@Component({
  selector: 'app-secao-conta',
  imports: [SecaoCard],
  template: `
    <app-secao-card titulo="Conta" icone="user">
      <button class="btn btn-gradient w-100 mb-3" (click)="editarPerfil()">Editar perfil</button>
      <button class="btn btn-gradient w-100 mb-3" (click)="alterarSenha()">Alterar senha</button>
      <button class="btn btn-danger-soft w-100" (click)="encerrarSessao()">Encerrar sessão</button>
    </app-secao-card>
  `,
})
export class SecaoConta {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  editarPerfil(): void {
    this.router.navigate(['/perfil']);
  }

  alterarSenha(): void {
    this.router.navigate(['/trocar-senha']);
  }

  async encerrarSessao(): Promise<void> {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }
}
