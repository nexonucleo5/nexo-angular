import { statusDaConexao } from './chat';

describe('statusDaConexao', () => {
  it('conectado vence', () => {
    expect(statusDaConexao(true, false)).toBe('Conectado');
    expect(statusDaConexao(true, true)).toBe('Conectado');
  });
  it('conectando quando ainda não abriu', () => {
    expect(statusDaConexao(false, true)).toBe('Conectando');
  });
  it('desconectado quando nada está em andamento', () => {
    expect(statusDaConexao(false, false)).toBe('Desconectado');
  });
});