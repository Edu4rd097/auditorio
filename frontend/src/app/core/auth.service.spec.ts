import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { Yo } from './modelos';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  const yoDemo: Yo = { usuario: 'demo', rol: 'vehiculos', permisos: ['ver_vehiculos'] };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('tiene() es true solo cuando yo().permisos lo incluye', () => {
    expect(auth.tiene('ver_vehiculos')).toBe(false);
    auth.yo.set(yoDemo);
    expect(auth.tiene('ver_vehiculos')).toBe(true);
    expect(auth.tiene('ver_estadisticas')).toBe(false);
  });

  it('cargar() obtiene csrf y yo', async () => {
    const p = auth.cargar();
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    http.expectOne('/api/auth/yo/').flush(yoDemo);
    await p;
    expect(auth.yo()).toEqual(yoDemo);
  });

  it('cargar() deja yo en null con 403 y no lanza', async () => {
    const p = auth.cargar();
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    http.expectOne('/api/auth/yo/').flush({}, { status: 403, statusText: 'Forbidden' });
    await p;
    expect(auth.yo()).toBeNull();
  });

  it('login() pide csrf primero y guarda yo; logout() lo limpia', async () => {
    const p = auth.login('demo', 'clave');
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    const req = http.expectOne('/api/auth/login/');
    expect(req.request.body).toEqual({ usuario: 'demo', contrasena: 'clave' });
    req.flush(yoDemo);
    await p;
    expect(auth.yo()).toEqual(yoDemo);

    const q = auth.logout();
    http.expectOne('/api/auth/logout/').flush(null, { status: 204, statusText: 'No Content' });
    await q;
    expect(auth.yo()).toBeNull();
  });
});

describe('AuthService reintento', () => {
  it('un error distinto de 403 no se memoiza: la siguiente carga reintenta', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    const p1 = auth.cargar();
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    http.expectOne('/api/auth/yo/').flush({}, { status: 500, statusText: 'Error' });
    await p1;
    expect(auth.yo()).toBeNull();

    const p2 = auth.cargar();
    http.expectOne('/api/auth/csrf/').flush({});
    await Promise.resolve();
    http.expectOne('/api/auth/yo/').flush({ usuario: 'd', rol: 'r', permisos: [] });
    await p2;
    expect(auth.yo()?.usuario).toBe('d');
  });
});
