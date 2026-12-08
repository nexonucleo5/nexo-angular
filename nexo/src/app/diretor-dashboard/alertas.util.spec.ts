import { AlunoRiscoDTO, ProfessorMonitorDTO } from '../core/api.models';
import { montarAlertas } from './alertas.util';

const aluno = (risco: string, faltas: number) => ({ risco, percentualFaltas: faltas }) as unknown as AlunoRiscoDTO;
const docente = (pendentes: number) => ({ correcoesPendentes: pendentes }) as unknown as ProfessorMonitorDTO;
const vazio = { risco: [], docentes: [], cadastrosAguardando: 0, avisarCadastros: true };

describe('montarAlertas', () => {
  it('não gera alerta com listas vazias', () => {
    expect(montarAlertas(vazio)).toEqual([]);
  });

  it('cadastros aguardando geram alerta de nível médio', () => {
    const r = montarAlertas({ ...vazio, cadastrosAguardando: 3 });
    expect(r.map((a) => a.titulo)).toEqual(['Cadastros Pendentes']);
    expect(r[0].nivel).toBe('media');
  });

  it('esconde o alerta de cadastros com a configuração desligada', () => {
    expect(montarAlertas({ ...vazio, cadastrosAguardando: 3, avisarCadastros: false })).toEqual([]);
  });

  it('risco alto gera Risco de Evasão', () => {
    const r = montarAlertas({ ...vazio, risco: [aluno('ALTO', 0), aluno('BAIXO', 0)] });
    expect(r.map((a) => a.titulo)).toEqual(['Risco de Evasão']);
    expect(r[0].desc).toContain('1 aluno(s)');
  });

  it('correções: média até 20 e alta acima de 20', () => {
    expect(montarAlertas({ ...vazio, docentes: [docente(20)] })[0].nivel).toBe('media');
    expect(montarAlertas({ ...vazio, docentes: [docente(15), docente(6)] })[0].nivel).toBe('alta');
  });

  it('mais de 40% de faltas gera Baixa Frequência', () => {
    const r = montarAlertas({ ...vazio, risco: [aluno('BAIXO', 41), aluno('BAIXO', 40)] });
    expect(r.map((a) => a.titulo)).toEqual(['Baixa Frequência']);
    expect(r[0].desc).toContain('1 aluno(s)');
  });

  it('mantém a ordem Cadastros, Risco, Correções, Frequência', () => {
    const r = montarAlertas({
      risco: [aluno('ALTO', 50)], docentes: [docente(1)], cadastrosAguardando: 1, avisarCadastros: true,
    });
    expect(r.map((a) => a.titulo)).toEqual(['Cadastros Pendentes', 'Risco de Evasão', 'Correções Pendentes', 'Baixa Frequência']);
  });
});
