import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NxRevela, RevelacaoRegistro, urlDaRede } from './nx-revela';

@Component({ imports: [NxRevela], template: `<img class="alvo" nxRevela [src]="src()" alt="x" />` })
class Hospedeiro {
  readonly src = signal('/api/fotos/1');
}

describe('diretiva nxRevela (D-4)', () => {
  beforeEach(() => TestBed.inject(RevelacaoRegistro));
  afterEach(() => document.documentElement.classList.remove('sem-animacoes'));

  async function montar(src = '/api/fotos/1') {
    const f = TestBed.createComponent(Hospedeiro);
    f.componentInstance.src.set(src);
    await f.whenStable();
    return f.nativeElement.querySelector('.alvo') as HTMLImageElement;
  }

  it('nasce recortada (pendente) até a imagem carregar', async () => {
    const img = await montar();
    expect(img.classList.contains('nx-revela-pendente')).toBe(true);
  });

  it('revela no load e tira a classe ao fim da transição', async () => {
    const img = await montar();
    img.dispatchEvent(new Event('load'));
    expect(img.classList.contains('nx-revela-ativa')).toBe(true);
    expect(img.classList.contains('nx-revela-pendente')).toBe(false);
    img.dispatchEvent(new Event('transitionend'));
    expect(img.classList.contains('nx-revela-ativa')).toBe(false);
  });

  it('revela uma vez por URL: a segunda exibição entra sem máscara', async () => {
    const a = await montar('/api/fotos/7');
    a.dispatchEvent(new Event('load'));
    expect(a.classList.contains('nx-revela-ativa')).toBe(true);
    TestBed.resetTestingModule();
    TestBed.inject(RevelacaoRegistro).marcar(new URL('/api/fotos/7', document.baseURI).href);
    const b = await montar('/api/fotos/7');
    b.dispatchEvent(new Event('load'));
    expect(b.classList.contains('nx-revela-ativa')).toBe(false);
    expect(b.classList.contains('nx-revela-pendente')).toBe(false);
  });

  it('não revela em erro e deixa a imagem visível', async () => {
    const img = await montar();
    img.dispatchEvent(new Event('error'));
    expect(img.classList.contains('nx-revela-ativa')).toBe(false);
    expect(img.classList.contains('nx-revela-pendente')).toBe(false);
  });

  it('com .sem-animacoes não recorta nem revela', async () => {
    document.documentElement.classList.add('sem-animacoes');
    const img = await montar();
    expect(img.classList.contains('nx-revela-pendente')).toBe(false);
    img.dispatchEvent(new Event('load'));
    expect(img.classList.contains('nx-revela-ativa')).toBe(false);
  });

  it('só imagens da rede entram: logo, assets e avatar padrão ficam de fora', () => {
    expect(urlDaRede('blob:http://x/abc')).toBe(true);
    expect(urlDaRede('data:image/png;base64,AA')).toBe(true);
    expect(urlDaRede('http://localhost/api/fotos/3')).toBe(true);
    expect(urlDaRede('http://localhost/assets/avatar-padrao.svg')).toBe(false);
    expect(urlDaRede('http://localhost/assets/imagensProjeto/logo.svg')).toBe(false);
    expect(urlDaRede('assets/avatar-padrao.svg')).toBe(false);
  });
});
