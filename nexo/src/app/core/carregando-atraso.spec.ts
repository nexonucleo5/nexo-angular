import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { carregandoComAtraso } from './carregando-atraso';

@Component({ template: '' })
class Hospedeiro {
  readonly carregando = signal(false);
  readonly visivel = carregandoComAtraso(this.carregando);
}

describe('carregandoComAtraso (D-5)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  async function montar() {
    const f = TestBed.createComponent(Hospedeiro);
    TestBed.tick();
    const ligar = async (v: boolean) => {
      f.componentInstance.carregando.set(v);
      TestBed.tick();
    };
    return { c: f.componentInstance, ligar };
  }

  it('não liga antes de 150 ms e liga depois', async () => {
    const { c, ligar } = await montar();
    await ligar(true);
    vi.advanceTimersByTime(149);
    expect(c.visivel()).toBe(false);
    vi.advanceTimersByTime(2);
    expect(c.visivel()).toBe(true);
  });

  it('resposta antes de 150 ms nunca mostra indicador', async () => {
    const { c, ligar } = await montar();
    await ligar(true);
    vi.advanceTimersByTime(100);
    await ligar(false);
    vi.advanceTimersByTime(1000);
    expect(c.visivel()).toBe(false);
  });

  it('depois de ligado, fica ao menos 300 ms', async () => {
    const { c, ligar } = await montar();
    await ligar(true);
    vi.advanceTimersByTime(150);
    expect(c.visivel()).toBe(true);
    vi.advanceTimersByTime(50);
    await ligar(false);
    expect(c.visivel()).toBe(true);
    vi.advanceTimersByTime(249);
    expect(c.visivel()).toBe(true);
    vi.advanceTimersByTime(2);
    expect(c.visivel()).toBe(false);
  });

  it('nova espera durante o tempo mínimo mantém o indicador, sem piscar', async () => {
    const { c, ligar } = await montar();
    await ligar(true);
    vi.advanceTimersByTime(150);
    await ligar(false);
    await ligar(true);
    vi.advanceTimersByTime(1000);
    expect(c.visivel()).toBe(true);
    await ligar(false);
    vi.advanceTimersByTime(400);
    expect(c.visivel()).toBe(false);
  });
});
