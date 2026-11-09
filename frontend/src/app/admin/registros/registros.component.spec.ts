import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../core/auth.service';
import { RegistrosComponent } from './registros.component';

describe('RegistrosComponent', () => {
  async function montar(permisos: string[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthService).yo.set({ usuario: 'u', rol: 'r', permisos });
    const fixture = TestBed.createComponent(RegistrosComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/registros/generales/?pagina=1').flush({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          nombre_completo: 'Ana Gomez',
          asiento: 'P136',
          folio: 'F1',
          pais: 'México',
          estado: 'NL',
          municipio: 'Monterrey',
          creado: '2026-01-01',
        },
      ],
    });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('oculta Reemitir enlace sin gestionar_asistentes', async () => {
    const el = await montar(['ver_asistentes']);
    expect(el.textContent).toContain('Ana Gomez');
    expect(el.textContent).not.toContain('Reemitir enlace');
  });

  it('muestra Reemitir enlace con gestionar_asistentes', async () => {
    const el = await montar(['ver_asistentes', 'gestionar_asistentes']);
    expect(el.textContent).toContain('Reemitir enlace');
  });
});
