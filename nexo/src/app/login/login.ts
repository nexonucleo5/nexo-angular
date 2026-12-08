import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { ApiErro } from '../core/api.models';
import { aplicarTema, temaSalvoEscuro } from '../configuracoes/settings-store';
import { destinoInicial } from '../core/destino-inicial';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private fb          = inject(FormBuilder);
  private router      = inject(Router);
  private authService = inject(AuthService);
  private route       = inject(ActivatedRoute);

  /**
   * A mesma tela serve às três etapas (entrar, pedir o link, definir a senha nova): o visual
   * é idêntico e assim o SCSS não é duplicado. Quem escolhe é o {@code data.modo} da rota.
   */
  public modo: 'login' | 'esqueci' | 'redefinir' = this.route.snapshot.data['modo'] ?? 'login';

  public esqueciForm: FormGroup;
  public redefinirForm: FormGroup;
  /** Valor recebido por e-mail; lido da URL uma vez e tirado dela em seguida. */
  private tokenRecuperacao = '';

  public loginForm: FormGroup;
  public mostrarSenha    = false;
  readonly carregando = signal(false);
  readonly mensagemErro = signal('');
  readonly mensagemSucesso = signal('');

  /** Tema antes do login: mesma chave de cache que o App e o SettingsStore usam. */
  public temaEscuro = signal(temaSalvoEscuro());

  constructor() {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
    });
    this.esqueciForm = this.fb.group({
      login: ['', [Validators.required, Validators.minLength(3)]],
    });
    this.redefinirForm = this.fb.group({
      novaSenha: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(50)]],
      confirmar: ['', [Validators.required]],
    });

    if (this.modo === 'redefinir') {
      this.tokenRecuperacao = this.route.snapshot.queryParamMap.get('token') ?? '';
      // O link é uma credencial: sai da barra de endereço e do histórico assim que lido.
      this.router.navigate([], { replaceUrl: true, queryParams: {} });
      if (!this.tokenRecuperacao) {
        this.mensagemErro.set('❌ Este link está incompleto. Peça um novo.');
      }
    }
  }

  /** Pede o link. A mensagem é a mesma exista a conta ou não — de propósito. */
  public pedirLink(): void {
    if (this.esqueciForm.invalid) {
      this.esqueciForm.markAllAsTouched();
      this.mensagemErro.set('Informe o seu login para continuar.');
      return;
    }
    this.mensagemErro.set('');
    this.mensagemSucesso.set('');
    this.carregando.set(true);
    this.authService.esqueciSenha(this.esqueciForm.value.login.trim()).subscribe({
      next: () => {
        this.carregando.set(false);
        this.mensagemSucesso.set('✅ Se a conta tiver um e-mail de recuperação cadastrado, enviamos um link para ele. '
          + 'Ele vale por 30 minutos. Sem e-mail cadastrado, peça a redefinição ao diretor.');
        this.esqueciForm.reset();
      },
      error: (erro: ApiErro) => {
        this.carregando.set(false);
        this.mensagemErro.set(`❌ ${erro.message}`);
      },
    });
  }

  public definirNovaSenha(): void {
    const { novaSenha, confirmar } = this.redefinirForm.value;
    if (!this.tokenRecuperacao) {
      this.mensagemErro.set('❌ Este link está incompleto. Peça um novo.');
      return;
    }
    if (this.redefinirForm.invalid) {
      this.redefinirForm.markAllAsTouched();
      this.mensagemErro.set('A nova senha precisa ter entre 8 e 50 caracteres.');
      return;
    }
    if (novaSenha !== confirmar) {
      this.mensagemErro.set('A confirmação não corresponde à nova senha.');
      return;
    }
    this.mensagemErro.set('');
    this.carregando.set(true);
    this.authService.redefinirSenha(this.tokenRecuperacao, novaSenha).subscribe({
      next: () => {
        this.carregando.set(false);
        this.mensagemSucesso.set('✅ Senha redefinida! Entre com a senha nova...');
        this.redefinirForm.reset();
        setTimeout(() => this.router.navigate(['/login']), 1800);
      },
      error: (erro: ApiErro) => {
        this.carregando.set(false);
        // A política de senha manda a mensagem exata no campo; o resto cai na faixa.
        this.mensagemErro.set(`❌ ${erro.fields?.['novaSenha'] ?? erro.message}`);
      },
    });
  }

  public alternarTema(): void {
    this.temaEscuro.update((escuro) => !escuro);
    aplicarTema(this.temaEscuro());
  }

  public realizarLogin(): void {
    this.sincronizarCamposPreenchidos();
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.mensagemErro.set('Preencha o login e a senha para continuar.');
      return;
    }

    this.mensagemErro.set('');
    this.carregando.set(true);
    const { username, password } = this.loginForm.value;

    this.authService.login(username, password).subscribe({
      next: (resposta) => {
        this.carregando.set(false);
        // Senha provisória: o primeiro passo é trocá-la, antes de qualquer outra tela.
        const destino = destinoInicial({
          role: resposta.usuario.role.toLowerCase() as 'aluno' | 'professor' | 'diretor' | 'admin',
          precisaTrocarSenha: resposta.usuario.precisaTrocarSenha,
        });
        this.mensagemSucesso.set(resposta.usuario.precisaTrocarSenha
          ? '✅ Login realizado! Defina uma senha nova para continuar...'
          : '✅ Login realizado com sucesso! Redirecionando...');
        this.router.navigate([destino]);
      },
      error: (erro: ApiErro) => {
        this.carregando.set(false);
        this.mensagemErro.set(erro.status === 401
          ? '❌ Credenciais inválidas. Tente novamente.'
          : `❌ ${this.comEspera(erro)}`);
      },
    });
  }

  /**
   * Autopreenchimento do navegador (e automação de teste) pode pôr o valor no campo sem
   * disparar o evento que o Angular escuta: o campo aparece cheio e o formulário continua
   * vazio. Antes de validar, o que está na tela passa a valer.
   */
  private sincronizarCamposPreenchidos(): void {
    const campos: Array<[string, string]> = [['username', 'username'], ['password', 'password']];
    for (const [idCampo, controle] of campos) {
      const valorNaTela = (document.getElementById(idCampo) as HTMLInputElement | null)?.value ?? '';
      const ctrl = this.loginForm.get(controle);
      if (ctrl && valorNaTela && ctrl.value !== valorNaTela) ctrl.setValue(valorNaTela);
    }
  }

  /**
   * Num 429 o servidor diz quanto falta (Retry-After); mostrar o tempo poupa o usuário de
   * tentar de novo às cegas — cada tentativa dentro do bloqueio é inútil.
   */
  private comEspera(erro: ApiErro): string {
    const espera = erro.retryAfterSegundos;
    if (erro.status !== 429 || !espera) return erro.message;
    const tempo = espera < 60
      ? `${espera} segundo${espera === 1 ? '' : 's'}`
      : `${Math.ceil(espera / 60)} minuto${Math.ceil(espera / 60) === 1 ? '' : 's'}`;
    return `${erro.message.replace(/ em alguns minutos\.?$/, '.')} Aguarde cerca de ${tempo}.`;
  }
}
