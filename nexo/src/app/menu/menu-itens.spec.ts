import { RoleCliente } from '../services/auth.service';
import { ITENS_DO_MENU, LIMITE_PRINCIPAIS, MENU_AGRUPADO } from './menu-itens';

// O projeto de teste não tem @types/node: o módulo entra por nome em variável (o vitest roda em Node).
const NODE_FS = 'node:fs';
const sprite: string = (await import(/* @vite-ignore */ NODE_FS)).readFileSync('src/assets/icones/nexo-icons.svg', 'utf8');

const PERFIS: RoleCliente[] = ['aluno', 'professor', 'diretor', 'admin'];

describe('ITENS_DO_MENU', () => {
  it.each(PERFIS)('%s tem itens', (perfil) => {
    expect(ITENS_DO_MENU[perfil].length).toBeGreaterThan(0);
  });

  it('professor tem Chat logo depois de Comunicação', () => {
    const rotas = ITENS_DO_MENU.professor.map((i) => i.rota);
    expect(rotas[rotas.indexOf('/comunicacao') + 1]).toBe('/mensagens');
  });

  it('só o admin tem Logs, em /logs (nome e IP de quem entrou são dele)', () => {
    for (const perfil of PERFIS) {
      const rotas = ITENS_DO_MENU[perfil].map((i) => i.rota);
      expect(rotas.includes('/logs'), perfil).toBe(perfil === 'admin');
      expect(rotas.includes('/auditoria'), perfil).toBe(false);
    }
  });

  it.each(PERFIS)('%s não repete rota', (perfil) => {
    const rotas = ITENS_DO_MENU[perfil].map((i) => i.rota);
    expect(new Set(rotas).size).toBe(rotas.length);
  });

  it.each(PERFIS)('%s só usa ícones que existem no Sprite', (perfil) => {
    for (const item of ITENS_DO_MENU[perfil]) {
      expect(sprite, `ic-${item.icone}`).toContain(`id="ic-${item.icone}"`);
    }
  });
});
describe('MENU_AGRUPADO (SPEC 21, Lei de Hick)', () => {
  it.each(PERFIS)('%s mostra no máximo 7 itens principais', (perfil) => {
    expect(MENU_AGRUPADO[perfil].principais.length).toBeLessThanOrEqual(7);
  });
  it.each(PERFIS)('%s: principais e "Mais" juntos são exatamente a lista original', (perfil) => {
    const g = MENU_AGRUPADO[perfil];
    const uniao = [...g.principais, ...g.mais].map((i) => i.rota).sort();
    expect(uniao).toEqual(ITENS_DO_MENU[perfil].map((i) => i.rota).sort());
  });
  it('diretor (11 itens) e professor (9) mostram 6 e agrupam o resto em "Mais"', () => {
    for (const perfil of ['diretor', 'professor'] as RoleCliente[]) {
      expect(MENU_AGRUPADO[perfil].principais.length).toBe(LIMITE_PRINCIPAIS);
      expect(MENU_AGRUPADO[perfil].mais.length).toBe(ITENS_DO_MENU[perfil].length - LIMITE_PRINCIPAIS);
    }
  });
  it('aluno e admin (6 itens) não ganham "Mais"', () => {
    expect(MENU_AGRUPADO.aluno.mais).toEqual([]);
    expect(MENU_AGRUPADO.admin.mais).toEqual([]);
  });
  it('o Chat fica à vista para o diretor e o professor', () => {
    expect(MENU_AGRUPADO.diretor.principais.some((i) => i.rota === '/mensagens')).toBe(true);
    expect(MENU_AGRUPADO.professor.principais.some((i) => i.rota === '/mensagens')).toBe(true);
  });
});
