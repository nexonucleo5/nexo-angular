import { RoleCliente } from '../services/auth.service';
import { ITENS_DO_MENU } from './menu-itens';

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