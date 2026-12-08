import { Injector } from '@angular/core';
import { RoleCliente } from '../services/auth.service';
import { ConfiguracaoAlunoService } from '../configuracao-aluno/configuracao-aluno.service';
import { ConfiguracaoProfessorService } from '../configuracao-professor/configuracao-professor.service';
import { ConfiguracaoDiretorService } from '../configuracao-diretor/configuracao-diretor.service';
import { ConfiguracaoAdminService } from '../configuracao-admin/configuracao-admin.service';
import { PerfilSettings } from './settings-store';

/** Service de configurações do perfil, pelo contrato comum. */
export function servicoDoPerfil(injector: Injector, role: RoleCliente): PerfilSettings {
  switch (role) {
    case 'professor':
      return injector.get(ConfiguracaoProfessorService);
    case 'diretor':
      return injector.get(ConfiguracaoDiretorService);
    case 'admin':
      return injector.get(ConfiguracaoAdminService);
    default:
      return injector.get(ConfiguracaoAlunoService);
  }
}
