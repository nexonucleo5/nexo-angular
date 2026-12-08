import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { INTERVALO_VERIFICACAO_MS, ServicoDeAtualizacaoService } from './atualizacao.service';

describe('ServicoDeAtualizacaoService', () => {
  let versoes: Subject<{ type: string }>;
  let irrecuperavel: Subject<unknown>;
  let sw: { isEnabled: boolean; versionUpdates: Subject<{ type: string }>; unrecoverable: Subject<unknown>; checkForUpdate: ReturnType<typeof vi.fn>; activateUpdate: ReturnType<typeof vi.fn> };

  function criar(habilitado = true) {
    versoes = new Subject();
    irrecuperavel = new Subject();
    sw = {
      isEnabled: habilitado,
      versionUpdates: versoes,
      unrecoverable: irrecuperavel,
      checkForUpdate: vi.fn(() => Promise.resolve(false)),
      activateUpdate: vi.fn(() => Promise.resolve(true)),
    };
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: sw }] });
    return TestBed.inject(ServicoDeAtualizacaoService);
  }

  it('VERSION_READY liga novaVersao', () => {
    const s = criar();
    s.iniciar();
    expect(s.novaVersao()).toBe(false);
    versoes.next({ type: 'VERSION_DETECTED' });
    expect(s.novaVersao()).toBe(false);
    versoes.next({ type: 'VERSION_READY' });
    expect(s.novaVersao()).toBe(true);
  });

  it('VERSION_INSTALLATION_FAILED e unrecoverable ligam falha', () => {
    const a = criar();
    a.iniciar();
    versoes.next({ type: 'VERSION_INSTALLATION_FAILED' });
    expect(a.falha()).toBe(true);
    TestBed.resetTestingModule();
    const b = criar();
    b.iniciar();
    irrecuperavel.next({});
    expect(b.falha()).toBe(true);
  });

  it('com o service worker desativado não assina nem verifica', () => {
    const s = criar(false);
    s.iniciar();
    expect(sw.checkForUpdate).not.toHaveBeenCalled();
    expect(versoes.observed).toBe(false);
  });

  it('sem SwUpdate (nenhum provider) não faz nada e não lança', () => {
    TestBed.configureTestingModule({});
    const s = TestBed.inject(ServicoDeAtualizacaoService);
    expect(() => s.iniciar()).not.toThrow();
  });

  it('verifica ao iniciar e no máximo uma vez a cada 10 minutos', () => {
    const s = criar();
    s.iniciar();
    expect(sw.checkForUpdate).toHaveBeenCalledTimes(1);
    const t0 = Date.now();
    s.verificar(t0 + 1000);
    s.verificar(t0 + INTERVALO_VERIFICACAO_MS - 1000);
    expect(sw.checkForUpdate).toHaveBeenCalledTimes(1);
    s.verificar(t0 + INTERVALO_VERIFICACAO_MS + 1000);
    expect(sw.checkForUpdate).toHaveBeenCalledTimes(2);
  });

  it('checkForUpdate que encontra versão liga novaVersao', async () => {
    const s = criar();
    sw.checkForUpdate.mockResolvedValue(true);
    s.iniciar();
    await Promise.resolve();
    await Promise.resolve();
    expect(s.novaVersao()).toBe(true);
  });

  it('atualizarAgora liga falha se activateUpdate rejeitar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const s = criar();
    sw.activateUpdate.mockRejectedValue(new Error('x'));
    await s.atualizarAgora();
    expect(s.falha()).toBe(true);
  });
});
