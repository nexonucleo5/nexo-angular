import { RoleCliente } from '../services/auth.service';

/** Um link da barra lateral. `icone` é o id do Sprite sem o prefixo "ic-". */
export interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: string;
}

/**
 * Itens da barra lateral por Perfil, na ordem em que aparecem.
 * Para mudar o menu de um Perfil basta editar a lista dele aqui.
 */
export const ITENS_DO_MENU: Record<RoleCliente, readonly ItemMenu[]> = {
  aluno: [
    { rota: '/materias', rotulo: 'Matérias', icone: 'book' },
    { rota: '/desafios', rotulo: 'Desafios', icone: 'target' },
    { rota: '/meu-progresso', rotulo: 'Meu progresso', icone: 'bars' },
    { rota: '/dashboards', rotulo: 'Dashboard', icone: 'grid' },
    { rota: '/meus-niveis-notas', rotulo: 'Meus Níveis e Notas', icone: 'trend' },
    { rota: '/mensagens', rotulo: 'Chat', icone: 'chat' },
  ],
  professor: [
    { rota: '/professor-dashboard', rotulo: 'Dashboard', icone: 'grid' },
    { rota: '/diario-classe/frequencia', rotulo: 'Frequência', icone: 'check' },
    { rota: '/diario-classe/conteudo', rotulo: 'Conteúdo ministrado', icone: 'book' },
    { rota: '/avaliacao', rotulo: 'Avaliação', icone: 'file' },
    { rota: '/correcoes-pendentes', rotulo: 'Correções', icone: 'clock' },
    { rota: '/notas-engajamento', rotulo: 'Notas e Engajamento', icone: 'trend' },
    { rota: '/comunicacao', rotulo: 'Comunicação', icone: 'chat' },
    { rota: '/mensagens', rotulo: 'Chat', icone: 'chat' },
    { rota: '/meus-conteudos', rotulo: 'Meus Conteúdos', icone: 'book' },
  ],
  diretor: [
    { rota: '/diretor-dashboards', rotulo: 'Dashboard', icone: 'grid' },
    { rota: '/alertas', rotulo: 'Alertas', icone: 'alert' },
    { rota: '/evasao', rotulo: 'Gestão de Evasão', icone: 'user' },
    { rota: '/monitoramento', rotulo: 'Monitoramento Docente', icone: 'users' },
    { rota: '/mensagens', rotulo: 'Chat', icone: 'chat' },
    { rota: '/inscricoes', rotulo: 'Inscrições', icone: 'users' },
    { rota: '/relatorios', rotulo: 'Relatórios', icone: 'trend' },
    { rota: '/admin-dashboard', rotulo: 'Administração', icone: 'grid' },
    { rota: '/contas', rotulo: 'Contas de acesso', icone: 'users' },
    { rota: '/catalogo', rotulo: 'Catálogo', icone: 'file' },
    { rota: '/cadastro', rotulo: 'Cadastros', icone: 'user' },
  ],
  admin: [
    { rota: '/admin-dashboard', rotulo: 'Painel', icone: 'grid' },
    { rota: '/contas', rotulo: 'Contas', icone: 'shield' },
    { rota: '/catalogo', rotulo: 'Catálogo', icone: 'grid' },
    { rota: '/inscricoes', rotulo: 'Inscrições', icone: 'users' },
    { rota: '/cadastro', rotulo: 'Cadastros', icone: 'user' },
    { rota: '/logs', rotulo: 'Logs', icone: 'clock' },
  ],
};
/** Quantos itens ficam visíveis antes do grupo "Mais" (Lei de Hick: no máximo 7 escolhas). */
export const LIMITE_PRINCIPAIS = 6;
/** Rotas que ficam sempre à vista, por Perfil (as mais usadas). O que não está aqui vai para "Mais". */
const ROTAS_PRINCIPAIS: Partial<Record<RoleCliente, readonly string[]>> = {
  professor: [
    '/professor-dashboard',
    '/diario-classe/frequencia',
    '/diario-classe/conteudo',
    '/avaliacao',
    '/correcoes-pendentes',
    '/mensagens',
  ],
  diretor: ['/diretor-dashboards', '/alertas', '/evasao', '/monitoramento', '/mensagens', '/inscricoes'],
};
export interface MenuAgrupado {
  principais: readonly ItemMenu[];
  /** Itens sob o item "Mais"; vazio quando o Perfil cabe nos principais. */
  mais: readonly ItemMenu[];
}
/**
 * Menu como a tela o mostra: até 6 principais e o resto em "Mais". Nenhum item é removido:
 * principais + mais = ITENS_DO_MENU do Perfil, na ordem original.
 */
export const MENU_AGRUPADO: Record<RoleCliente, MenuAgrupado> = Object.fromEntries(
  (Object.keys(ITENS_DO_MENU) as RoleCliente[]).map((perfil) => {
    const itens = ITENS_DO_MENU[perfil];
    if (itens.length <= LIMITE_PRINCIPAIS + 1) return [perfil, { principais: itens, mais: [] }];
    const rotas = ROTAS_PRINCIPAIS[perfil] ?? itens.slice(0, LIMITE_PRINCIPAIS).map((i) => i.rota);
    return [
      perfil,
      {
        principais: itens.filter((i) => rotas.includes(i.rota)),
        mais: itens.filter((i) => !rotas.includes(i.rota)),
      },
    ];
  }),
) as Record<RoleCliente, MenuAgrupado>;