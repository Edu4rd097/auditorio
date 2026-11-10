import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

@Component({ template: '' })
class Vacio {}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: '', component: Vacio },
          { path: 'registro', component: Vacio },
          { path: 'admin/mapa', component: Vacio },
        ]),
      ],
    }).compileComponents();
  });

  it('muestra la marca E.M y no el nombre anterior', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const encabezado = raiz.querySelector('header.encabezado')!;
    expect(encabezado.querySelector('app-logo')).not.toBeNull();
    expect(encabezado.textContent).toContain('E.M');
    expect(encabezado.textContent).toContain('Registro de evento');
    expect(raiz.textContent).not.toContain('Registro del Auditorio');
  });

  it('la navegacion publica enlaza a los tres registros', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const enlaces = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav.navegacion a'));
    expect(enlaces.map((a) => a.textContent?.trim())).toEqual(['Registro general', 'Registro especial', 'Vehículos']);
    expect(enlaces.map((a) => a.getAttribute('href'))).toEqual(['/registro', '/registro-especial', '/vehiculos/registro']);
  });

  it('el boton de menu abre y cierra la navegacion en pantallas chicas', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const boton = raiz.querySelector<HTMLButtonElement>('button.boton-menu')!;
    expect(boton.getAttribute('aria-label')).toBe('Abrir menú');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(raiz.querySelector('nav.navegacion')!.classList).toContain('abierta');
    (raiz.querySelector('nav.navegacion a') as HTMLAnchorElement).click();
    await fixture.whenStable();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
  });

  it('el pie muestra el anio y la marca', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const pie = (fixture.nativeElement as HTMLElement).querySelector('footer.pie')!;
    expect(pie.textContent).toContain(`© ${new Date().getFullYear()} E.M`);
  });

  it('en /admin oculta el encabezado y el pie publicos pero conserva el aviso sin conexion', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/admin/mapa');
    window.dispatchEvent(new Event('offline'));
    fixture.detectChanges();
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('header.encabezado')).toBeNull();
    expect(raiz.querySelector('footer.pie')).toBeNull();
    expect(raiz.querySelector('.sin-conexion')).not.toBeNull();
    window.dispatchEvent(new Event('online'));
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
