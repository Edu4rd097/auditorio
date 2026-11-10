import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../core/auth.service';
import { adminRoutes } from '../admin.routes';
import { LayoutComponent } from './layout.component';

@Component({ template: '' })
class Vacio {}

describe('LayoutComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('con permisos ver_vehiculos el menu muestra solo Vehiculos', async () => {
    TestBed.inject(AuthService).yo.set({ usuario: 'ana', rol: 'vehiculos', permisos: ['ver_vehiculos'] });
    const fixture = TestBed.createComponent(LayoutComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const enlaces = Array.from(el.querySelectorAll('nav a')).map((a) => a.textContent?.trim());
    expect(enlaces).toEqual(['Vehículos']);
    expect(el.textContent).toContain('Panel administrativo');
    expect(el.textContent).toContain('ana');
  });

  it('la barra lateral lleva logo compacto e iconos en cada seccion', async () => {
    TestBed.inject(AuthService).yo.set({ usuario: 'ana', rol: 'admin', permisos: ['ver_asientos', 'ver_vehiculos'] });
    const fixture = TestBed.createComponent(LayoutComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('aside.lateral app-logo')).not.toBeNull();
    const enlaces = Array.from(el.querySelectorAll('nav a'));
    expect(enlaces.length).toBe(2);
    enlaces.forEach((a) => expect(a.querySelector('app-icono svg')).not.toBeNull());
    const salir = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Cerrar sesión'))!;
    expect(salir.querySelector('app-icono')).not.toBeNull();
  });

  it('el boton de menu abre el cajon lateral y el fondo lo cierra', async () => {
    TestBed.inject(AuthService).yo.set({ usuario: 'ana', rol: 'admin', permisos: ['ver_vehiculos'] });
    const fixture = TestBed.createComponent(LayoutComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const boton = el.querySelector<HTMLButtonElement>('button.boton-menu')!;
    expect(boton.getAttribute('aria-label')).toBe('Abrir menú');
    boton.click();
    fixture.detectChanges();
    expect(el.querySelector('aside.lateral')!.classList).toContain('abierta');
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    (el.querySelector('.velo') as HTMLElement).click();
    await fixture.whenStable();
    expect(el.querySelector('aside.lateral')!.classList).not.toContain('abierta');
    expect(el.querySelector('.velo')).toBeNull();
    expect(document.activeElement).toBe(boton);
  });

  describe('cajon en pantallas chicas', () => {
    afterEach(() => vi.restoreAllMocks());

    async function abrir() {
      TestBed.inject(AuthService).yo.set({ usuario: 'ana', rol: 'admin', permisos: ['ver_vehiculos'] });
      const fixture = TestBed.createComponent(LayoutComponent);
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      const boton = el.querySelector<HTMLButtonElement>('button.boton-menu')!;
      boton.focus();
      boton.click();
      await fixture.whenStable();
      return { fixture, el, boton };
    }

    it('es un dialogo modal y al abrirse enfoca el boton de cerrar; el resto queda inerte', async () => {
      const { el } = await abrir();
      const cajon = el.querySelector('aside.lateral')!;
      expect(cajon.getAttribute('role')).toBe('dialog');
      expect(cajon.getAttribute('aria-modal')).toBe('true');
      expect(cajon.getAttribute('aria-label')).toBe('Menú');
      expect(document.activeElement).toBe(el.querySelector('button.cerrar-cajon'));
      expect(el.querySelector('.principal')!.hasAttribute('inert')).toBe(true);
    });

    it('Escape cierra el cajon, quita lo inerte y devuelve el foco al boton de menu', async () => {
      const { fixture, el, boton } = await abrir();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await fixture.whenStable();
      expect(el.querySelector('aside.lateral')!.classList).not.toContain('abierta');
      expect(el.querySelector('.principal')!.hasAttribute('inert')).toBe(false);
      expect(document.activeElement).toBe(boton);
    });

    it('elegir una seccion cierra el cajon y devuelve el foco al boton de menu', async () => {
      const { fixture, el, boton } = await abrir();
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      (el.querySelector('nav a') as HTMLAnchorElement).click();
      await fixture.whenStable();
      expect(el.querySelector('aside.lateral')!.classList).not.toContain('abierta');
      expect(document.activeElement).toBe(boton);
    });

    it('con el cajon cerrado Escape no hace nada ni mueve el foco', async () => {
      TestBed.inject(AuthService).yo.set({ usuario: 'ana', rol: 'admin', permisos: ['ver_vehiculos'] });
      const fixture = TestBed.createComponent(LayoutComponent);
      await fixture.whenStable();
      const otro = document.createElement('button');
      document.body.appendChild(otro);
      otro.focus();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await fixture.whenStable();
      expect(document.activeElement).toBe(otro);
      otro.remove();
    });
  });

  it('el titulo de la barra superior corresponde a la seccion activa', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin/vehiculos', component: Vacio }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(AuthService).yo.set({ usuario: 'ana', rol: 'admin', permisos: ['ver_vehiculos'] });
    await TestBed.inject(Router).navigateByUrl('/admin/vehiculos');
    const fixture = TestBed.createComponent(LayoutComponent);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.barra h1, .barra .titulo')?.textContent?.trim()).toBe('Vehículos');
  });

  it('salir navega al login aunque falle el cierre de sesion', async () => {
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LayoutComponent);
    const salida = fixture.componentInstance.salir();
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/auth/logout/').flush({}, { status: 500, statusText: 'Error' });
    await expect(salida).resolves.toBeUndefined();
    expect(navegar).toHaveBeenCalledWith(['/admin/login']);
  });
});

describe('rutas del panel', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin', children: adminRoutes }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  async function navegar(url: string, yo: object | null): Promise<string> {
    const nav = router.navigateByUrl(url);
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/auth/csrf/').flush({});
    await new Promise((r) => setTimeout(r));
    http
      .expectOne('/api/auth/yo/')
      .flush(yo ?? {}, yo ? { status: 200, statusText: 'OK' } : { status: 403, statusText: 'Forbidden' });
    await nav;
    return router.url;
  }

  it('usuario con solo ver_vehiculos que abre /admin/mapa termina en /admin/vehiculos sin ciclo', async () => {
    const url = await navegar('/admin/mapa', { usuario: 'u', rol: 'r', permisos: ['ver_vehiculos'] });
    expect(url).toBe('/admin/vehiculos');
  });

  it('sin sesion /admin lleva a /admin/login', async () => {
    expect(await navegar('/admin', null)).toBe('/admin/login');
  });

  it('con sesion pero sin permisos se queda en /admin con el aviso', async () => {
    const url = await navegar('/admin', { usuario: 'u', rol: 'r', permisos: [] });
    expect(url).toBe('/admin');
  });
});
