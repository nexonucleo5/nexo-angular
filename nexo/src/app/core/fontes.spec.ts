import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(process.cwd(), 'src', 'app');

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho];
  });
}

/** Arquivos de código da aplicação (não specs) que citam o texto procurado. */
function quemCita(texto: RegExp): string[] {
  return arquivos(RAIZ)
    .filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'))
    .filter((f) => texto.test(readFileSync(f, 'utf8')))
    .map((f) => relative(RAIZ, f).replaceAll('\\', '/'));
}

describe('fontes: o tema tem um dono só', () => {
  it('`nexo_tema` aparece apenas em settings-store.ts', () => {
    expect(quemCita(/nexo_tema/)).toEqual(['configuracoes/settings-store.ts']);
  });

  it('`data-theme` aparece apenas em settings-store.ts e no logo (que só lê o atributo)', () => {
    expect(quemCita(/data-theme/).sort()).toEqual([
      'configuracoes/settings-store.ts',
      'logo-nexo/logo-nexo.html',
      'logo-nexo/logo-nexo.ts',
    ]);
  });
});
