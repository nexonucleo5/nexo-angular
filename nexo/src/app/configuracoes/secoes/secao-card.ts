import { Component, input } from '@angular/core';

/** Cartão de uma seção de configurações: título com ícone e o conteúdo projetado. */
@Component({
  selector: 'app-secao-card',
  template: `
    <div class="content-card settings-card">
      <h2 class="section-card-title">
        @if (iconeBi()) {
          <i [class]="'bi bi-' + iconeBi() + ' title-icon ' + cor()"></i>
        } @else {
          <span [class.ic-off]="apagado()">
            <svg class="ic title-icon" [class]="cor()" aria-hidden="true"><use [attr.href]="'assets/icones/nexo-icons.svg#ic-' + icone()"></use></svg>
          </span>
        }
        {{ titulo() }}
      </h2>
      <ng-content />
    </div>
  `,
})
export class SecaoCard {
  readonly titulo = input.required<string>();
  /** Nome do símbolo no sprite, sem o prefixo `ic-`. */
  readonly icone = input('');
  /** Ícone do Bootstrap Icons, só para os que o sprite ainda não tem. */
  readonly iconeBi = input('');
  /** Classe de cor do ícone (`purple-text`, `pink-text`...). */
  readonly cor = input('purple-text');
  /** Ícone esmaecido pela regra global `.ic-off`. */
  readonly apagado = input(false);
}
