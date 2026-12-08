import { Type } from '@angular/core';
import { RoleCliente } from '../services/auth.service';
import { SecaoAparencia, SecaoConta } from './secoes/secoes-comuns';
import {
  SecaoAlunoAcessibilidade,
  SecaoAlunoEstudos,
  SecaoAlunoGamificacao,
  SecaoAlunoNotificacoes,
  SecaoAlunoPrivacidade,
} from './secoes/secoes-aluno';
import {
  SecaoProfessorAvaliacao,
  SecaoProfessorDisponibilidade,
  SecaoProfessorNotificacoes,
  SecaoProfessorPrivacidade,
} from './secoes/secoes-professor';
import {
  SecaoAdminCatalogo,
  SecaoAdminNotificacoes,
  SecaoDiretorGestao,
  SecaoDiretorNotificacoes,
} from './secoes/secoes-diretor-admin';

/**
 * Inventário das telas antigas `configuracao-*` (a ordem abaixo é a que elas tinham):
 *
 * - aluno (7): Notificações (4 interruptores), Gamificação (3), Estudos (3), Aparência (2),
 *   Acessibilidade (3 + velocidade da voz), Privacidade (2), Conta.
 * - professor (6): Notificações (4), Avaliação (3), Disponibilidade (1 interruptor + 2 horários),
 *   Aparência (2), Privacidade (1), Conta.
 * - diretor (4): Notificações (1), Gestão de cadastros (1), Aparência (2), Conta.
 * - admin (4): Notificações (4), Catálogo (1 interruptor + 1 número), Aparência (2), Conta.
 *
 * Idênticas entre os perfis: Aparência (campos e textos) e Conta (3 botões). As Notificações
 * têm o mesmo título, mas campos diferentes em cada perfil, e a Privacidade difere entre aluno
 * e professor; por isso essas ficam como componentes de cada perfil.
 * Diferença de texto que sumiu na unificação: o diretor escrevia "Modo escuro" (minúsculo).
 */
export interface SecaoConfig {
  id: string;
  titulo: string;
  componente: Type<unknown>;
}

export const SECOES_POR_PERFIL: Record<RoleCliente, readonly SecaoConfig[]> = {
  aluno: [
    { id: 'notificacoes', titulo: 'Notificações', componente: SecaoAlunoNotificacoes },
    { id: 'gamificacao', titulo: 'Gamificação', componente: SecaoAlunoGamificacao },
    { id: 'estudos', titulo: 'Estudos', componente: SecaoAlunoEstudos },
    { id: 'aparencia', titulo: 'Aparência', componente: SecaoAparencia },
    { id: 'acessibilidade', titulo: 'Acessibilidade', componente: SecaoAlunoAcessibilidade },
    { id: 'privacidade', titulo: 'Privacidade', componente: SecaoAlunoPrivacidade },
    { id: 'conta', titulo: 'Conta', componente: SecaoConta },
  ],
  professor: [
    { id: 'notificacoes', titulo: 'Notificações', componente: SecaoProfessorNotificacoes },
    { id: 'avaliacao', titulo: 'Avaliação', componente: SecaoProfessorAvaliacao },
    { id: 'disponibilidade', titulo: 'Disponibilidade', componente: SecaoProfessorDisponibilidade },
    { id: 'aparencia', titulo: 'Aparência', componente: SecaoAparencia },
    { id: 'privacidade', titulo: 'Privacidade', componente: SecaoProfessorPrivacidade },
    { id: 'conta', titulo: 'Conta', componente: SecaoConta },
  ],
  diretor: [
    { id: 'notificacoes', titulo: 'Notificações', componente: SecaoDiretorNotificacoes },
    { id: 'gestao', titulo: 'Gestão de cadastros', componente: SecaoDiretorGestao },
    { id: 'aparencia', titulo: 'Aparência', componente: SecaoAparencia },
    { id: 'conta', titulo: 'Conta', componente: SecaoConta },
  ],
  admin: [
    { id: 'notificacoes', titulo: 'Notificações', componente: SecaoAdminNotificacoes },
    { id: 'catalogo', titulo: 'Catálogo', componente: SecaoAdminCatalogo },
    { id: 'aparencia', titulo: 'Aparência', componente: SecaoAparencia },
    { id: 'conta', titulo: 'Conta', componente: SecaoConta },
  ],
};
