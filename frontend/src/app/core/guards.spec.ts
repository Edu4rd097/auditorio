import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { requierePermiso, requiereSesion } from './guards';
import { AuthService } from './auth.service';
import { Permiso } from './modelos';

describe('requierePermiso', () => {
  let router: Router;
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  function ejecutar(permiso: Permiso) {
    return TestBed.runInInjectionContext(() =>
      requierePermiso(permiso)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Promise<boolean | UrlTree>;
  }

  async function responder(yo: object, status = 200) {
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    http.expectOne('/api/auth/yo/').flush(yo, { status, statusText: 'x' });
  }

  it('sin sesion redirige a /admin/login', async () => {
    const p = ejecutar('ver_vehiculos');
    await responder({}, 403);
    const r = (await p) as UrlTree;
    expect(router.serializeUrl(r)).toBe('/admin/login');
  });

  it('sin el permiso redirige a /admin', async () => {
    const p = ejecutar('ver_estadisticas');
    await responder({ usuario: 'u', rol: 'r', permisos: ['ver_vehiculos'] });
    const r = (await p) as UrlTree;
    expect(router.serializeUrl(r)).toBe('/admin');
  });

  it('con el permiso deja pasar y no recarga', async () => {
    const p = ejecutar('ver_vehiculos');
    await responder({ usuario: 'u', rol: 'r', permisos: ['ver_vehiculos'] });
    expect(await p).toBe(true);
    expect(await ejecutar('ver_vehiculos')).toBe(true);
    expect(auth.yo()).not.toBeNull();
  });
});

describe('requiereSesion', () => {
  let router: Router;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
  });

  async function ejecutar(status: number, yo: object) {
    const p = TestBed.runInInjectionContext(() =>
      requiereSesion()({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Promise<boolean | UrlTree>;
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    http.expectOne('/api/auth/yo/').flush(yo, { status, statusText: 'x' });
    return p;
  }

  it('anonimo va a /admin/login', async () => {
    const r = (await ejecutar(403, {})) as UrlTree;
    expect(router.serializeUrl(r)).toBe('/admin/login');
  });

  it('con sesion deja pasar', async () => {
    expect(await ejecutar(200, { usuario: 'u', rol: 'r', permisos: [] })).toBe(true);
  });
});
