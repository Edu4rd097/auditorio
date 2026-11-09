import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehiculosComponent } from './vehiculos.component';

describe('VehiculosComponent', () => {
  it('genera enlaces de WhatsApp y llamada con foto y rel seguro', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(VehiculosComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/vehiculos/?pagina=1').flush({
      count: 1,
      next: null,
      previous: null,
      resultados: [
        {
          id: 7,
          propietario: 'Luis Perez',
          marca: 'Nissan',
          modelo: 'Versa',
          anio: 2020,
          placas: 'ABC123',
          telefono: '8112345678',
          whatsapp: 'https://wa.me/528112345678',
          llamada: 'tel:+528112345678',
          foto_url: '/api/admin/vehiculos/7/foto/',
          creado: '2026-01-01',
        },
      ],
    });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const enlaces = Array.from(el.querySelectorAll('a'));
    const wa = enlaces.find((a) => a.textContent?.includes('WhatsApp'))!;
    const llamar = enlaces.find((a) => a.textContent?.includes('Llamar'))!;
    expect(wa.getAttribute('href')).toBe('https://wa.me/528112345678');
    expect(wa.getAttribute('target')).toBe('_blank');
    expect(wa.getAttribute('rel')).toBe('noopener noreferrer');
    expect(llamar.getAttribute('href')).toBe('tel:+528112345678');
    expect(el.querySelector('img')?.getAttribute('src')).toBe('/api/admin/vehiculos/7/foto/');
  });
});
