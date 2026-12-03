import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VehiculosComponent } from './vehiculos.component';

describe('VehiculosComponent', () => {
  it('genera enlaces de WhatsApp y llamada con foto y rel seguro', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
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

  it('al dar clic en la foto la abre ampliada y se cierra con el boton', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(VehiculosComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/vehiculos/?pagina=1').flush({
      count: 1, next: null, previous: null,
      resultados: [{ id: 7, propietario: 'Luis Perez', marca: 'Nissan', modelo: 'Versa', anio: 2020, placas: 'ABC123',
        telefono: '8112345678', whatsapp: 'https://wa.me/528112345678', llamada: 'tel:+528112345678',
        foto_url: '/api/admin/vehiculos/7/foto/', creado: '2026-01-01' }],
    });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const dialogo = el.querySelector('dialog.visor-foto') as HTMLDialogElement;
    expect(dialogo.open).toBe(false);
    (el.querySelector('button.miniatura') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(dialogo.open).toBe(true);
    expect(dialogo.querySelector('img')?.getAttribute('src')).toBe('/api/admin/vehiculos/7/foto/');
    expect(dialogo.textContent).toContain('Nissan Versa 2020');
    (dialogo.querySelector('button.cerrar') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(dialogo.open).toBe(false);
  });

  it('muestra el asiento del dueno con enlace al mapa', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(VehiculosComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/vehiculos/?pagina=1').flush({
      count: 1, next: null, previous: null,
      resultados: [{ id: 7, propietario: 'Luis Perez', marca: 'Nissan', modelo: 'Versa', anio: 2020, placas: 'ABC123',
        telefono: '8112345678', whatsapp: 'https://wa.me/528112345678', llamada: 'tel:+528112345678',
        foto_url: '/api/admin/vehiculos/7/foto/', creado: '2026-01-01',
        asistentes: [{ nombre_completo: 'Luis Perez Rios', folio: 'G-1', tipo: 'GENERAL', asiento: 'P200', asiento_numero: 200 }] }],
    });
    await fixture.whenStable();
    const a = (fixture.nativeElement as HTMLElement).querySelector('.asistente a') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe('/admin/mapa?asiento=200');
    expect(a.textContent).toContain('P200');
    expect(a.textContent).toContain('Luis Perez Rios');
  });
});
