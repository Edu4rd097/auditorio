import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { interceptor403 } from './interceptor-403';

describe('interceptor403', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;
  let navegar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    navegar = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptor403])),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: navegar } },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.yo.set({ usuario: 'u', rol: 'r', permisos: ['ver_asientos'] });
  });

  it('403 en /api/admin/ cierra la sesion local y va al login', async () => {
    http.get('/api/admin/asientos/').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/admin/asientos/').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(auth.yo()).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/admin/login']);
    await auth.cargar();
    ctrl.expectNone('/api/auth/csrf/');
  });

  it('403 en /api/auth/yo/ no hace nada', () => {
    http.get('/api/auth/yo/').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/auth/yo/').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(auth.yo()).not.toBeNull();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('otros errores en /api/admin/ no cierran la sesion', () => {
    http.get('/api/admin/asientos/').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/admin/asientos/').flush({}, { status: 500, statusText: 'Error' });
    expect(auth.yo()).not.toBeNull();
    expect(navegar).not.toHaveBeenCalled();
  });
});
