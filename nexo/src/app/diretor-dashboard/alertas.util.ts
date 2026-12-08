import { AlunoRiscoDTO, ProfessorMonitorDTO } from '../core/api.models';

export interface AlertaView {
  titulo: string;
  desc: string;
  tempo: string;
  nivel: 'alta' | 'media';
}

/**
 * Regras dos alertas do diretor, na ordem em que aparecem: Cadastros, Risco de Evasão,
 * Correções e Baixa Frequência. O painel (contagem) e a tela /alertas (lista) usam esta
 * mesma função, então os dois números nunca divergem.
 *
 * @param avisarCadastros liga/desliga o alerta de cadastros (Configurações → Notificações)
 */
export function montarAlertas(entrada: {
  risco: AlunoRiscoDTO[];
  docentes: ProfessorMonitorDTO[];
  cadastrosAguardando: number;
  avisarCadastros: boolean;
}): AlertaView[] {
  const { risco, docentes, cadastrosAguardando, avisarCadastros } = entrada;
  const alto = risco.filter((a) => a.risco === 'ALTO').length;
  const baixaFreq = risco.filter((a) => a.percentualFaltas > 40).length;
  const pendentes = docentes.reduce((s, p) => s + p.correcoesPendentes, 0);
  const alertas: AlertaView[] = [];
  if (cadastrosAguardando > 0 && avisarCadastros) {
    alertas.push({
      titulo: 'Cadastros Pendentes',
      desc: `${cadastrosAguardando} cadastro(s) de aluno aguardando aprovação em Inscrições`,
      tempo: 'Agora',
      nivel: 'media',
    });
  }
  if (alto > 0) {
    alertas.push({
      titulo: 'Risco de Evasão',
      desc: `${alto} aluno(s) com risco alto de evasão`,
      tempo: 'Agora',
      nivel: 'alta',
    });
  }
  if (pendentes > 0) {
    alertas.push({
      titulo: 'Correções Pendentes',
      desc: `${pendentes} correções aguardando os professores`,
      tempo: 'Hoje',
      nivel: pendentes > 20 ? 'alta' : 'media',
    });
  }
  if (baixaFreq > 0) {
    alertas.push({
      titulo: 'Baixa Frequência',
      desc: `${baixaFreq} aluno(s) com mais de 40% de faltas`,
      tempo: 'Hoje',
      nivel: 'alta',
    });
  }
  return alertas;
}
