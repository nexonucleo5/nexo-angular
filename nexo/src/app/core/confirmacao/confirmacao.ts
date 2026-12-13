import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, inject, input, output } from '@angular/core';

/**
 * Confirmação de ação rara ou difícil de desfazer (SPEC 17). O pai a renderiza com `@if`
 * e o Angular a remove depois da saída (`animate.leave`).
 *
 * - O foco entra em "Cancelar" (o caminho seguro), fica preso nos dois botões e,
 *   ao fechar, volta ao botão que abriu (`retornoFoco`, ou o que tinha foco ao abrir).
 * - Esc e o fundo escurecido cancelam.
 */
@Component({
  selector: 'app-confirmacao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmacao.html',
  styleUrl: './confirmacao.scss',
  host: { '(document:keydown)': 'aoTeclar($event)' },
})
export class Confirmacao implements OnDestroy {
  readonly titulo = input.required<string>();
  readonly texto = input('');
  readonly rotuloConfirmar = input('Confirmar');
  readonly rotuloCancelar = input('Cancelar');
  /** Botão que abriu a confirmação; recebe o foco de volta. */
  readonly retornoFoco = input<HTMLElement | null>(null);
  readonly confirmado = output<void>();
  readonly cancelado = output<void>();

  private readonly doc = inject(DOCUMENT);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly focoAoAbrir = this.doc.activeElement as HTMLElement | null;

  constructor() {
    afterNextRender(() => this.el.querySelector<HTMLElement>('[data-inicial]')?.focus());
  }

  aoTeclar(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      this.cancelado.emit();
      return;
    }
    if (ev.key !== 'Tab') return;
    const botoes = [...this.el.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    if (!botoes.length) return;
    const primeiro = botoes[0];
    const ultimo = botoes[botoes.length - 1];
    const ativo = this.doc.activeElement;
    if (!ativo || !this.el.contains(ativo)) {
      ev.preventDefault();
      primeiro.focus();
    } else if (ev.shiftKey && ativo === primeiro) {
      ev.preventDefault();
      ultimo.focus();
    } else if (!ev.shiftKey && ativo === ultimo) {
      ev.preventDefault();
      primeiro.focus();
    }
  }

  ngOnDestroy(): void {
    const alvo = this.retornoFoco() ?? this.focoAoAbrir;
    if (alvo && this.doc.contains(alvo)) alvo.focus();
  }
}
