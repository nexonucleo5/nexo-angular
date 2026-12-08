import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Icone, idDoSimbolo } from './icone';
import { MAPA_BI } from './mapa-bi';

// O projeto de teste não tem @types/node: o módulo entra por nome em variável (o vitest roda em Node).
const NODE_FS = 'node:fs';
const sprite: string = (await import(/* @vite-ignore */ NODE_FS)).readFileSync('src/assets/icones/nexo-icons.svg', 'utf8');

describe('MAPA_BI', () => {
  it('todo valor existe como símbolo no Sprite', () => {
    for (const [bi, ic] of Object.entries(MAPA_BI)) {
      expect(sprite, `${bi} -> ic-${ic}`).toContain(`id="ic-${ic}"`);
    }
  });
});

describe('idDoSimbolo', () => {
  it('aceita ic-x, x e bi-x', () => {
    expect(idDoSimbolo('ic-trend')).toBe('ic-trend');
    expect(idDoSimbolo('trend')).toBe('ic-trend');
    expect(idDoSimbolo('bi-graph-up')).toBe('ic-trend');
  });
  it('um bi-x sem mapa cai em ic-info, que existe no Sprite', () => {
    expect(idDoSimbolo('bi-nao-existe')).toBe('ic-info');
    expect(sprite).toContain('id="ic-info"');
  });
});

@Component({ imports: [Icone], template: '<svg app-icone nome="bi-fire" class="fs-4"></svg>' })
class Hospedeiro {}

describe('Icone', () => {
  it('desenha o <use> do símbolo e mantém a classe ic', () => {
    const f = TestBed.createComponent(Hospedeiro);
    f.detectChanges();
    const svg: SVGElement = f.nativeElement.querySelector('svg');
    expect(svg.classList.contains('ic')).toBe(true);
    expect(svg.classList.contains('fs-4')).toBe(true);
    expect(svg.querySelector('use')?.getAttribute('href')).toBe('assets/icones/nexo-icons.svg#ic-flame');
  });
});
