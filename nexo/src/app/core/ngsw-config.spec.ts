import ngsw from '../../../ngsw-config.json';

/** Converte o glob do ngsw em regex: `**` atravessa pastas, `*` não. */
function casa(padrao: string, url: string): boolean {
  const re = padrao
    .replace(/[.+^$|\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '.*');
  return new RegExp('^' + re + '$').test(url);
}

describe('ngsw-config.json', () => {
  const grupos = ngsw.dataGroups;
  const urls = grupos.flatMap((g) => g.urls);

  it('nenhum padrão do dataGroup casa com rotas sensíveis', () => {
    const sensiveis = [
      '/api/auth/login', '/api/auth/refresh', '/api/auth/me', '/api/auth/x',
      '/api/chat/anexos/1', '/api/chat/contatos', '/api/chat/5', '/api/fotos/1',
      '/api/aluno/notas', '/api/aluno/dashboard', '/api/materias', '/api/turmas/1/notas',
      '/api/turmas/1/frequencia', '/api/alunos/1/observacoes', '/api/auditoria/eventos',
      '/api/auditoria/sistema/logs', '/api/configuracoes',
    ];
    for (const s of sensiveis) {
      expect(urls.some((p) => casa(p, s)), s).toBe(false);
    }
  });

  it('só entra no cache a lista positiva (conteúdo de matéria)', () => {
    expect(urls).toEqual(['/api/materias/*/conteudos']);
    expect(casa(urls[0], '/api/materias/7/conteudos')).toBe(true);
    expect(casa(urls[0], '/api/materias/7/conteudos/extra')).toBe(false);
  });

  it('usa freshness com timeout de 3s, no máximo 1h e 50 respostas', () => {
    for (const g of grupos) {
      expect(g.cacheConfig.strategy).toBe('freshness');
      expect(g.cacheConfig.timeout).toBe('3s');
      expect(g.cacheConfig.maxAge).toMatch(/^(\d+m|1h)$/);
      expect(g.cacheConfig.maxSize).toBeLessThanOrEqual(50);
    }
  });

  it('prefetch só do essencial e navegação fora de /api', () => {
    const app = ngsw.assetGroups.find((g) => g.name === 'app')!;
    expect(app.installMode).toBe('prefetch');
    expect(app.resources.files).not.toContain('/*.js');
    expect(app.resources.files).not.toContain('/*.css');
    const lazy = ngsw.assetGroups.find((g) => g.name === 'lazy')!;
    expect(lazy.installMode).toBe('lazy');
    expect(lazy.updateMode).toBe('prefetch');
    expect(ngsw.navigationUrls).toContain('!/api/**');
  });
});
