import { Component, computed, inject } from '@angular/core';
import { ConfiguracaoAlunoService } from '../../configuracao-aluno/configuracao-aluno.service';
import {
  AcessibilidadeConfig,
  AlunoNotificacoesConfig,
  AlunoPrivacidadeConfig,
  EstudosConfig,
  GamificacaoConfig,
} from '../../configuracao-aluno/configuracao-aluno.model';
import { LeituraVozService, VELOCIDADES_VOZ } from '../../core/leitura-voz.service';
import { ConfigSwitch, ItemSwitch } from './config-switch';
import { SecaoCard } from './secao-card';

@Component({
  selector: 'app-secao-aluno-notificacoes',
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
export class SecaoAlunoNotificacoes {
  private readonly config = inject(ConfiguracaoAlunoService);
  readonly valores = computed(() => this.config.settings().notificacoes);
  readonly itens: ItemSwitch<AlunoNotificacoesConfig>[] = [
    { chave: 'avisoTarefasNovas', titulo: 'Aviso de tarefas novas', descricao: 'Receba alertas quando novas tarefas forem publicadas' },
    { chave: 'lembretesPrazos', titulo: 'Lembretes de prazos', descricao: 'Alertas antes do vencimento de atividades' },
    { chave: 'mensagensProfessores', titulo: 'Mensagens de professores', descricao: 'Notificações de mensagens diretas' },
    { chave: 'notificacoesEmail', titulo: 'Notificações por e-mail', descricao: 'Receber avisos no seu e-mail' },
  ];

  mudar(chave: keyof AlunoNotificacoesConfig, marcado: boolean): void {
    this.config.updateSection('notificacoes', { [chave]: marcado } as Partial<AlunoNotificacoesConfig>);
    if (chave === 'avisoTarefasNovas' && marcado) {
      this.config.notificar('Nova tarefa!', 'Uma nova atividade foi publicada.');
    }
  }
}

@Component({
  selector: 'app-secao-aluno-gamificacao',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Gamificação" iconeBi="controller" cor="pink-text">
      @for (i of itens; track i.chave) {
        <app-config-switch [titulo]="i.titulo" [descricao]="i.descricao"
          [marcado]="valores()[i.chave]" (alterou)="mudar(i.chave, $event)" />
      }
    </app-secao-card>
  `,
})
export class SecaoAlunoGamificacao {
  private readonly config = inject(ConfiguracaoAlunoService);
  readonly valores = computed(() => this.config.settings().gamificacao);
  readonly itens: ItemSwitch<GamificacaoConfig>[] = [
    { chave: 'exibirXpTempoReal', titulo: 'Exibir XP em tempo real', descricao: 'Mostra ganhos de XP durante atividades' },
    { chave: 'animacoesConquista', titulo: 'Animações de conquista', descricao: 'Mostrar efeitos ao desbloquear badges' },
    { chave: 'rankingTurma', titulo: 'Ranking da turma', descricao: 'Mostrar o quadro de ranking no seu painel' },
  ];

  mudar(chave: keyof GamificacaoConfig, marcado: boolean): void {
    this.config.updateSection('gamificacao', { [chave]: marcado } as Partial<GamificacaoConfig>);
  }
}

@Component({
  selector: 'app-secao-aluno-estudos',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Estudos" icone="book" cor="green-text">
      @for (i of itens; track i.chave) {
        <app-config-switch [titulo]="i.titulo" [descricao]="i.descricao"
          [marcado]="valores()[i.chave]" (alterou)="mudar(i.chave, $event)" />
      }
    </app-secao-card>
  `,
})
export class SecaoAlunoEstudos {
  private readonly config = inject(ConfiguracaoAlunoService);
  readonly valores = computed(() => this.config.settings().estudos);
  readonly itens: ItemSwitch<EstudosConfig>[] = [
    { chave: 'modoFoco', titulo: 'Modo foco', descricao: 'Remove distrações durante atividades' },
    { chave: 'autoAvancarTarefas', titulo: 'Auto avançar tarefas', descricao: 'Ir automaticamente para próxima atividade' },
    { chave: 'lembreteEstudoDiario', titulo: 'Lembrete de estudo diário', descricao: 'Notificação para manter sua sequência' },
  ];

  mudar(chave: keyof EstudosConfig, marcado: boolean): void {
    this.config.updateSection('estudos', { [chave]: marcado } as Partial<EstudosConfig>);
  }
}

@Component({
  selector: 'app-secao-aluno-acessibilidade',
  imports: [SecaoCard, ConfigSwitch],
  styles: `.velocidade-voz { width: auto; min-width: 120px; flex-shrink: 0; }`,
  template: `
    <app-secao-card titulo="Acessibilidade" iconeBi="universal-access" cor="teal-text">
      <app-config-switch titulo="Fonte ampliada" descricao="Aumenta o tamanho do texto em toda a plataforma"
        [marcado]="valores().fonteAmpliada" (alterou)="mudar('fonteAmpliada', $event)" />
      <app-config-switch titulo="Alto contraste" descricao="Reforça o contraste de textos e bordas"
        [marcado]="valores().altoContraste" (alterou)="mudar('altoContraste', $event)" />
      <app-config-switch titulo="Leitura em voz alta"
        descricao='Mostra um botão "Ouvir" nos conteúdos e nas perguntas dos desafios'
        [marcado]="valores().leituraVozAlta" (alterou)="mudar('leituraVozAlta', $event)">
        @if (leituraVoz.semVozNoAparelho()) {
          <small class="text-warning d-block mt-1">
            Este aparelho não tem voz em português instalada, então o botão não vai aparecer.
            Instale uma voz em português nas configurações de idioma ou de acessibilidade do sistema.
          </small>
        }
      </app-config-switch>
      @if (valores().leituraVozAlta && leituraVoz.suportado()) {
        <div class="settings-item toggle-item">
          <div>
            <span id="rotulo-velocidade-voz">Velocidade da leitura</span>
            <small>Vale nas próximas leituras e fica salva só neste aparelho</small>
          </div>
          <select class="form-select-custom velocidade-voz" aria-labelledby="rotulo-velocidade-voz"
            [value]="leituraVoz.velocidade()"
            (change)="mudarVelocidade($any($event.target).value)">
            @for (v of velocidades; track v) {
              <option [value]="v" [selected]="v === leituraVoz.velocidade()">{{ rotulo(v) }}</option>
            }
          </select>
        </div>
      }
    </app-secao-card>
  `,
})
export class SecaoAlunoAcessibilidade {
  private readonly config = inject(ConfiguracaoAlunoService);
  protected readonly leituraVoz = inject(LeituraVozService);
  readonly valores = computed(() => this.config.settings().acessibilidade);
  protected readonly velocidades = VELOCIDADES_VOZ;

  mudar(chave: keyof AcessibilidadeConfig, marcado: boolean): void {
    this.config.updateSection('acessibilidade', { [chave]: marcado } as Partial<AcessibilidadeConfig>);
  }

  rotulo(v: number): string {
    return v < 1 ? 'Devagar' : v > 1 ? 'Rápida' : 'Normal';
  }

  mudarVelocidade(valor: string): void {
    this.leituraVoz.definirVelocidade(Number(valor));
  }
}

@Component({
  selector: 'app-secao-aluno-privacidade',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Privacidade" icone="eye" cor="orange-text" [apagado]="true">
      @for (i of itens; track i.chave) {
        <app-config-switch [titulo]="i.titulo" [descricao]="i.descricao"
          [marcado]="valores()[i.chave]" (alterou)="mudar(i.chave, $event)" />
      }
    </app-secao-card>
  `,
})
export class SecaoAlunoPrivacidade {
  private readonly config = inject(ConfiguracaoAlunoService);
  readonly valores = computed(() => this.config.settings().privacidade);
  readonly itens: ItemSwitch<AlunoPrivacidadeConfig>[] = [
    { chave: 'perfilPublico', titulo: 'Perfil público', descricao: 'Outros alunos veem sua foto no ranking. Desligado, aparece o avatar padrão' },
    { chave: 'exibirNoRanking', titulo: 'Exibir no ranking', descricao: 'Seu nome e seu XP aparecem para os outros alunos. Desligado, você sai do ranking e fica sem posição' },
  ];

  mudar(chave: keyof AlunoPrivacidadeConfig, marcado: boolean): void {
    this.config.updateSection('privacidade', { [chave]: marcado } as Partial<AlunoPrivacidadeConfig>);
  }
}
