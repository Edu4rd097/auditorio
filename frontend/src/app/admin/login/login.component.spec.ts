import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  async function intentar(status: number, cuerpo: object) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(LoginComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.form.setValue({ usuario: 'a', contrasena: 'b' });
    const p = fixture.componentInstance.enviar();
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/auth/csrf/').flush({});
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/auth/login/').flush(cuerpo, { status, statusText: 'x' });
    await p;
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('400 muestra el detalle del servidor', async () => {
    const el = await intentar(400, { detalle: 'Usuario o contraseña incorrectos.' });
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Usuario o contraseña incorrectos.');
  });

  it('429 muestra el aviso de demasiados intentos', async () => {
    const el = await intentar(429, {});
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Demasiados intentos. Espera un minuto.');
  });
});
