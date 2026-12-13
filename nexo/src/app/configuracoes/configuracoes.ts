import { Component, ViewEncapsulation, computed, inject } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { SECOES_POR_PERFIL } from './config-secoes';
import { erroSalvarConfiguracao } from './settings-store';

/**
 * Tela única de /configuracoes: desenha as seções do perfil logado
 * (`SECOES_POR_PERFIL`). Sem encapsulamento porque os estilos de `settings-base`
 * valem para os componentes de seção, que são filhos desta tela.
 */
@Component({
  selector: 'app-configuracoes',
  imports: [NgComponentOutlet],
  templateUrl: './configuracoes.html',
  styleUrl: './settings-base.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Configuracoes {
  private readonly authService = inject(AuthService);
  /** Erro ao salvar um interruptor; o valor já voltou ao de antes (SPEC 6). */
  readonly erroSalvar = erroSalvarConfiguracao;
  readonly secoes = computed(() => SECOES_POR_PERFIL[this.authService.usuarioLogado()?.role ?? 'aluno']);
  readonly subtitulo = computed(() =>
    this.authService.usuarioLogado()?.role === 'diretor'
      ? 'Preferências funcionais do perfil do diretor'
      : 'Personalize como você interage com a plataforma',
  );
}
