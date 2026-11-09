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
