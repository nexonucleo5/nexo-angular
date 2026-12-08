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