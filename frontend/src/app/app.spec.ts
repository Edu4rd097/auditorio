import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('muestra el nombre del evento', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Registro del Auditorio');
  });

  it('muestra el aviso sin conexion al perder la red y lo oculta al recuperarla', async () => {
    const fixture = TestBed.createComponent(App);
    const raiz = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(raiz.querySelector('.sin-conexion')).toBeNull();

    window.dispatchEvent(new Event('offline'));
    fixture.detectChanges();
    const aviso = raiz.querySelector('.sin-conexion');
    expect(aviso?.textContent).toContain('Sin conexión. Los registros requieren internet.');
    expect(aviso?.getAttribute('role')).toBe('status');

    window.dispatchEvent(new Event('online'));
    fixture.detectChanges();
    expect(raiz.querySelector('.sin-conexion')).toBeNull();
  });
});

describe('App y actualizaciones del service worker', () => {
  function montar(isEnabled: boolean) {
    const versionUpdates = new Subject<{ type: string }>();
    const unrecoverable = new Subject<unknown>();
    const activateUpdate = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: SwUpdate, useValue: { isEnabled, versionUpdates, unrecoverable, activateUpdate } },
      ],
    });
    const recargar = vi.fn();
    vi.spyOn(App.prototype as unknown as { recargar: () => void }, 'recargar').mockImplementation(recargar);
    TestBed.createComponent(App);
    return { versionUpdates, unrecoverable, activateUpdate, recargar };
  }

  afterEach(() => vi.restoreAllMocks());

  it('VERSION_READY activa la actualizacion y recarga', async () => {
    const s = montar(true);
    s.versionUpdates.next({ type: 'VERSION_DETECTED' });
    expect(s.activateUpdate).not.toHaveBeenCalled();
    s.versionUpdates.next({ type: 'VERSION_READY' });
    await new Promise((r) => setTimeout(r));
    expect(s.activateUpdate).toHaveBeenCalled();
    expect(s.recargar).toHaveBeenCalledTimes(1);
  });

  it('un estado irrecuperable recarga', () => {
    const s = montar(true);
    s.unrecoverable.next({});
    expect(s.recargar).toHaveBeenCalledTimes(1);
  });

  it('sin service worker no se suscribe', () => {
    const s = montar(false);
    s.versionUpdates.next({ type: 'VERSION_READY' });
    expect(s.activateUpdate).not.toHaveBeenCalled();
  });
});
