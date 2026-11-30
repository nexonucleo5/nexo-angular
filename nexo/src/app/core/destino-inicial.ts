import type { RoleCliente, Usuario } from '../services/auth.service';

const PAINEL_POR_PAPEL: Record<RoleCliente, string> = {
  aluno: '/dashboards',
  professor: '/professor-dashboard',
  diretor: '/diretor-dashboards',
  admin: '/admin-dashboard',
};

/** Um único destino pós-login, usado pela tela e pelos guards. */
export function destinoInicial(usuario: Pick<Usuario, 'role' | 'precisaTrocarSenha'>): string {
  return usuario.precisaTrocarSenha ? '/trocar-senha' : PAINEL_POR_PAPEL[usuario.role];
}
