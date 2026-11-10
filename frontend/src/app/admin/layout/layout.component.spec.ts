import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../core/auth.service';
import { adminRoutes } from '../admin.routes';
import { LayoutComponent } from './layout.component';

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
