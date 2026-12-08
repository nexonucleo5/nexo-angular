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
describe('fontes: ícones só pelo Sprite', () => {
  it('nenhum i-* em src/app fora do mapa e do resolvedor de ícones', () => {
    expect(quemCita(/\bbi-[a-z]/).filter((f) => !f.startsWith('icone/'))).toEqual([]);
  });
  it('nenhum <i class="bi"> nos templates', () => {
    expect(quemCita(/<i [^>]*class="[^"]*\bbi\b/)).toEqual([]);
  });
  it('styles.scss e os SCSS dos componentes não usam i-* nem a fonte bootstrap-icons', () => {
    const scss = arquivos(join(process.cwd(), 'src')).filter((f) => f.endsWith('.scss'));
    const citam = scss.filter((f) => /\bbi-[a-z]|bootstrap-icons/.test(readFileSync(f, 'utf8')));
    expect(citam).toEqual([]);
  });
});
describe('fontes: gráficos sob demanda', () => {
  it('Chart.js e ng2-charts só são importados em grafico/', () => {
    expect(quemCita(/from ['"](chart\.js|ng2-charts)['"]/).sort()).toEqual(['grafico/grafico-tipos.ts', 'grafico/grafico.ts']);
  });
  it('as telas usam <app-grafico> só dentro de @defer', () => {
    const fora = arquivos(RAIZ)
      .filter((f) => f.endsWith('.html'))
      .filter((f) => {
        const h = readFileSync(f, 'utf8');
        return h.includes('<app-grafico') && (h.match(/<app-grafico/g) ?? []).length !== (h.match(/@defer[^{]*\{\s*<app-grafico/g) ?? []).length;
      })
      .map((f) => relative(RAIZ, f).replaceAll('\\', '/'));
    expect(fora).toEqual([]);
  });
});