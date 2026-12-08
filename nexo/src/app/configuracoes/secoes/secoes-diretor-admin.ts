import { Component, computed, inject } from '@angular/core';
import { ConfiguracaoDiretorService } from '../../configuracao-diretor/configuracao-diretor.service';
import {
  DiretorNotificacoesConfig,
  GestaoConfig,
} from '../../configuracao-diretor/configuracao-diretor.model';
import { ConfiguracaoAdminService } from '../../configuracao-admin/configuracao-admin.service';
import {
  AdminNotificacoesConfig,
  CatalogoConfig,
} from '../../configuracao-admin/configuracao-admin.model';
import { ConfigSwitch } from './config-switch';
import { SecaoCard } from './secao-card';

@Component({
  selector: 'app-secao-diretor-notificacoes',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Notificações" icone="bell" cor="purple-text">
      <app-config-switch titulo="Novos cadastros pendentes"
        descricao="Mostrar no dashboard quando há cadastros de aluno aguardando aprovação"
        [marcado]="valores().novosCadastrosPendentes" (alterou)="mudar('novosCadastrosPendentes', $event)" />
    </app-secao-card>
  `,
})
export class SecaoDiretorNotificacoes {
  private readonly config = inject(ConfiguracaoDiretorService);
  readonly valores = computed(() => this.config.settings().notificacoes);

  mudar(chave: keyof DiretorNotificacoesConfig, marcado: boolean): void {
    this.config.updateSection('notificacoes', { [chave]: marcado } as Partial<DiretorNotificacoesConfig>);
  }
}

@Component({
  selector: 'app-secao-diretor-gestao',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Gestão de cadastros" icone="file" cor="pink-text">
      <app-config-switch titulo="Exigir aprovação manual de cadastro de aluno"
        descricao="Regra da escola para todos os diretores. Quem solicita o cadastro não pode aprová-lo"
        [marcado]="valores().exigirAprovacaoManualAluno" (alterou)="mudar('exigirAprovacaoManualAluno', $event)" />
    </app-secao-card>
  `,
})
export class SecaoDiretorGestao {
  private readonly config = inject(ConfiguracaoDiretorService);
  readonly valores = computed(() => this.config.settings().gestao);

  mudar(chave: keyof GestaoConfig, marcado: boolean): void {
    this.config.updateSection('gestao', { [chave]: marcado } as Partial<GestaoConfig>);
  }
}

@Component({
  selector: 'app-secao-admin-notificacoes',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Notificações" icone="bell" cor="purple-text">
      @for (i of itens; track i.chave) {
        <app-config-switch [titulo]="i.titulo" [descricao]="i.descricao"
          [marcado]="valores()[i.chave]" (alterou)="mudar(i.chave, $event)" />
      }
    </app-secao-card>
  `,
})
export class SecaoAdminNotificacoes {
  private readonly config = inject(ConfiguracaoAdminService);
  readonly valores = computed(() => this.config.settings().notificacoes);
  readonly itens: { chave: keyof AdminNotificacoesConfig; titulo: string; descricao: string }[] = [
    { chave: 'novasContasCriadas', titulo: 'Novas contas criadas', descricao: 'Aviso quando uma conta de acesso é criada' },
    { chave: 'contasInativas', titulo: 'Contas inativas', descricao: 'Alerta de contas desativadas ou sem acesso há muito tempo' },
    { chave: 'conteudoDespublicado', titulo: 'Conteúdo fora do ar', descricao: 'Aviso quando um conteúdo ou desafio é despublicado' },
    { chave: 'notificacoesEmail', titulo: 'Notificações por e-mail', descricao: 'Receber avisos no seu e-mail' },
  ];

  mudar(chave: keyof AdminNotificacoesConfig, marcado: boolean): void {
    this.config.updateSection('notificacoes', { [chave]: marcado } as Partial<AdminNotificacoesConfig>);
  }
}

@Component({
  selector: 'app-secao-admin-catalogo',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Catálogo" icone="grid" cor="teal-text">
      <app-config-switch titulo="Publicar conteúdo novo automaticamente"
        descricao="Conteúdo recém-cadastrado já nasce visível para o aluno"
        [marcado]="valores().publicarConteudoNovoAutomaticamente"
        (alterou)="mudarPublicacao($event)" />
      <div class="settings-item field-item">
        <div>
          <span>Alerta de matéria com pouco conteúdo</span>
          <small>Abaixo deste número de conteúdos, a matéria vira alerta no painel</small>
        </div>
        <input type="number" min="1" class="settings-input input-texto"
          [value]="valores().avisarMateriaComMenosDeNConteudos"
          (change)="mudarLimite($any($event.target).value)">
      </div>
    </app-secao-card>
  `,
})
export class SecaoAdminCatalogo {
  private readonly config = inject(ConfiguracaoAdminService);
  readonly valores = computed(() => this.config.settings().catalogo);

  mudarPublicacao(marcado: boolean): void {
    this.config.updateSection('catalogo', { publicarConteudoNovoAutomaticamente: marcado } as Partial<CatalogoConfig>);
  }

  mudarLimite(valor: string): void {
    const limite = Number(valor);
    if (!Number.isFinite(limite) || limite < 1) return; // não persiste limite sem sentido
    this.config.updateSection('catalogo', { avisarMateriaComMenosDeNConteudos: limite });
  }
}
