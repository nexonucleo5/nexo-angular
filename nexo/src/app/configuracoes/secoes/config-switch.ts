import { Component, input, output } from '@angular/core';

/** Chaves de `T` cujo valor é booleano: as que viram um interruptor. */
export type ChaveBool<T> = { [K in keyof T]: T[K] extends boolean ? K : never }[keyof T] & string;

/** Descrição de um interruptor de uma seção de configurações. */
export interface ItemSwitch<T> {
  chave: ChaveBool<T>;
  titulo: string;
  descricao: string;
}

/** Linha com título, descrição e interruptor, repetida em todas as seções. */
@Component({
  selector: 'app-config-switch',
  template: `
    <div class="settings-item toggle-item">
      <div>
        <span>{{ titulo() }}</span>
        <small>{{ descricao() }}</small>
        <ng-content />
      </div>
      <input type="checkbox" role="switch" class="custom-switch" [checked]="marcado()"
        [attr.aria-checked]="marcado()"
        (change)="alterou.emit($any($event.target).checked)">
    </div>
  `,
})
export class ConfigSwitch {
  readonly titulo = input.required<string>();
  readonly descricao = input.required<string>();
  readonly marcado = input.required<boolean>();
  readonly alterou = output<boolean>();
}
