import { Component, computed, inject, signal } from '@angular/core';
import { ConfiguracaoProfessorService } from '../../configuracao-professor/configuracao-professor.service';
import {
  AvaliacaoConfig,
  ProfessorNotificacoesConfig,
  ProfessorPrivacidadeConfig,
} from '../../configuracao-professor/configuracao-professor.model';
import { ConfigSwitch, ItemSwitch } from './config-switch';
import { SecaoCard } from './secao-card';

@Component({
  selector: 'app-secao-professor-notificacoes',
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
export class SecaoProfessorNotificacoes {
  private readonly config = inject(ConfiguracaoProfessorService);
  readonly valores = computed(() => this.config.settings().notificacoes);
  readonly itens: ItemSwitch<ProfessorNotificacoesConfig>[] = [
    { chave: 'novasEntregasAlunos', titulo: 'Novas entregas de alunos', descricao: 'Aviso quando um aluno envia uma atividade' },
    { chave: 'mensagensAlunosResponsaveis', titulo: 'Mensagens de alunos e responsáveis', descricao: 'Notificações de mensagens diretas' },
    { chave: 'lembreteCorrecaoPendente', titulo: 'Lembrete de correção pendente', descricao: 'Alertas de avaliações aguardando correção' },
    { chave: 'notificacoesEmail', titulo: 'Notificações por e-mail', descricao: 'Receber avisos no seu e-mail' },
  ];

  mudar(chave: keyof ProfessorNotificacoesConfig, marcado: boolean): void {
    this.config.updateSection('notificacoes', { [chave]: marcado } as Partial<ProfessorNotificacoesConfig>);
  }
}

@Component({
  selector: 'app-secao-professor-avaliacao',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Avaliação" icone="pencil" cor="pink-text">
      @for (i of itens; track i.chave) {
        <app-config-switch [titulo]="i.titulo" [descricao]="i.descricao"
          [marcado]="valores()[i.chave]" (alterou)="mudar(i.chave, $event)" />
      }
    </app-secao-card>
  `,
})
export class SecaoProfessorAvaliacao {
  private readonly config = inject(ConfiguracaoProfessorService);
  readonly valores = computed(() => this.config.settings().avaliacao);
  readonly itens: ItemSwitch<AvaliacaoConfig>[] = [
    { chave: 'sugestaoCorrecaoAutomatica', titulo: 'Sugestão de correção automática', descricao: 'Pré-corrige questões objetivas para sua revisão' },
    { chave: 'exibirNotasImediatamente', titulo: 'Exibir notas imediatamente', descricao: 'Alunos veem a nota assim que a correção termina' },
    { chave: 'permitirReenvioAtividade', titulo: 'Permitir reenvio de atividade', descricao: 'Alunos podem reenviar antes do prazo final' },
  ];

  mudar(chave: keyof AvaliacaoConfig, marcado: boolean): void {
    this.config.updateSection('avaliacao', { [chave]: marcado } as Partial<AvaliacaoConfig>);
  }
}

@Component({
  selector: 'app-secao-professor-disponibilidade',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Disponibilidade" icone="clock" cor="green-text">
      <app-config-switch titulo="Aceitar contato fora do horário"
        descricao="Receber mensagens fora do horário de atendimento"
        [marcado]="valores().aceitarContatoForaHorario"
        (alterou)="mudarContatoForaHorario($event)" />
      <div class="settings-item field-item">
        <div>
          <span>Horário de início</span>
          <small>Início do atendimento a alunos e responsáveis</small>
        </div>
        <input type="time" class="settings-input" [value]="valores().horarioInicio"
          (change)="mudarHorario('horarioInicio', $any($event.target).value)">
      </div>
      <div class="settings-item field-item">
        <div>
          <span>Horário de fim</span>
          <small>Fim do atendimento a alunos e responsáveis</small>
        </div>
        <input type="time" class="settings-input" [value]="valores().horarioFim"
          (change)="mudarHorario('horarioFim', $any($event.target).value)">
      </div>
      @if (erroHorario()) {
        <p class="settings-error">{{ erroHorario() }}</p>
      }
    </app-secao-card>
  `,
})
export class SecaoProfessorDisponibilidade {
  private readonly config = inject(ConfiguracaoProfessorService);
  readonly valores = computed(() => this.config.settings().disponibilidade);
  /** Mensagem de erro da validação início < fim (feedback imediato; backend reforça). */
  readonly erroHorario = signal<string | null>(null);

  mudarContatoForaHorario(marcado: boolean): void {
    this.config.updateSection('disponibilidade', { aceitarContatoForaHorario: marcado });
  }

  mudarHorario(campo: 'horarioInicio' | 'horarioFim', valor: string): void {
    const atual = this.valores();
    const inicio = campo === 'horarioInicio' ? valor : atual.horarioInicio;
    const fim = campo === 'horarioFim' ? valor : atual.horarioFim;
    if (!valor || inicio >= fim) {
      this.erroHorario.set('O horário de início deve ser anterior ao de fim.');
      return; // valor inválido não é persistido
    }
    this.erroHorario.set(null);
    this.config.updateSection('disponibilidade', { [campo]: valor });
  }
}

@Component({
  selector: 'app-secao-professor-privacidade',
  imports: [SecaoCard, ConfigSwitch],
  template: `
    <app-secao-card titulo="Privacidade" icone="eye" cor="orange-text" [apagado]="true">
      <app-config-switch titulo="Perfil visível para alunos"
        descricao="Alunos veem sua foto no chat. Desligado, aparece o avatar padrão"
        [marcado]="valores().perfilVisivelAlunos" (alterou)="mudar('perfilVisivelAlunos', $event)" />
    </app-secao-card>
  `,
})
export class SecaoProfessorPrivacidade {
  private readonly config = inject(ConfiguracaoProfessorService);
  readonly valores = computed(() => this.config.settings().privacidade);

  mudar(chave: keyof ProfessorPrivacidadeConfig, marcado: boolean): void {
    this.config.updateSection('privacidade', { [chave]: marcado } as Partial<ProfessorPrivacidadeConfig>);
  }
}
