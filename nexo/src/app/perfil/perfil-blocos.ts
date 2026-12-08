import { Type } from '@angular/core';
import { RoleCliente } from '../services/auth.service';
import { PerfilDiretor } from '../perfil-diretor/perfil-diretor';
import { PerfilProfessor } from '../perfil-professor/perfil-professor';
import { PerfilAlunoBloco } from './perfil-aluno-bloco';

/**
 * Blocos que a tela /perfil desenha abaixo do cabeçalho, por perfil.
 * O admin não tem bloco: só o cabeçalho (foto, nome, edição).
 */
export const BLOCOS_POR_PERFIL: Record<RoleCliente, readonly Type<unknown>[]> = {
  aluno: [PerfilAlunoBloco],
  professor: [PerfilProfessor],
  diretor: [PerfilDiretor],
  admin: [],
};
