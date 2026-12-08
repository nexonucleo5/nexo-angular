import { RoleCliente } from '../services/auth.service';
import { SECOES_POR_PERFIL } from './config-secoes';

describe('SECOES_POR_PERFIL', () => {
  const esperado: Record<RoleCliente, number> = { aluno: 7, professor: 6, diretor: 4, admin: 4 };

  it.each(Object.keys(esperado) as RoleCliente[])('%s: quantidade de seções e ids únicos', (perfil) => {
    const secoes = SECOES_POR_PERFIL[perfil];
    expect(secoes).toHaveLength(esperado[perfil]);
    expect(new Set(secoes.map((s) => s.id)).size).toBe(secoes.length);
  });

  it.each(Object.keys(esperado) as RoleCliente[])('%s: tem Aparência e termina em Conta', (perfil) => {
    const ids = SECOES_POR_PERFIL[perfil].map((s) => s.id);
    expect(ids).toContain('aparencia');
    expect(ids.at(-1)).toBe('conta');
  });
});
