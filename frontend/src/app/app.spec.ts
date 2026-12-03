import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { App, esRutaAdmin } from './app';

@Component({ template: '' })
class Vacio {}

let creadas = 0;
@Component({ template: 'pagina admin' })
class Contada {
  constructor() {
    creadas++;
  }
}

describe('esRutaAdmin', () => {
  it('solo reconoce /admin y /admin/...', () => {
    expect(esRutaAdmin('/admin')).toBe(true);
    expect(esRutaAdmin('/admin/mapa')).toBe(true);
    expect(esRutaAdmin('/admin?x=1')).toBe(true);
    expect(esRutaAdmin('/admin#a')).toBe(true);
    expect(esRutaAdmin('/administrador')).toBe(false);
    expect(esRutaAdmin('/')).toBe(false);
    expect(esRutaAdmin('/registro')).toBe(false);
  });
});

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

  afterEach(() => history.replaceState({}, '', '/'));

  it('muestra la marca Auditorio Moisés y no el nombre anterior', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const encabezado = raiz.querySelector('header.encabezado')!;
    expect(encabezado.querySelector('app-logo')).not.toBeNull();
    expect(encabezado.textContent).toContain('Auditorio Moisés');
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
    const pie = (fixture.nativeElement as HTMLElement).querySelector('footer.pie')!.cloneNode(true) as HTMLElement;
    // Lo que lee un lector de pantalla: sin lo marcado aria-hidden (el monograma decorativo).
    pie.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    expect(pie.textContent?.replace(/\s+/g, ' ').trim()).toBe(`© ${new Date().getFullYear()} Auditorio Moisés`);
  });

  it('Escape cierra el menu publico y devuelve el foco al boton', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const boton = raiz.querySelector<HTMLButtonElement>('button.boton-menu')!;
    boton.click();
    await fixture.whenStable();
    (raiz.querySelector('nav.navegacion a') as HTMLAnchorElement).focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(raiz.querySelector('nav.navegacion')!.classList).not.toContain('abierta');
    expect(document.activeElement).toBe(boton);
  });

  it('un cambio de ruta cierra el menu publico', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    raiz.querySelector<HTMLButtonElement>('button.boton-menu')!.click();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/registro');
    await fixture.whenStable();
    expect(raiz.querySelector('nav.navegacion')!.classList).not.toContain('abierta');
  });

  it('al cargar directo en /admin/... no dibuja el armazon publico ni en la primera deteccion', () => {
    history.replaceState({}, '', '/admin/mapa');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('header.encabezado')).toBeNull();
    expect(raiz.querySelector('footer.pie')).toBeNull();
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

describe('App al entrar al panel', () => {
  afterEach(() => history.replaceState({}, '', '/'));

  it('la pagina del panel se crea una sola vez al pasar del armazon publico al del panel', async () => {
    creadas = 0;
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: '', component: Vacio }, { path: 'admin/mapa', component: Contada }])],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/admin/mapa');
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('header.encabezado')).toBeNull();
    expect(raiz.textContent).toContain('pagina admin');
    expect(creadas).toBe(1);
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
