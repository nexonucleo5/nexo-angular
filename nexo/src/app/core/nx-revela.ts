import { Directive, ElementRef, Injectable, inject } from '@angular/core';
import { movimentoReduzido } from './nx-ripple';

/** URLs de imagem já reveladas na sessão: a segunda exibição da mesma URL entra sem máscara. */
@Injectable({ providedIn: 'root' })
export class RevelacaoRegistro {
  private readonly vistas = new Set<string>();
  jaRevelada(url: string): boolean {
    return this.vistas.has(url);
  }
  marcar(url: string): void {
    this.vistas.add(url);
  }
}

/** Imagem que não vem da rede (logo, avatar padrão, ícone do app): nunca é revelada. */
export function urlDaRede(url: string): boolean {
  if (!url || url.includes('avatar-padrao') || url.includes('/assets/') || url.startsWith('assets/')) return false;
  return /^(blob:|data:|https?:|\/)/.test(url);
}

/**
 * Revelar imagem com máscara (D-4). A imagem nasce recortada (`.nx-revela-pendente`) e, no
 * `load`, o `clip-path` abre da esquerda para a direita (`.nx-revela-ativa`). Uma vez por URL;
 * sem revelação em erro, em movimento reduzido ou para imagens que não vêm da rede. O espaço
 * é reservado pela caixa da imagem (largura e altura do avatar, `aspect-ratio` do anexo).
 * Só a primeira carga do elemento é revelada.
 */
@Directive({
  selector: 'img[nxRevela]',
  host: { '(load)': 'aoCarregar()', '(error)': 'aoFalhar()', '(transitionend)': 'aoTerminar($event)' },
})
export class NxRevela {
  private readonly img = inject<ElementRef<HTMLImageElement>>(ElementRef).nativeElement;
  private readonly registro = inject(RevelacaoRegistro);
  private pendente = !movimentoReduzido();

  constructor() {
    if (this.pendente) this.img.classList.add('nx-revela-pendente');
  }

  aoCarregar(): void {
    if (!this.pendente) return;
    this.pendente = false;
    const url = this.img.currentSrc || this.img.src;
    const revelar = urlDaRede(url) && !this.registro.jaRevelada(url) && !movimentoReduzido();
    if (!revelar) {
      this.img.classList.remove('nx-revela-pendente');
      return;
    }
    this.registro.marcar(url);
    void this.img.offsetWidth; // o recorte inicial é pintado antes da transição
    this.img.classList.add('nx-revela-ativa');
    this.img.classList.remove('nx-revela-pendente');
  }

  /** Erro: sem revelação; o alt, o placeholder ou o avatar padrão aparecem como sempre. */
  aoFalhar(): void {
    this.pendente = false;
    this.img.classList.remove('nx-revela-pendente');
  }

  aoTerminar(ev: Event): void {
    if (ev.target === this.img) this.img.classList.remove('nx-revela-ativa');
  }
}
