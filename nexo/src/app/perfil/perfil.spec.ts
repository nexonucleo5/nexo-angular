import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { UsuariosService } from '../api/usuarios.service';
import { AuthService, RoleCliente, Usuario } from '../services/auth.service';
import { Perfil } from './perfil';
import { BLOCOS_POR_PERFIL } from './perfil-blocos';
import { PerfilAlunoBloco } from './perfil-aluno-bloco';
import { PerfilProfessor } from '../perfil-professor/perfil-professor';
import { PerfilDiretor } from '../perfil-diretor/perfil-diretor';

describe('BLOCOS_POR_PERFIL', () => {
  it('um bloco por perfil esperado e nenhum para o admin', () => {
    expect(BLOCOS_POR_PERFIL.aluno).toEqual([PerfilAlunoBloco]);
    expect(BLOCOS_POR_PERFIL.professor).toEqual([PerfilProfessor]);
    expect(BLOCOS_POR_PERFIL.diretor).toEqual([PerfilDiretor]);
    expect(BLOCOS_POR_PERFIL.admin).toEqual([]);
  });
});

describe('Perfil: edição do nome', () => {
  let sessao: ReturnType<typeof signal<Usuario | null>>;
  let resposta: () => Observable<unknown>;

  function criar(role: RoleCliente = 'admin'): Perfil {
    sessao = signal<Usuario | null>({ id: 1, nome: 'Ana', cargo: 'Cargo', foto: '', role });
    const usuarios = {
      atualizarPerfil: (dados: { nome?: string }) => {
        const r = resposta();
        // o service real atualiza a sessão quando a chamada dá certo
        r.subscribe({ next: () => sessao.update((u) => (u ? { ...u, nome: dados.nome ?? u.nome } : u)), error: () => {} });
        return r;
      },
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuarioLogado: sessao } },
        { provide: UsuariosService, useValue: usuarios },
      ],
    });
    return TestBed.createComponent(Perfil).componentInstance;
  }

  it('sucesso: atualiza o nome na sessão, fecha a edição e confirma', () => {
    resposta = () => of({});
    const perfil = criar();
    perfil.abrirEdicao();
    perfil.formNome = '  Ana Maria ';
    perfil.salvarPerfil();
    expect(sessao()?.nome).toBe('Ana Maria');
    expect(perfil.editando()).toBe(false);
    expect(perfil.salvando()).toBe(false);
    expect(perfil.mensagem()).toContain('Perfil atualizado');
  });

  it('falha: mostra a mensagem, mantém o nome e deixa a edição aberta', () => {
    resposta = () => throwError(() => new Error('falhou'));
    const perfil = criar();
    perfil.abrirEdicao();
    perfil.formNome = 'Outro Nome';
    perfil.salvarPerfil();
    expect(sessao()?.nome).toBe('Ana');
    expect(perfil.editando()).toBe(true);
    expect(perfil.salvando()).toBe(false);
    expect(perfil.mensagem()).toContain('Falha ao atualizar');
  });

  it('nome em branco não chama o servidor', () => {
    let chamadas = 0;
    resposta = () => { chamadas++; return of({}); };
    const perfil = criar();
    perfil.abrirEdicao();
    perfil.formNome = '   ';
    perfil.salvarPerfil();
    expect(chamadas).toBe(0);
  });
});
